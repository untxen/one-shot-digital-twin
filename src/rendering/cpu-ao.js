import {DoubleSide,Ray,Vector3} from 'three'

// CPU ambient and environment lights are constant, without a diffuse bounce.
// Probe their local visibility using the same BVH as the camera. The GPU path
// tracer already integrates visibility along its paths, so it never calls this.
export function cpuOcclusion(data,bvh){
 const {width:w,height:h,samples,ambientOcclusion:{strength,radius}}=data
 const ray=new Ray(),tangent=new Vector3(),bitangent=new Vector3()
 const eps=Math.min(radius*.002,data.size*.000025)
 const perSample=samples>1?2:data.reflections?3:2
 const total=perSample*samples
 // Cosine-weighted hemisphere, stratified in projected area. Change the
 // phase per pixel and continue the sequence across the four AA samples.
 const table=Array.from({length:256},(_,phase)=>Array.from({length:total},(_,k)=>{
  const u=(k+.1+.8*((phase*73)%256)/256)/total
  const a=2*Math.PI*(phase/256+k*(total>3?.381966:1/total))
  return new Vector3(Math.sqrt(u)*Math.cos(a),Math.sqrt(u)*Math.sin(a),Math.sqrt(1-u))
 }))
 function probe(){
  let visibility=1,blocked=0,near=eps
  // Skip dielectric skins just as direct shadow rays do. Bound the work
  // even when a ray crosses a dense line of overlapping transparent parts.
  for(let k=0;k<3;k++){
   const hit=bvh.raycastFirst(ray,DoubleSide,near,radius)
   if(!hit)break
   const m=data.materials[data.ids[hit.faceIndex]]
   const opacity=m.optics?0:m.opacity??1
   const f=1-hit.distance/radius
   blocked+=visibility*opacity*f*f*(3-2*f)
   if(opacity>=1)break
   visibility*=1-opacity
   near=hit.distance+eps
  }
  return blocked
 }

 // A three-line rolling buffer is sufficient to suppress noise without
 // smoothing texture, direct shadows or specular highlights. Layout is
 // RGB, ambient RGB, position, normal, summed occlusion, sample count.
 const stride=14,rows=new Float32Array(3*w*stride)
 const index=(x,y)=>(y%3*w+x)*stride
 let i,directions
 function begin(x,y){
  i=index(x,y)
  rows.fill(0,i,i+stride)
  directions=table[Math.floor(256*(.754877666*x+.569840296*y))&255]
 }
 function sample(p,n,ambient,weight){
  if(!(ambient.r||ambient.g||ambient.b))return
  rows[i+3]+=ambient.r*(weight?.r??1)
  rows[i+4]+=ambient.g*(weight?.g??1)
  rows[i+5]+=ambient.b*(weight?.b??1)
  const first=rows[i+13]++*perSample
  if(!first){p.toArray(rows,i+6);n.toArray(rows,i+9)}
  ray.origin.copy(p).addScaledVector(n,eps*2)
  if(Math.abs(n.z)<.95)tangent.set(-n.y,n.x,0)
  else tangent.set(0,-n.z,n.y)
  tangent.normalize()
  bitangent.crossVectors(n,tangent)
  for(let k=first;k<first+perSample;k++){
   const v=directions[k]
   ray.direction.copy(n).multiplyScalar(v.z).addScaledVector(tangent,v.x).addScaledVector(bitangent,v.y)
   rows[i+12]+=probe()/perSample
  }
 }
 function finish(sum){sum.toArray(rows,i)}
 function resolve(x,y,sum){
  const p=index(x,y)
  sum.fromArray(rows,p)
  if(!rows[p+13])return
  let blocked=0,weight=0
  for(let v=Math.max(0,y-1);v<=Math.min(h-1,y+1);v++)for(let u=Math.max(0,x-1);u<=Math.min(w-1,x+1);u++){
   const q=index(u,v)
   if(!rows[q+13])continue
   if(p!==q){
    const dot=rows[p+9]*rows[q+9]+rows[p+10]*rows[q+10]+rows[p+11]*rows[q+11]
    if(dot<.93)continue
    const d2=(rows[p+6]-rows[q+6])**2+(rows[p+7]-rows[q+7])**2+(rows[p+8]-rows[q+8])**2
    if(d2>radius*radius*.09)continue
   }
   const kernel=(x===u?2:1)*(y===v?2:1)
   blocked+=kernel*rows[q+12];weight+=kernel*rows[q+13]
  }
  const amount=Math.min(1,strength*blocked/weight)
  sum.r-=rows[p+3]*amount;sum.g-=rows[p+4]*amount;sum.b-=rows[p+5]*amount
 }
 return {begin,sample,finish,resolve}
}
