import {Vector3,Quaternion} from 'three'
import {t} from '../factory/r03-station.js'

const name='R03_Descarga_FANUC_M710iC_50E'
const names=[name,'Paquete_R03_Descarga_1','Carga_R03','Cinta_paquetes',
 'Puerta_vertical_R03','Resguardo_6','Resguardo_7','Resguardo_4']
// A saved program stays editable even if a later edit broke the cell.
// Recognition alone never authorizes simulation.
export function isR03Candidate(doc,o){
 if(o?.name!==name)return false
 if(doc.factory||o.userData.robotFlow?.nodes?.some(n=>n.command.startsWith('r03.')))return true
 return !!o.getObjectByName('J6_link')?.getObjectByName('TCP')&&
  names.slice(1).every(n=>doc.root.getObjectByName(n))
}

const near=(a,b,tol=.0002)=>Array.isArray(a)&&a.length===b.length&&
 a.every((v,i)=>Number.isFinite(v)&&Math.abs(v-b[i])<=tol)
const identity=[0,0,0,1],zero=[0,0,0],quarter=[0,0,Math.SQRT1_2,Math.SQRT1_2]
const rotation=(q,r)=>near(q,r)||near(q,r.map(x=>-x))
function pose(node,position,q=identity){
 if(!node||!node.visible)return false
 const m=node.matrixWorld
 return near(node.getWorldPosition(new Vector3()).toArray(),position)&&
  rotation(node.getWorldQuaternion(new Quaternion()).toArray(),q)&&
  Math.abs(m.determinant()-1)<.0002&&Math.abs(m.getMaxScaleOnAxis()-1)<.0002
}
function check(ok){
 if(!ok)throw Error(t('Este USD no conserva la calibración de R03. Puedes editar el flujo. Para ejecutarlo, abre la Línea 07 original o añade una estación FANUC.',
  'This USD lacks the R03 calibration. You can edit the workflow. Open the original Line 07 or add a FANUC station to run it.'))
}

// Nova Cola Line 07, release r8. The scene reader does not recreate
// userData.keys from USD time samples. Validate the *imported* articulated
// chain before computing the same observation pose as frame 28 by FK.
export function restoreObservation(doc,robot,rig){
 const {root}=doc
 check(doc.unit===1&&doc.axis==='Z'&&isR03Candidate(doc,robot))
 const seen=new Set()
 root.traverse(o=>{
  if(names.includes(o.name)){check(!seen.has(o.name));seen.add(o.name)}
 })
 check(seen.size===names.length)
 const [,carton,pallet,belt,...fences]=names.map(n=>root.getObjectByName(n))
 check(pose(robot,[11.92,-1.62,.245],quarter)&&pose(robot.getObjectByName('robot_base'),[11.92,-1.62,.245],quarter))
 check(pose(carton,[11.76,0,1.348])&&near(carton.userData.body?.half,[.274,.1785,.1595]))
 check(pose(pallet,[9.924,-1.768,.005])&&pose(belt,[10.01,0,1.029])&&belt.userData.conveyor)
 check(near(belt.userData.body?.half,[3.11,.51,.128])&&near(belt.userData.body?.offset,[0,0,-.128]))
 check(pose(belt.getObjectByName('SimReady_A05_01_CV03'),[10.01+6.22/3,0,1.029])&&
  pose(belt.getObjectByName('SimReady_A05_01_CV02'),[10.01,0,1.029]))
 const stacks=pallet.children.filter(o=>o.name.startsWith('Columna_'))
 check(stacks.length===3&&[[-.286,-.188],[-.286,.188],[.286,-.188]].every(
  ([x,y])=>stacks.some(o=>pose(o,[9.924+x,-1.768+y,.149]))))
 const guards=[[3,.893333,.775,[7.244,-3.64,0]],[1,.548,.85,[12.604,-3.64,0]],
  [2,.6925,.85,[13.7,-3.64,0]],[2,.755,.85,[13.08,.94,0]]]
 fences.forEach((f,i)=>{
  const [count,width,height,origin]=guards[i]
  check(pose(f,origin,i<2?identity:quarter)&&f.children.length===count&&
   f.children.every((o,n)=>o.visible&&near(o.position.toArray(),[(1+2*n)*width,0,0])&&
    near(o.userData.body?.half,[width,.034,height])&&near(o.userData.body?.offset,[0,0,height])))
 })
 const joints=[
  ['Z',-180,180,[0,0,.565],identity,0],
  ['Y',-90,135,[.15,0,0],identity,25.67567],
  ['Y',-80.5,205,[0,0,.87],[1,0,0,0],59.20414],
  ['X',-360,360,[0,0,.17],[0,0,1,0],90],
  ['Z',-190,190,[1.016,0,0],identity,123.52847],
  ['X',-360,360,[0,0,.16],[0,0,1,0],0]
 ]
 check(rig?.axes.length===6&&rig.links.length===6&&near(rig.tip.toArray(),[.383,0,0]))
 for(const [i,e] of rig.axes.entries()){
  const [axis,min,max,p,r]=joints[i],j=e.j
  check(e.a?.name===(i?'J'+i+'_link':'robot_base')&&e.b.name==='J'+(i+1)+'_link'&&
   j.type==='revolute'&&j.axis===axis&&near([j.min,j.max],[min,max])&&near(j.pos0,p)&&
   near(j.pos1,zero)&&rotation(j.rot0,r)&&rotation(j.rot1,r))
 }
 for(const [i,e] of rig.axes.entries())e.value=joints[i][5]
 rig.forward()
 root.updateMatrixWorld(true)
 const attitude=[-Math.SQRT1_2,0,Math.SQRT1_2,0]
 check(pose(rig.end.b,[11.76,-.34,2.297],attitude)&&
  pose(rig.end.b.getObjectByName('TCP'),[11.76,-.34,1.914],attitude))
 const pads=rig.end.b.children.filter(o=>['Pad4','Pad6'].includes(o.name)&&o.visible)
 check(pads.length===1&&pose(pads[0],[11.76,-.34,2.297],attitude)&&!!pads[0].getObjectByProperty('isMesh',true))
}
