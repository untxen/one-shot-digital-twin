import * as T from 'three'
import {canDeform,deformation,materialRestitution} from '../physics/deformable.js'
import {mediaConfig,mediaTypes} from '../physics/media/config.js'
import {makeRobot} from '../robots/kinematics.js'
import {t} from '../physical/language.js'
import {isR03Candidate} from '../physical/r03-compat.js'

export function newBall(unit){
 const ball=new T.Mesh(new T.SphereGeometry(.18/unit,48,32),new T.MeshStandardMaterial({color:0xff7135,roughness:.48}))
 ball.name=t('Pelota','Ball')
 ball.userData={kind:'Mesh',deformable:deformation(),body:{mode:'dynamic',shape:'ball',mass:.45,friction:.52,bounce:materialRestitution()}}
 return ball
}
export function physique(o){
 const u=o.userData
 return u.medium?.type||(u.body?u.deformable?'soft':'rigid':'none')
}
function reserved(o){
 const u=o.userData
 return o.isLight||o.isSkinnedMesh||o.isInstancedMesh||u.kind==='Camera'||u.light||u.joint||u.person||u.personPart!=null||u.articulation||u.softBody||u.pandaCell||u.aiStation||u.liquid||u.flexible||u.cable||u.operator
}
// A collider owns its descendant meshes. Do not silently detach another body,
// an authored joint, or a mechanism that already drives this geometry.
export function physicsOptions(o,root){
 if(!o||o===root||reserved(o))return []
 const u=o.userData
 if(u.conveyor)return ['rigid','none']
 if(!u.body&&!u.medium){
  for(let p=o.parent;p&&p!==root;p=p.parent)if(reserved(p)||p.userData.medium||p.userData.body)return []
  let mesh=false,conflict=false
  o.traverse(child=>{
   if(child.isMesh)mesh=true
   if(child!==o&&(reserved(child)||child.userData.body||child.userData.medium))conflict=true
  })
  if(!mesh||conflict)return []
 }
 if(u.keys?.length||u.clamp||u.cableAnchor)return ['none','rigid']
 return ['none','rigid',...canDeform(o)?['soft']:[],...mediaTypes]
}
export function changePhysics(o,type,linked){
 const u=o.userData
 if(type===physique(o))return
 if(type==='rigid'||type==='soft'){
  const soft=type==='soft'
  if(!u.body)u.body={mode:'dynamic',shape:o.geometry?.type==='SphereGeometry'?'ball':'box',mass:1,friction:.5,bounce:soft?materialRestitution():.1}
  if(soft){u.body.mode='dynamic';u.deformable=deformation()}
  else delete u.deformable
  delete u.medium
 }else{
  if(linked)throw Error(t('Elimina primero las articulaciones de esta pieza.','Remove this part’s joints first.'))
  delete u.body;delete u.deformable
  delete u.conveyor;delete u.conveyorDefault
  if(type==='none')delete u.medium
  else u.medium=mediaConfig({type})
 }
 u.bodyEdit=true
}
export function checkPair(a,b){
 return a!==b&&!(a&&b&&(a.getObjectByProperty('uuid',b.uuid)||b.getObjectByProperty('uuid',a.uuid)))
}
export function anchorPoint(a,b,mode){
 const pos=o=>o.getWorldPosition(new T.Vector3())
 if(!a||!b)return pos(a||b)
 return mode==='mid'?pos(a).lerp(pos(b),.5):pos(mode==='a'?a:b)
}

// Keep a separate binding for each connected mechanism, even for imported
// assemblies with multiple arms under a single World or robot group.
export function robotIndex(doc,map,label){
 const index=new Map(),rig=makeRobot(doc,map),rootByLink=new Map(),groups=new Map()
 for(const o of map.values()){
  const kind=o.userData.pandaCell?'panda':o.userData.aiStation||isR03Candidate(doc,o)?'r03':null
  if(kind)index.set(o,{object:o,kind,label:label(o)})
 }
 let n=0
 for(const e of rig?.links||[]){
  const base=rootByLink.get(e.a)||e.a||e.b
  rootByLink.set(e.b,base)
  if(!groups.has(base))groups.set(base,{links:new Set([base]),axes:[]})
  const g=groups.get(base)
  g.links.add(e.b);g.links.add(e.o)
  if(e.j.type!=='fixed')g.axes.push({index:++n,name:label(e.o),linear:e.linear,min:e.j.min,max:e.j.max,value:e.value})
 }
 const owners=new Map()
 for(const [base,g] of groups){
  let owner=base
  for(let p=base;p&&p!==doc.root;p=p.parent)if(p.userData.articulation||p.userData.robotFlow||p.userData.robotPath||p.userData.apis?.includes('PhysicsArticulationRootAPI')||index.has(p)){owner=p;break}
  g.parent=owner
  owners.set(owner,(owners.get(owner)||0)+1)
 }
 for(const [base,g] of groups){
  const object=owners.get(g.parent)===1?g.parent:base
  const arm=index.get(object)||{object,kind:'arm',label:label(object),axes:g.axes}
  index.set(object,arm)
  for(const link of g.links)if(!index.has(link))index.set(link,arm)
 }
 return index
}
