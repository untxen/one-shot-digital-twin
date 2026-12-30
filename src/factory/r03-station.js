import {MathUtils,Quaternion,Vector3} from 'three'

// Unlike the standalone demo the factory can change languages mid-session.
export const t=(es,en)=>globalThis.document?.documentElement?.lang==='en'?en:es
const deg=MathUtils.radToDeg
const wrap=a=>((a+180)%360+360)%360-180

// The planner uses robot-base metres, with positive rotation about +Z.
// Yaw zero is the vacuum tool orientation in the R03 pickup keyframe:
// the carton's long side runs parallel to the conveyor's X axis.
export function stationModel({root,robot,carton,belt,pallet,portable=false}){
 const toMetric=portable?root.getWorldQuaternion(new Quaternion()).invert():new Quaternion()
 function heading(o){
  const x=new Vector3(1,0,0).applyQuaternion(o.getWorldQuaternion(new Quaternion())).applyQuaternion(toMetric)
  return deg(Math.atan2(x.y,x.x))
 }
 const local=(o,p)=>robot.worldToLocal(o.localToWorld(new Vector3(...p))).toArray()
 const baseAngle=heading(robot)
 const yaw=a=>wrap(a-baseAngle+90)
 function obstacles(){
  const items=[]
  function box(object,offset,dims){
   let size=dims,angle=wrap(heading(object)-baseAngle)
   if(Math.abs(Math.abs(angle)-90)<1e-5){
    size=[dims[1],dims[0],dims[2]];angle=0
   }
   items.push({center:local(object,offset),size,yaw:angle})
  }
  const half=belt.userData.body.half,length=half[0]*2
  box(belt,belt.userData.body.offset,half.map(x=>2*x))
  // Match the A05 rails, photoeyes and pushbutton housings in rollers.js.
  for(const sign of [-1,1]){
   const edge=sign*(half[1]+.048)
   box(belt,[0,edge,.085],[length,.043,.17])
   for(const module of belt.children.filter(o=>/^SimReady_A05_01_CV0[23]$/.test(o.name))){
    box(module,[(belt.userData.moduleLength??length/3)*.422,edge,.21],[.076,.09,.243])
    box(module,[-.45,sign*(half[1]+.13),-.149],[.186,.15,.13])
   }
  }
  box(root,[11.92,-1.62,-.05],[8,8,.1])
  box(robot,[0,0,-.1225],[1.55,1.55,.245])
  box(pallet,[0,0,.07042],[1.198,.798,.14084])
  for(const stack of pallet.children.filter(o=>o.name.startsWith('Columna_'))){
   box(stack,[0,0,.48],[.548,.357,.96])
  }
  for(const name of ['Puerta_vertical_R03','Resguardo_6','Resguardo_7','Resguardo_4']){
   const fence=root.getObjectByName(name)
   for(const panel of fence?.children||[]){
    const body=panel.userData.body
    if(body?.half)box(panel,body.offset,body.half.map(x=>2*x))
   }
  }
  if(items.length>64)throw Error(t('Demasiados obstáculos para el planificador.','Too many obstacles for this planner.'))
  return items
 }
 function destination(){
  // Three filled columns surround the empty (+X,+Y) slot. Allow the same
  // 3.16 mm settling distance as the original A07 transfer animation.
  return {place:local(pallet,[.286,.188,.144+.319]),placeYaw:yaw(heading(pallet))}
 }
 function target({point,yaw:angle}){
  const world=portable?root.localToWorld(point.clone()):point.clone()
  return {pick:robot.worldToLocal(world).toArray(),yaw:yaw(angle)}
 }
 function verifyPickup(goal){
  // Ground truth is used only as a simulation interlock after perception,
  // never to generate or adjust the requested goal.
  const error=new Vector3(...goal.pick).distanceTo(new Vector3(...local(carton,[0,0,0])))
  const angle=Math.abs(wrap(yaw(heading(carton))-goal.yaw))
  if(error>.006||Math.min(angle,180-angle)>1)
   throw Error(t('La pose no coincide con la caja. Se cancela el agarre.','The pose no longer matches the carton. Grasp cancelled.'))
 }
 return {target,destination,obstacles,verifyPickup}
}
