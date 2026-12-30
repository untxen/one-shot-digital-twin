import {Matrix4,Vector3} from 'three'

// Draw in CSS pixels on a separate surface. Neither scene traversal nor
// rendering the viewport, a photograph or a robot camera includes this layer.
const cyan='#4af3ff',orange='#ffa342',ink='#08131eef',tau=2*Math.PI
const vector=p=>p?.isVector3?p:Array.isArray(p)||ArrayBuffer.isView(p)?new Vector3().fromArray(p):null
const matrix=m=>m?.isMatrix4?m:m?.length===16?new Matrix4().fromArray(m):null
const valid=p=>p&&Number.isFinite(p.x+p.y+p.z)
const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
const close=(a,b,r)=>a&&b&&(a.x-b.x)**2+(a.y-b.y)**2<r*r

// Very large models use the convex outline of sampled vertices per part.
// This keeps the silhouette recognizable without copying a high-poly asset.
function hull(points){
 if(points.length<3)return points
 points.sort((a,b)=>a.x-b.x||a.y-b.y)
 const chain=[]
 for(const sign of [1,-1]){
  const start=chain.length
  for(let i=sign===1?0:points.length-1;i>=0&&i<points.length;i+=sign){
   const p=points[i]
   while(chain.length>start+1&&cross(chain.at(-2),chain.at(-1),p)<=0)chain.pop()
   chain.push(p)
  }
  chain.pop()
 }
 return chain
}
function previewParts(object){
 object.updateWorldMatrix(true,true)
 const inverse=object.matrixWorld.clone().invert(),parts=[]
 let triangles=0
 object.traverseVisible(mesh=>{
  const g=mesh.geometry,position=g?.attributes?.position
  if(!mesh.isMesh||!position?.count||mesh.material?.visible===false)return
  const size=g.index?.count??position.count
  const start=g.drawRange.start,end=Math.min(size,start+g.drawRange.count)
  const local=new Matrix4().multiplyMatrices(inverse,mesh.matrixWorld)
  const count=mesh.isInstancedMesh?mesh.count:1
  for(let i=0;i<count&&parts.length<256;i+=Math.max(1,Math.ceil(count/64))){
   const transform=local.clone()
   if(mesh.isInstancedMesh){
    const instance=new Matrix4()
    mesh.getMatrixAt(i,instance);transform.multiply(instance)
   }
   triangles+=(end-start)/3
   parts.push({mesh,transform,start,end})
  }
 })
 return parts.map(({mesh,transform,start,end})=>{
  const g=mesh.geometry
  const simplify=triangles>6000
  const stride=simplify?Math.max(1,Math.ceil((end-start)*parts.length/4200)):1
  const vertices=[],ids=new Map(),index=[]
  for(let i=start;i<end;i+=stride){
   const id=g.index?g.index.getX(i):i
   if(!ids.has(id)){
    const v=mesh.getVertexPosition(id,new Vector3()).applyMatrix4(transform)
    ids.set(id,vertices.length);vertices.push(v)
   }
   index.push(ids.get(id))
  }
  return {vertices,index,simplify,screen:vertices.map(()=>new Vector3())}
 })
}

function silhouette(ctx,parts,projection,w,h){
 // Use one winding for all triangles. One fill gives a constant opacity
 // through overlapping surfaces and leaves holes in rings and frames clear.
 ctx.beginPath()
 for(const {vertices,index,simplify,screen} of parts){
  for(let i=0;i<vertices.length;i++){
   const p=screen[i].copy(vertices[i]).applyMatrix4(projection)
   p.x=(1+p.x)*w/2;p.y=(1-p.y)*h/2
  }
  if(simplify){
   const path=hull(screen.filter(p=>valid(p)&&Math.abs(p.z)<=1))
   if(path.length>2){
    ctx.moveTo(path[0].x,path[0].y)
    for(let i=1;i<path.length;i++)ctx.lineTo(path[i].x,path[i].y)
    ctx.closePath()
   }
  }else for(let i=0;i+2<index.length;i+=3){
   const a=screen[index[i]],b=screen[index[i+1]],c=screen[index[i+2]]
   if(Math.max(Math.abs(a.z),Math.abs(b.z),Math.abs(c.z))>1)continue
   const area=cross(a,b,c)
   if(!Number.isFinite(area)||Math.abs(area)<1e-6)continue
   ctx.moveTo(a.x,a.y)
   if(area>0){ctx.lineTo(b.x,b.y);ctx.lineTo(c.x,c.y)}
   else{ctx.lineTo(c.x,c.y);ctx.lineTo(b.x,b.y)}
   ctx.closePath()
  }
 }
 // The preview is the first draw on the cleared canvas. Erasing only its
 // interior leaves a crisp contour without showing the triangulation.
 ctx.save()
 ctx.strokeStyle=ink;ctx.lineWidth=5;ctx.stroke()
 ctx.strokeStyle=cyan;ctx.lineWidth=3;ctx.stroke()
 ctx.fillStyle=cyan;ctx.fill()
 ctx.globalCompositeOperation='destination-out';ctx.globalAlpha=.78;ctx.fill()
 ctx.restore()
}

/** Points and normals are in world space. matrix is the proposed absolute
 * world matrix of object. An update is a patch; null removes a previous item.
 */
export function mountSnapOverlay(view){
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 canvas.id='snapOverlay';canvas.hidden=true
 canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
 canvas.setAttribute('role','img')
 view.renderer.domElement.after(canvas)
 let data={},parts=null,frame=0,disposed=false
 const vp=new Matrix4(),clip=new Matrix4(),step=new Vector3()
 let w=0,h=0
 function project(v){
  if(!valid(v))return null
  const p=v.clone().applyMatrix4(vp)
  if(!valid(p)||Math.abs(p.z)>1)return null
  p.x=(1+p.x)*w/2;p.y=(1-p.y)*h/2
  return p
 }
 function stroke(color,width=2){
  ctx.lineWidth=width+3;ctx.strokeStyle=ink;ctx.stroke()
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
 }
 function circle(p,r){
  ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,tau)
 }
 function guide(anchor,p,color){
  const center=vector(anchor.point),n=vector(anchor.normal)?.clone().normalize()
  if(!valid(n)||!n.lengthSq())return
  const radius=anchor.radius
  if(anchor.kind==='ring'&&Number.isFinite(radius)&&radius>0){
   const u=new Vector3().crossVectors(n,Math.abs(n.y)<.9?new Vector3(0,1,0):new Vector3(1,0,0)).normalize()
   const v=new Vector3().crossVectors(n,u)
   ctx.beginPath()
   let last=null
   for(let i=0;i<=72;i++){
    const a=tau*i/72
    const q=project(step.copy(center).addScaledVector(u,radius*Math.cos(a)).addScaledVector(v,radius*Math.sin(a)))
    if(q){if(last)ctx.lineTo(q.x,q.y);else ctx.moveTo(q.x,q.y)}
    last=q
   }
   stroke(color,1.8)
  }
  // The differential of the projection gives the on-screen normal direction
  // in both perspective and orthographic cameras, independent of scene units.
  const m=vp.elements,d=n.x*m[3]+n.y*m[7]+n.z*m[11]
  const x=(n.x*m[0]+n.y*m[4]+n.z*m[8]-(2*p.x/w-1)*d)*w
  const y=-(n.x*m[1]+n.y*m[5]+n.z*m[9]-(1-2*p.y/h)*d)*h
  const len=Math.hypot(x,y)
  if(len<1e-6)return
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(y,x))
  ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(40,0);ctx.moveTo(33,-4);ctx.lineTo(40,0);ctx.lineTo(33,4)
  stroke(color);ctx.restore()
 }
 function mark(p,second,active,other){
  const color=second?orange:cyan,r=second?13:9
  ctx.beginPath()
  if(second){
   ctx.moveTo(p.x,p.y-r);ctx.lineTo(p.x+r,p.y);ctx.lineTo(p.x,p.y+r);ctx.lineTo(p.x-r,p.y);ctx.closePath()
  }else circle(p,r)
  ctx.fillStyle=ink;ctx.fill();stroke(color,2.4)
  ctx.beginPath()
  if(second){
   ctx.moveTo(p.x-4,p.y);ctx.lineTo(p.x+4,p.y);ctx.moveTo(p.x,p.y-4);ctx.lineTo(p.x,p.y+4)
   ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke()
  }else{circle(p,3.8);ctx.fillStyle=color;ctx.fill()}
  if(!active)return
  const dx=other&&Math.abs(other.x-p.x)>15?(other.x>p.x?-1:1):(second?1:-1)
  const x=Math.min(w-12,Math.max(12,p.x+dx*21)),y=p.y<37?p.y+21:p.y-21
  ctx.beginPath();ctx.roundRect(x-9,y-9,18,18,5);ctx.fillStyle=ink;ctx.fill()
  ctx.strokeStyle=color;ctx.lineWidth=1.3;ctx.stroke()
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 12px system-ui'
  ctx.fillStyle=color;ctx.fillText(second?'B':'A',x,y+.5)
 }
 function draw(){
  if(frame){cancelAnimationFrame(frame);frame=0}
  if(!ctx||disposed||canvas.hidden)return
  w=view.host.clientWidth;h=view.host.clientHeight
  if(!w||!h)return
  const scale=Math.min(2,window.devicePixelRatio||1)
  const width=Math.round(w*scale),height=Math.round(h*scale)
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  ctx.setTransform(width/w,0,0,height/h,0,0);ctx.clearRect(0,0,w,h)
  ctx.lineCap=ctx.lineJoin='round'
  vp.multiplyMatrices(view.camera.projectionMatrix,view.camera.matrixWorldInverse)
  const {source,target,hover,object}=data,pose=matrix(data.matrix)
  const a=source||hover,b=target||(source&&hover)
  const first=project(vector(a?.point)),second=project(vector(b?.point))
  if(pose&&object?.isObject3D){
   parts??=previewParts(object)
   silhouette(ctx,parts,clip.multiplyMatrices(vp,pose),w,h)
  }
  const occupied=new Set()
  ctx.beginPath()
  for(const candidate of data.candidates||[]){
   const p=project(vector(candidate?.point??candidate))
   if(!p||p.x<0||p.y<0||p.x>w||p.y>h||close(p,first,16)||close(p,second,16))continue
   const cell=Math.floor(p.x/10)+','+Math.floor(p.y/10)
   if(occupied.has(cell))continue
   occupied.add(cell)
   circle(p,candidate.kind==='ring'?5.5:3.3)
   if(occupied.size>=350)break
  }
  ctx.fillStyle=ink;ctx.fill();stroke(source?orange:cyan,1.6)
  if(first&&second&&!close(first,second,12)){
   ctx.beginPath();ctx.moveTo(first.x,first.y);ctx.lineTo(second.x,second.y)
   ctx.save();ctx.setLineDash([6,5]);stroke('#ffffff',1.8);ctx.restore()
  }
  if(first)guide(a,first,cyan)
  if(second)guide(b,second,orange)
  if(second)mark(second,true,!!target,first)
  if(first)mark(first,false,!!source,second)
 }
 function clear(){
  data={};parts=null;canvas.hidden=true
  if(frame){cancelAnimationFrame(frame);frame=0}
  if(canvas.width!==1)canvas.width=canvas.height=1
 }
 function update(changes){
  if(disposed)return
  if(!changes)return clear()
  if('object' in changes&&changes.object!==data.object)parts=null
  Object.assign(data,changes)
  const {source,target,hover,candidates}=data
  if(!source&&!target&&!hover&&!candidates?.length&&!data.matrix)return clear()
  canvas.hidden=false
  const en=document.documentElement.lang==='en'
  const description=en?'Snap points. A marks the moving point with a circle. B marks the destination with a diamond.':
   'Puntos de ajuste. A indica el punto móvil con un círculo. B indica el destino con un rombo.'
  if(canvas.getAttribute('aria-label')!==description)canvas.setAttribute('aria-label',description)
  if(!frame)frame=requestAnimationFrame(draw)
 }
 view.syncSnap=draw
 return {update,draw,clear,dispose(){
  disposed=true;clear();canvas.remove()
  if(view.syncSnap===draw)delete view.syncSnap
 }}
}
