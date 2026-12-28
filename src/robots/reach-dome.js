import {Frustum,Matrix4,Sphere,Vector3} from 'three'
import {robotReaches,reachFor} from './robot-reach.js'

const V=Vector3,pi=Math.PI,clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const metres=new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:3})
const title=r=>{
 const name=r.name.replace(/[\p{Cc}\p{Bidi_Control}]/gu,' ').replaceAll('_',' ').trim()
 return name.match(/^R\d+\b/i)?.[0]||name.match(/Syncro10/i)?.[0]||(name.length>17?name.slice(0,16)+'…':name)
}
const ring=Array.from({length:72},(_,i)=>[Math.cos(2*pi*i/72),Math.sin(2*pi*i/72)])

// The projected silhouette of a spherical cap is convex. Taking the hull of
// the apparent limb and the foot avoids double shading front and rear faces.
function hull(points){
 const cross=(o,a,b)=>(a.x-o.x)*(b.y-o.y)-(a.y-o.y)*(b.x-o.x)
 const half=order=>{
  const side=[]
  for(const p of order){
   while(side.length>1&&cross(side.at(-2),side.at(-1),p)<=0)side.pop()
   side.push(p)
  }
  side.pop()
  return side
 }
 points.sort((a,b)=>a.x-b.x||a.y-b.y)
 return half(points).concat(half(points.reverse()))
}
function basis(n){
 const u=new V().crossVectors(n,Math.abs(n.z)<.95?new V(0,0,1):new V(0,1,0)).normalize()
 return [u,new V().crossVectors(n,u)]
}
function stroke(ctx,paths,front,color,width,dash=[]){
 ctx.beginPath()
 ctx.setLineDash(dash);ctx.lineWidth=width;ctx.strokeStyle=color
 for(const path of paths){
  let moving=false
  for(let i=1;i<path.length;i++){
   const a=path[i-1],b=path[i]
   if(!a||!b||front!==null&&b.front!==front){moving=false;continue}
   if(!moving)ctx.moveTo(a.x,a.y)
   ctx.lineTo(b.x,b.y);moving=true
  }
 }
 ctx.stroke();ctx.setLineDash([])
}

function paint(ctx,entry,{camera,vp,eye,direction,w,h,axis,unit,frustum}){
 const {record,center,mount}=entry
 const radius=record.reach/unit
 if(!(radius>0)||!Number.isFinite(radius)||!frustum.intersectsSphere(new Sphere(center,radius)))return
 const normal=center.clone().sub(mount),drop=Math.min(normal.length(),radius)
 if(normal.lengthSq()<1e-18)normal.copy(axis)
 else normal.normalize()
 const [u,v]=basis(normal)
 const perspective=camera.isPerspectiveCamera
 const toEye=perspective?eye.clone().sub(center):direction.clone().negate()
 const distance=perspective?toEye.length():Infinity
 const inside=distance<=radius
 toEye.normalize()
 const face=radius/distance
 const point=new V(),temp=new V(),rim=[]
 function project(p){
  temp.copy(p).applyMatrix4(vp)
  if(!(Math.abs(temp.z)<=1.000001)||!Number.isFinite(temp.x+temp.y))return null
  return {x:(1+clamp(temp.x,-64,64))*w*.5,y:(1-clamp(temp.y,-64,64))*h*.5,
   front:temp.copy(p).sub(center).dot(toEye)>=radius*face}
 }
 const circle=(c,a,b,r)=>ring.map(([x,y])=>project(point.copy(c).addScaledVector(a,r*x).addScaledVector(b,r*y)))
 const foot=center.clone().addScaledVector(normal,-drop)
 const border=circle(foot,u,v,Math.sqrt(Math.max(0,radius*radius-drop*drop)))
 for(const p of border)if(p)rim.push(p)
 border.push(border[0])
 // Include the true tangent circle, clipped to the installation plane. Add
 // near/far sections when a close-up or a walk cuts through the envelope.
 function section(c,n,r){
  const [a,b]=basis(n)
  for(const [x,y] of ring){
   point.copy(c).addScaledVector(a,r*x).addScaledVector(b,r*y)
   if(temp.copy(point).sub(foot).dot(normal)<-1e-8)continue
   const pixel=project(point)
   if(pixel)rim.push(pixel)
  }
 }
 if(!inside)section(center.clone().addScaledVector(toEye,radius*face),toEye,radius*Math.sqrt(1-face*face))
 const depth=temp.copy(center).sub(eye).dot(direction)
 for(const plane of [camera.near,camera.far]){
  const d=plane-depth
  if(Math.abs(d)<radius)section(center.clone().addScaledVector(direction,d),direction,Math.sqrt(radius*radius-d*d))
 }
 if(rim.length<3)return
 const outline=hull(rim)
 if(outline.length<3)return
 const left=outline[0].x,right=Math.max(...outline.map(p=>p.x))
 const top=outline.reduce((a,b)=>a.y<b.y?a:b),bottom=Math.max(...outline.map(p=>p.y))
 if(right<0||left>w||bottom<0||top.y>h||right-left<2)return

 const sky=ctx.createLinearGradient(0,Math.max(0,top.y),0,Math.min(bottom,h))
 sky.addColorStop(0,'rgba(63,215,255,.19)')
 sky.addColorStop(.55,'rgba(36,164,255,.07)')
 sky.addColorStop(1,'rgba(33,174,255,.16)')
 ctx.beginPath();ctx.moveTo(outline[0].x,outline[0].y)
 for(const p of outline)ctx.lineTo(p.x,p.y)
 ctx.closePath();ctx.fillStyle=sky;ctx.fill()
 ctx.strokeStyle='#5acaffbd';ctx.lineWidth=1.2;ctx.stroke()

 if(right-left>38){
  const lines=[]
  for(const angle of [0,pi/6,pi/3]){
   if(!angle&&drop<radius*.09)continue
   const path=circle(center.clone().addScaledVector(normal,radius*Math.sin(angle)),u,v,radius*Math.cos(angle))
   path.push(path[0]);lines.push(path)
  }
  const start=-Math.asin(drop/radius)
  for(let i=0;i<ring.length;i+=6){
   const [x,y]=ring[i],a=u.clone().multiplyScalar(x).addScaledVector(v,y)
   const arc=[]
   for(let j=0;j<=24;j++){
    const t=start+(pi/2-start)*j/24
    arc.push(project(point.copy(center).addScaledVector(normal,radius*Math.sin(t)).addScaledVector(a,radius*Math.cos(t))))
   }
   lines.push(arc)
  }
  stroke(ctx,lines,false,'#81ceff52',.8,[3,4])
  stroke(ctx,lines,true,'#68eaff96',.9)
 }
 stroke(ctx,[border],null,'#082b4a75',3.3)
 stroke(ctx,[border],false,'#60d7ffce',1.45,[6,3])
 stroke(ctx,[border],true,'#8efaff',2)
 return {x:clamp(top.x,4,w-4),y:clamp(top.y,4,h-4),name:title(record),radius:'R '+metres.format(record.reach)+' m',depth}
}

// Labels are screen-sized, even in an orthographic plan. Shift overlapping
// labels away from one another while keeping a short leader to each cap.
function captions(ctx,labels,w,h){
 const occupied=[]
 ctx.font='600 11px Inter, system-ui, sans-serif';ctx.textBaseline='middle'
 for(const l of labels.sort((a,b)=>a.depth-b.depth)){
  const a=ctx.measureText(l.name).width,b=ctx.measureText(l.radius).width
  const labelWidth=a+b+35
  if(w<labelWidth+10||h<52)continue
  const x=clamp(l.x-labelWidth/2,6,w-labelWidth-6),y=clamp(l.y-33,h>180?54:6,h-33)
  let box
  for(const offset of [0,29,-29,58,-58,87]){
   const top=y+offset
   if(top<5||top+25>h-5||occupied.some(p=>x<p.right+5&&x+labelWidth+5>p.x&&Math.abs(p.y-top)<27))continue
   box={x,y:top,right:x+labelWidth};occupied.push(box);break
  }
  if(!box)continue
  ctx.beginPath();ctx.moveTo(l.x,l.y);ctx.lineTo(clamp(l.x,x+9,box.right-9),box.y+12)
  ctx.strokeStyle='#68dcff';ctx.lineWidth=1;ctx.stroke()
  ctx.beginPath();ctx.arc(l.x,l.y,2.4,0,2*pi);ctx.fillStyle='#87f5ff';ctx.fill()
  ctx.beginPath()
  if(ctx.roundRect)ctx.roundRect(x,box.y,labelWidth,23,6)
  else ctx.rect(x,box.y,labelWidth,23)
  ctx.fillStyle='#082136ef';ctx.fill();ctx.strokeStyle='#5dd9ffbf';ctx.stroke()
  ctx.fillStyle='#edf9ff';ctx.fillText(l.name,x+9,box.y+12)
  ctx.fillStyle='#76f0ff';ctx.fillText(l.radius,box.right-b-9,box.y+12)
  ctx.fillStyle='#5acaff88';ctx.fillRect(x+17+a,box.y+6,1,11)
 }
}

function pose(entry){
 const {base,record,center,mount}=entry
 let visible=!!base
 for(let o=base;o;o=o.parent)if(!o.visible){visible=false;break}
 if(!base)return false
 base.updateWorldMatrix(true,false)
 if(record.localCenter)center.fromArray(record.localCenter).applyMatrix4(base.matrixWorld)
 else center.fromArray(record.center)
 if(record.localMount)mount.fromArray(record.localMount).applyMatrix4(base.matrixWorld)
 else if(record.mount)mount.fromArray(record.mount)
 else mount.copy(center)
 return visible
}

// A projected overlay is deliberately isolated from the editable hierarchy,
// picking, rigid bodies, shadow maps, model exports and offline ray tracing.
// It uses the same camera and vertical axis for the GPU and software viewers.
export function createDomes({view,current}){
 const host=view.host,owner=host?.ownerDocument
 const vp=new Matrix4(),last=new Matrix4(),enabled=new Set()
 let doc,map,records=[],items=[],active=[],canvas,ctx,changed=true,stale=true
 function clear(){
  canvas?.remove()
  canvas=ctx=null;changed=true
 }
 function reset(){
  clear();enabled.clear();active=[];records=[];items=[];doc=map=null;stale=true
 }
 function inventory(){
  const state=current()
  if(state.doc!==doc)reset()
  if(!stale&&state.map===map)return
  doc=state.doc;map=state.map
  records=doc?.root&&map?robotReaches(doc,map):[]
  items=records.map(record=>({record,base:map.get(record.base)||map.get(record.id),
   center:new V(),mount:new V(),prev:new V(),prevMount:new V()}))
  for(const id of enabled)if(!records.some(o=>o.id===id))enabled.delete(id)
  active=items.filter(o=>enabled.has(o.record.id))
  stale=false;changed=true
  if(!active.length)clear()
 }
 function refresh(){
  stale=true
  if(enabled.size){inventory();update()}
 }
 function publicRecord(entry){
  pose(entry)
  const {id,name,reach,tool,source,method,arm,nominal,limits,base,axes}=entry.record
  return {id,name,center:entry.center.toArray(),reach,tool,source:source||null,method,arm,nominal,limits,base,axes,enabled:enabled.has(id)}
 }
 function list(){
  inventory()
  return items.map(publicRecord)
 }
 function forObject(o){
  inventory()
  const record=reachFor(o,records)
  return record?publicRecord(items.find(i=>i.record===record)):null
 }
 function set({id,enabled:state,all=false}={}){
  inventory()
  if(state!=null&&typeof state!=='boolean')throw Error('Indica si se debe mostrar u ocultar el alcance.')
  const robot=all?null:records.find(o=>o.id===id)||(map?.has(id)&&reachFor(map.get(id),records))
  if(!all&&!robot)throw Error('Selecciona un robot articulado o una de sus partes.')
  const targets=all?records:[robot]
  const show=state??!targets.every(r=>enabled.has(r.id))
  for(const r of targets)if(show)enabled.add(r.id);else enabled.delete(r.id)
  active=items.filter(o=>enabled.has(o.record.id))
  changed=true
  if(active.length)update()
  else clear()
  view.invalidate?.()
  return list()
 }
 function update(){
  if(!active.length||!owner||owner.hidden)return
  inventory()
  if(!active.length)return
  const camera=view.camera,w=host.clientWidth,h=host.clientHeight
  const parent=view.walkRoot&&host.querySelector?.('#walkHud')||host
  if(!camera||w<1||h<1||view.wiringOnly){clear();return}
  if(!canvas){
   canvas=owner.createElement('canvas');canvas.id='reachDomes'
   canvas.setAttribute('role','img')
   canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;user-select:none'
   ctx=canvas.getContext('2d')
  }
  if(!ctx)return
  if(canvas.parentElement!==parent){
   parent.insertBefore(canvas,parent===host?view.renderer.domElement.nextSibling:parent.firstChild)
   changed=true
  }
  const dpr=Math.min(owner.defaultView?.devicePixelRatio||1,1.75,Math.sqrt(3000000/(w*h)))
  const width=Math.round(w*dpr),height=Math.round(h*dpr)
  if(width!==canvas.width||height!==canvas.height){
   canvas.width=width;canvas.height=height;changed=true
  }
  camera.updateWorldMatrix(true,false)
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  if(!vp.equals(last)){last.copy(vp);changed=true}
  for(const item of active){
   const visible=pose(item)
   if(item.visible!==visible||!item.prev.equals(item.center)||!item.prevMount.equals(item.mount)){
    item.prev.copy(item.center);item.prevMount.copy(item.mount);item.visible=visible;changed=true
   }
  }
  if(!changed)return
  changed=false
  ctx.setTransform(width/w,0,0,height/h,0,0)
  ctx.clearRect(0,0,w,h)
  ctx.lineJoin='round'
  const state={camera,vp,w,h,unit:doc.unit||1,axis:doc.axis==='Y'?new V(0,1,0):new V(0,0,1),
   frustum:new Frustum().setFromProjectionMatrix(vp),eye:camera.getWorldPosition(new V()),direction:camera.getWorldDirection(new V())}
  const labels=[]
  for(const item of active)if(item.visible){
   const label=paint(ctx,item,state)
   if(label)labels.push(label)
  }
  captions(ctx,labels,w,h)
  canvas.setAttribute('aria-label','Alcance geométrico · '+labels.map(l=>l.name+' '+l.radius).join(' · '))
 }
 return {reset,refresh,update,list,set,forObject}
}
