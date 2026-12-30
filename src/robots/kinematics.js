import * as T from 'three'
const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4
const deg=Math.PI/180,one=new V(1,1,1)
const rigid=o=>o?new M().compose(o.getWorldPosition(new V()),o.getWorldQuaternion(new Q()),one):new M()
const pos=m=>new V().setFromMatrixPosition(m)
const rot=m=>new Q().setFromRotationMatrix(m)
const unitAxis=a=>new V().setComponent(Math.max(0,'XYZ'.indexOf(a)),1)
function localFrame(o,p,r){
 const v=new V(...(p||[0,0,0]))
 if(o)v.multiply(o.getWorldScale(new V()))
 return new M().compose(v,r?new Q(...r).normalize():new Q(),one)
}
function measured(j,A,B){
 const delta=A.clone().invert().multiply(B),axis=unitAxis(j.axis)
 if(j.type==='prismatic')return pos(delta).dot(axis)
 const q=rot(delta)
 let angle=2*Math.atan2(new V(q.x,q.y,q.z).dot(axis),q.w)/deg
 while(angle>180)angle-=360
 while(angle< -180)angle+=360
 return angle
}
// Use body0/body1 and both local joint frames. Retain the authored bind pose for
// fixed attachments and the component of a rest transform orthogonal to the DOF.
function inArticulation(o){
 for(;o;o=o.parent)if(o.userData.articulation)return true
 return false
}
export function makeRobot(doc,map,{simulation=false,owner}={}){
 doc.root.updateMatrixWorld(true)
 const edges=[],incoming=new Map(),initial=new Map(),notes=[]
 for(const o of map.values()){
  const j=o.userData.joint
  if(!j?.enabled||!['fixed','revolute','prismatic'].includes(j.type))continue
  if(!j.b&&j.a&&j.type==='fixed')continue
  const reverse=!j.b,a=map.get(reverse?j.b:j.a),b=map.get(reverse?j.a:j.b)
  // Passive joints must remain in Rapier during normal playback. The axis
  // controller can explicitly take over the whole chain in manual mode.
  if(simulation&&!j.drive&&!inArticulation(a)&&!inArticulation(b))continue
  if(!b||a===b||incoming.has(b)){notes.push(o.name);continue}
  const parent=rigid(a),child=rigid(b)
  const frameA=localFrame(a,reverse?j.pos1:j.pos0,reverse?j.rot1:j.rot0)
  const frameB=localFrame(b,reverse?j.pos0:j.pos1,reverse?j.rot0:j.rot1)
  const pivot=parent.clone().multiply(frameA)
  const direction=reverse?-1:1
  const home=measured(j,pivot,child.clone().multiply(frameB))*direction
  const edge={o,j,a,b,home,value:home,frameA,attachment:pivot.clone().invert().multiply(child),direction,axis:unitAxis(j.axis),linear:j.type==='prismatic'}
  incoming.set(b,edge);edges.push(edge)
 }
 let ordered=[]
 const unused=new Set(edges)
 for(let progress=true;progress&&unused.size;){
  progress=false
  for(const e of unused)if(!unused.has(incoming.get(e.a))){
   ordered.push(e);unused.delete(e);progress=true
  }
 }
 for(const e of unused)notes.push(e.o.name)
 // Match the root body used by robotIndex. Joints may live in a sibling
 // scope, and the links of a robot can be siblings rather than a hierarchy.
 // Exclude other mechanisms before snapshotting or applying any poses.
 if(owner){
  const bases=new Map()
  ordered=ordered.filter(e=>{
   const base=bases.get(e.a)||e.a||e.b
   bases.set(e.b,base)
   for(let p=base;p;p=p.parent){
    if(p===owner)return true
    if(p.userData.articulation||p.userData.robotFlow)return false
   }
   return false
  })
 }
 const axes=ordered.filter(e=>e.j.type!=='fixed')
 if(!axes.length)return null
 const active=new Set(axes.map(e=>e.b))
 for(const e of axes)for(let a=e.a;a;a=incoming.get(a)?.a)active.add(a)
 for(const e of ordered)if(active.has(e.a))active.add(e.b)
 const links=ordered.filter(e=>active.has(e.b))
 for(const o of active)initial.set(o,{position:o.position.clone(),quaternion:o.quaternion.clone()})
 function chain(end){
  let e=end,list=[]
  while(e){if(e.j.type!=='fixed')list.unshift(e);e=incoming.get(e.a)}
  return list
 }
 const ends=links.filter(e=>!links.some(f=>e.b===f.a)&&chain(e).length).sort((a,b)=>chain(b).length-chain(a).length)
 const clamp=(e,v)=>T.MathUtils.clamp(v,e.j.min,e.j.max)
 const unit=doc.unit||1
 let end=ends[0]||axes.at(-1),tip=new V(),scale=1
 const worldTip=()=>end.b.localToWorld(tip.clone())
 function choose(e,offset){
  end=e
  const box=new T.Box3().setFromObject(e.b)
  tip=box.isEmpty()?new V():e.b.worldToLocal(box.getCenter(new V()))
  let tcp
  e.b.traverse(o=>{if(!tcp&&/^(tool0|tcp|tool_center_point|end_effector|ee_link|tool_frame|flange)$/i.test(o.name))tcp=o})
  if(offset)tip.copy(offset)
  else if(tcp)tip=e.b.worldToLocal(tcp.getWorldPosition(new V()))
  else if(doc.demo&&e.b.name==='Pinza')tip.set(0,0,-.87)
  const es=chain(e),first=es[0]
  scale=Math.max(.001/unit,worldTip().distanceTo(pos(rigid(first.a).multiply(first.frameA))),box.getSize(new V()).length()*.2)
 }
 choose(end)
 function forward(){
  const worlds=new Map()
  for(const e of links){
   const f=(worlds.get(e.a)||rigid(e.a)).clone().multiply(e.frameA)
   e.origin=pos(f);e.worldAxis=e.axis.clone().applyQuaternion(rot(f)).multiplyScalar(e.direction)
   const d=(e.value-e.home)*e.direction
   const motion=e.linear?new M().makeTranslation(e.axis.clone().multiplyScalar(d)):new M().makeRotationAxis(e.axis,d*deg)
   const next=f.multiply(motion).multiply(e.attachment)
   worlds.set(e.b,next)
   const p=e.b.parent
   e.b.position.copy(p.worldToLocal(pos(next)))
   e.b.quaternion.copy(p.getWorldQuaternion(new Q()).invert()).multiply(rot(next)).normalize()
   e.b.updateWorldMatrix(false,false)
  }
  return worldTip()
 }
 function inverse(target){
  const route=chain(end)
  let current=forward(),err=current.distanceTo(target),best=route.map(e=>e.value)
  // Damped least squares, solving a 3x3 system in Cartesian space.
  for(let k=0;k<36&&err>scale*.00012;k++){
   let xx=.00085,yy=xx,zz=xx,xy=0,xz=0,yz=0
   const cols=route.map(e=>{
    const c=e.linear?e.worldAxis.clone():e.worldAxis.clone().cross(current.clone().sub(e.origin)).divideScalar(scale)
    xx+=c.x*c.x;xy+=c.x*c.y;xz+=c.x*c.z;yy+=c.y*c.y;yz+=c.y*c.z;zz+=c.z*c.z
    return c
   })
   const solve=new T.Matrix3().set(xx,xy,xz,xy,yy,yz,xz,yz,zz).invert()
   const change=target.clone().sub(current).divideScalar(scale).clampLength(0,.15).applyMatrix3(solve)
   route.forEach((e,i)=>{
    const delta=T.MathUtils.clamp(cols[i].dot(change),-.18,.18)
    e.value=clamp(e,e.value+delta*(e.linear?scale:1/deg))
   })
   current=forward()
   const next=current.distanceTo(target)
   if(next<err){best=route.map(e=>e.value);err=next}
  }
  route.forEach((e,i)=>e.value=best[i]);forward()
  return err
 }
 function reset(){for(const e of axes)e.value=e.home;return forward()}
 function stop(){for(const [o,t] of initial){o.position.copy(t.position);o.quaternion.copy(t.quaternion)}doc.root.updateMatrixWorld(true)}
 return {axes,links,ends,active,notes,forward,inverse,reset,stop,worldTip,choose,chain,get scale(){return scale},get tip(){return tip},get end(){return end},set(e,value){e.value=clamp(e,value);return forward()}}
}
