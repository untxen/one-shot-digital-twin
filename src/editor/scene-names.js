// Only label known template objects. Never rewrite a prim name, a USD path or a user label.
import {t} from '../physical/language.js'
const samples=new WeakMap()
const plant={
 '01_Nave_industrial':'01 Factory building','02_Logistica':'02 Logistics','03_Embotellado':'03 Bottling','04_Envasado':'04 Packaging',
 '05_Robotica':'05 Robotics','06_Taller_CNC':'06 CNC workshop','07_Almacen':'07 Warehouse','08_Procesos':'08 Processes','09_Iluminacion':'09 Lighting'
}
const arm={Brazo_robotico:'Robot arm',Hombro:'Shoulder',Brazo:'Upper arm',Antebrazo:'Forearm',Muneca:'Wrist',Pinza:'Gripper',Articulaciones:'Joints',Giro_base:'Base rotation',Eje_hombro:'Shoulder axis',Eje_codo:'Elbow axis',Eje_muneca:'Wrist axis',Giro_pinza:'Gripper rotation'}
export function markSample(root,factory=false){
 const names=factory?plant:arm
 root.traverse(o=>{
  if(Object.hasOwn(names,o.name))samples.set(o,[o.name,names[o.name]])
 })
}
export function displayName(o){
 if(o?.userData?.label)return o.userData.label
 const name=samples.get(o)
 return name&&name[0]===o.name?t(...name):o?.name||t('Sin nombre','Unnamed')
}
export function sampleFile(doc){
 if(doc.factory&&doc.name==='Nova_Cola_Linea_07.usda')return t(doc.name,'Nova_Cola_Line_07.usda')
 if(doc.demo&&doc.name==='Brazo_robotico.usda')return t(doc.name,'Robot_arm.usda')
 return doc.name
}
