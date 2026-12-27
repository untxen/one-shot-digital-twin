import * as T from 'three'
import {MeshBVH} from 'three-mesh-bvh'
const V=T.Vector3,C=T.Color
const clamp=x=>Math.max(0,Math.min(1,x))
const tone=x=>Math.round(255*Math.pow(clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14)),1/2.2))
export function cpuRender(d,report){
 const {width:w,height:h,samples,lights,materials}=d
 const g=new T.BufferGeometry()
 for(const [k,size] of [['position',3],['normal',3],['uv',2]])g.setAttribute(k,new T.BufferAttribute(d[k],size))
 g.setIndex(new T.BufferAttribute(d.index,1))
 const bvh=new MeshBVH(g,{indirect:true,maxLeafSize:8})
 const ray=new T.Ray(),shadow=new T.Ray(),eps=d.size*.000025
 const camera=new T.Matrix4().fromArray(d.camera),origin=new V().fromArray(d.origin)
 const bg=new C(d.background||'#393f48'),L=new V(),H=new V(),scratch=new C()
 for(const m of materials){m.base=new C().fromArray(m.color);m.glow=new C().fromArray(m.emissive)}
 for(const l of lights){
  l.p=new V().fromArray(l.position);l.dir=new V().fromArray(l.direction).normalize()
  l.c=new C().fromArray(l.color).multiplyScalar(l.intensity)
  l.u=new V().fromArray(l.u);l.v=new V().fromArray(l.v)
 }
 const shade=(ray,bounce)=>{
  const hit=bvh.raycastFirst(ray,T.DoubleSide,eps)
  if(!hit)return bg.clone()
  const m=materials[d.ids[hit.faceIndex]],p=hit.point,n=(hit.normal||hit.face.normal).clone().normalize()
  if(!n.lengthSq())n.copy(hit.face.normal)
  if(n.dot(ray.direction)>0)n.negate()
  const color=m.base.clone(),t=m.map
  if(t&&hit.uv){
   const {x,y}=hit.uv,i=4*(Math.floor((x-Math.floor(x))*t.w)+Math.min(t.h-1,Math.floor((t.flip?1-(y-Math.floor(y)):y-Math.floor(y))*t.h))*t.w)
   color.multiply(scratch.setRGB(t.data[i]/255,t.data[i+1]/255,t.data[i+2]/255,T.SRGBColorSpace))
  }
  const metal=m.metal,rough=Math.max(.08,m.rough)
  const out=color.clone().multiplyScalar(d.env*(.39-.16*metal)).add(m.glow)
  const kspec=new C(.04,.04,.04).lerp(color,metal),exponent=Math.min(512,2/(rough*rough))
  shadow.origin.copy(p).addScaledVector(n,eps*2)
  for(const l of lights){
   if(l.type==='ambient'){out.add(scratch.copy(color).multiply(l.c).multiplyScalar(.5));continue}
   let distance=Infinity,factor=1
   if(l.type==='sun')L.copy(l.dir).negate()
   else{
    L.copy(l.p).sub(p)
    if(l.type==='area'&&samples>1)L.addScaledVector(l.u,Math.random()-.5).addScaledVector(l.v,Math.random()-.5)
    distance=L.length();L.normalize()
    factor=1/Math.max(eps*eps,distance*distance)
    const cos=-L.dot(l.dir)
    if(l.type==='area')factor*=Math.max(0,cos)*l.area
    if(l.type==='spot')factor*=clamp((cos-l.outer)/Math.max(.00001,l.inner-l.outer))
   }
   const nl=n.dot(L)
   if(nl<=0||factor<=0)continue
   shadow.direction.copy(L)
   if(l.shadow&&bvh.raycastFirst(shadow,T.DoubleSide,eps,distance-eps))continue
   H.copy(L).sub(ray.direction).normalize()
   const spec=Math.pow(Math.max(0,n.dot(H)),exponent)*(exponent+2)/8
   const f=nl*factor/Math.PI,k=1-metal*.91
   out.r+=(color.r*k+kspec.r*spec)*l.c.r*f
   out.g+=(color.g*k+kspec.g*spec)*l.c.g*f
   out.b+=(color.b*k+kspec.b*spec)*l.c.b*f
  }
  if(bounce&&metal>.25&&rough<.8){
   const mirror=new T.Ray(p.clone().addScaledVector(n,eps*2),ray.direction.clone().reflect(n))
   out.add(shade(mirror,false).multiply(kspec).multiplyScalar(.42*(1-rough)))
  }
  return out
 }
 const a=new V(),b=new V(),sum=new C(),stride=8
 for(let y=0;y<h;y+=stride){
  const count=Math.min(stride,h-y),pixels=new Uint8ClampedArray(w*count*4)
  for(let j=0;j<count;j++)for(let x=0;x<w;x++){
   sum.setRGB(0,0,0)
   for(let s=0;s<samples;s++){
    const u=(x+(samples===1?.5:(s%2+.5)/2))/w*2-1,v=1-(y+j+(samples===1?.5:(Math.floor(s/2)+.5)/2))/h*2
    a.set(u,v,-1).applyMatrix4(camera);b.set(u,v,.5).applyMatrix4(camera)
    ray.origin.copy(d.ortho?a:origin);ray.direction.subVectors(b,ray.origin).normalize()
    sum.add(shade(ray,d.reflections))
   }
   sum.multiplyScalar(d.exposure/samples)
   const k=(j*w+x)*4
   pixels[k]=tone(sum.r);pixels[k+1]=tone(sum.g);pixels[k+2]=tone(sum.b);pixels[k+3]=255
  }
  report({pixels,y,count,width:w,complete:y+count===h})
 }
 g.dispose()
}
if(typeof self!=='undefined'&&typeof document==='undefined')self.onmessage=e=>{
 try{cpuRender(e.data,result=>self.postMessage(result,[result.pixels.buffer]))}
 catch(err){self.postMessage({error:err.message})}
}
