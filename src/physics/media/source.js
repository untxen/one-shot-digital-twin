import * as T from 'three'

// Local extents keep an emitter aligned with the selected mesh even when its
// pivot is off-center or its parent has been translated or scaled.
export function localBox(object){
 const result=new T.Box3(),inverse=object.matrixWorld.clone().invert()
 function collect(o){
  if(o!==object&&(o.userData.body||o.userData.medium))return
  if(o.isMesh&&o.geometry?.attributes.position){
   const g=o.geometry
   if(!g.boundingBox)g.computeBoundingBox()
   const box=g.boundingBox.clone()
   if(o!==object)box.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
   result.union(box)
  }
  for(const c of o.children)collect(c)
 }
 collect(object)
 if(result.isEmpty())result.setFromCenterAndSize(new T.Vector3(),new T.Vector3(.1,.1,.1))
 return result
}

// Intersect a lattice of parallel columns with a closed mesh. Rasterizing each
// projected triangle once avoids casting a separate ray for every droplet.
function intersect(g,box,nx,ny){
 const a=g?.attributes?.position,index=g?.index,N=index?.count??a?.count
 if(!N||N>120000)return
 const dx=(box.max.x-box.min.x)/nx,dy=(box.max.y-box.min.y)/ny
 const x0=box.min.x+.5*dx,y0=box.min.y+.5*dy
 const columns=Array.from({length:nx*ny},()=>[])
 const A=new T.Vector3(),B=A.clone(),C=A.clone()
 const vertex=(v,i)=>v.fromBufferAttribute(a,index?index.getX(i):i)
 let visits=0
 for(let i=0;i+2<N;i+=3){
  vertex(A,i);vertex(B,i+1);vertex(C,i+2)
  const u=B.x-A.x,v=B.y-A.y,w=C.x-A.x,t=C.y-A.y,area=u*t-v*w
  if(Math.abs(area)<1e-14)continue
  const left=Math.max(0,Math.ceil((Math.min(A.x,B.x,C.x)-x0)/dx))
  const right=Math.min(nx-1,Math.floor((Math.max(A.x,B.x,C.x)-x0)/dx))
  const bottom=Math.max(0,Math.ceil((Math.min(A.y,B.y,C.y)-y0)/dy))
  const top=Math.min(ny-1,Math.floor((Math.max(A.y,B.y,C.y)-y0)/dy))
  for(let y=bottom;y<=top;y++)for(let x=left;x<=right;x++){
   if(++visits>600000)return
   const px=x0+x*dx-A.x,py=y0+y*dy-A.y
   const b=(px*t-py*w)/area,c=(py*u-px*v)/area
   if(b>=-1e-7&&c>=-1e-7&&b+c<=1.0000001)columns[x+y*nx].push(A.z+b*(B.z-A.z)+c*(C.z-A.z))
  }
 }
 const eps=(box.max.z-box.min.z)*1e-6
 let filled=false
 for(let k=0;k<columns.length;k++){
  const cuts=columns[k].sort((a,b)=>a-b).filter((n,i,arr)=>!i||n-arr[i-1]>eps)
  if(cuts.length%2)return // Open mesh. Use the oriented bounds.
  if(cuts.length)filled=true
  columns[k]=cuts
 }
 if(filled)return columns
}

export function sourceShape(o,config,unit){
 const box=localBox(o),s=o.getWorldScale(new T.Vector3()).multiplyScalar(unit)
 const scale=s.toArray().map(v=>Math.max(1e-8,Math.abs(v)))
 const middle=box.getCenter(new T.Vector3()).toArray(),extent=box.getSize(new T.Vector3()).toArray()
 const [lx,ly,lz]=extent.map((n,k)=>{
  if(n*scale[k]<.002)extent[k]=.002/scale[k]
  return extent[k]*scale[k]
 })
 box.setFromCenterAndSize(new T.Vector3(...middle),new T.Vector3(...extent))
 const {type,count,rate,size}=config
 if(type!=='water'||rate>0){
  const diameter=size?size*.001:Math.max(.006,Math.min(.075,Math.cbrt(lx*ly*lz/count)))
  return {middle,extent,diameter}
 }
 let spacing=Math.cbrt(lx*ly*lz/count),length,nx,ny,columns
 for(let pass=0;pass<2;pass++){
  nx=Math.min(count,Math.max(1,Math.round(lx/spacing)))
  ny=Math.min(Math.floor(count/nx),Math.max(1,Math.round(ly/spacing)))
  columns=intersect(o.geometry,box,nx,ny)
  length=0
  if(columns){
   for(const cuts of columns)for(let k=1;k<cuts.length;k+=2)length+=cuts[k]-cuts[k-1]
  }else length=nx*ny*extent[2]
  spacing=Math.cbrt(lx*ly*length*scale[2]/(nx*ny*count))
  if(!columns||length>.92*nx*ny*extent[2])break
 }
 const seeds=[],fallback=[box.min.z,box.max.z]
 let cumulative=0
 for(let k=0;k<nx*ny;k++){
  const cuts=columns?.[k]||fallback
  const x=box.min.x+((k%nx)+.5)*extent[0]/nx,y=box.min.y+(Math.floor(k/nx)+.5)*extent[1]/ny
  for(let j=1;j<cuts.length;j+=2){
   const h=cuts[j]-cuts[j-1]
   cumulative+=h*count/length
   const n=Math.round(cumulative)-seeds.length
   for(let i=0;i<n;i++)seeds.push([x,y,cuts[j-1]+h*(i+.5)/n])
  }
 }
 // Keep an oversized user radius from injecting explosive overlap pressure.
 const diameter=size?Math.min(size*.001,spacing*1.08):spacing
 return {middle,extent,seeds,diameter}
}
