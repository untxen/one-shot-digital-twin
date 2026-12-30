import {MathUtils,Vector3} from 'three'
import {createPerson,posePerson} from '../../people/person.js'
import {bottlePose,lineStatus} from './bottling.js'
import {liters} from '../../physics/fluids/pouring.js'

const smooth=MathUtils.smoothstep
const pulse=(t,a,b,c,d)=>smooth(t,a,b)-smooth(t,c,d)

// Coordinates in the FILL terminal's display, measured from its top left.
// The web diagram is 2.45 mm in front of the glass. The operator points
// just short of that surface and never operates the stop/reset controls.
function screen(panel,u,v,gap=0){
 const {width,height,front,cz}=panel.userData.instrument
 return panel.localToWorld(new Vector3((u-.5)*width,front-.00245-gap,cz+(.5-v)*height))
}

export async function productionOperator(doc){
 const panel=doc.root.getObjectByName('Terminal_FILL')
 if(panel?.userData.instrument?.id!=='FILL'||!doc.line)throw Error('Falta el terminal de dosificación de la línea PET.')
 const parent=panel.parent.parent
 const actor=await createPerson({sex:'female',height:1.75,axis:'Z',unit:1})
 actor.name='Operaria_produccion'
 actor.userData.label='Producción · Dosificación'
 actor.userData.operator={role:'production',auto:true}
 // Stand on the capper side of the panel so the three nozzles, the HMI
 // camera and the walking aisle by the QA bench all remain clear.
 actor.position.copy(parent.worldToLocal(screen(panel,.5,.5))).add(new Vector3(.515,-.304,0))
 actor.position.z=0
 actor.rotation.z=Math.PI+MathUtils.degToRad(50)
 parent.add(actor)
 actor.updateWorldMatrix(true,false)
 const anchor=panel.worldToLocal(actor.getWorldPosition(new Vector3())),position=new Vector3()
 const camera={position:[-3.63,-2.36,1.66],target:[-2.56,-.92,1.33]}
 let state,version
 function update(frame){
  if(!actor.userData.operator?.auto||!actor.parent)return
  const f=MathUtils.clamp(Math.floor(frame),0,1200)
  // An editor can move, delete or hide the instrument. Keep watching the
  // transfer without reaching for a screen that is no longer at this post.
  const available=!!(panel.visible&&panel.parent?.visible&&panel.parent.parent===parent&&
   panel.worldToLocal(actor.getWorldPosition(position)).distanceTo(anchor)<.025)
  // The animation is sampled at 24 Hz, even when the viewport runs faster.
  // Detect a fresh skin from undo/redo or generic posing at the same time.
  const positions=actor.children[0]?.geometry?.attributes.position
  if(state?.frame===f&&state.available===available&&version===positions?.version)return
  const line=lineStatus(f)
  // Four 75-frame indexes. Verify the PET count as the valves close,
  // check belt speed at peak transfer, and visually inspect two batches.
  const q=f%300,r=f-(line.cycle-1)*75
  const count=pulse(q,21,42,52,73),speed=pulse(q,186,206,214,235)
  const weight=available?count+speed:0
  const reading=available?pulse(q,11,22,57,74)+pulse(q,174,187,220,239):0
  const field=q<150?'PET':'CINTA'
  // Follow a short approach arc in front of the glass, then extend the
  // finger. A straight blend would skim the bezel on the way up.
  const left=available?screen(panel,.82,field==='PET'?.55:.79,.014+.032*(1-weight**8)):null
  // The slot between the filler and capper shows the outgoing bottle.
  // It starts stationary, then moves at the actual indexed belt speed.
  const item=bottlePose(11-line.cycle,0,f)
  const next=bottlePose(10-line.cycle,0,f)
  const look=parent.localToWorld(new Vector3(item.x,item.y,item.z+.205))
  look.lerp(parent.localToWorld(new Vector3(next.x,next.y,next.z+.205)),smooth(r,57,73))
  const level=available?pulse(r,6,16,30,43):0
  if(level)look.lerp(screen(panel,.23,.33),level)
  if(reading)look.lerp(left,reading)
  const targets={left,weight,mode:'touch',look,lookWeight:1,lean:.22*reading}
  // Nine idle cycles per factory loop avoid a posture jump on wrap.
  posePerson(actor,(f%1200)/1200*9*5.6,-1,1/24,targets)
  version=positions?.version
  const task=reading>.5?(field==='PET'?'Verifica el recuento de botellas':'Comprueba la velocidad de la cinta'):
   level>.5?'Lee el volumen dosificado':'Inspecciona la transferencia al taponado'
  state={role:'production',frame:f,task,available,phase:line.phase,cycle:line.cycle,bottles:line.bottles,
   speed:line.speed,fill:line.fill,litres:Math.round(line.fill*liters*1000)/1000,field:reading>.5?field:level>.5?'VOLUMEN':'ENVASE',
   pointing:weight>.99,contact:false,target:(weight?left:look).toArray(),look:look.toArray()}
 }
 function status(){
  const auto=!!actor.userData.operator?.auto
  return auto?{...state,auto}:{role:'production',auto,task:'Control manual',pointing:false,contact:false}
 }
 update(0)
 return {actor,camera,update,status}
}
