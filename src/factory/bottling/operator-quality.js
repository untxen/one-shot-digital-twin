import {BufferGeometry,Float32BufferAttribute,MathUtils,Mesh,Vector3 as V} from 'three'
import {createPerson,personSpeed,posePerson} from '../../people/person.js'

const {lerp,smoothstep:ramp,clamp}=MathUtils
const period=300,landing=117,grasp=43,raised=1.294,neck=.283,mass=1.630
const side=.175,stand=-.687,stepPeriod=1.04

// Reuse the decimal point and the final digit of the original 1.630 legend.
// Both readings keep the bench font and work in software or the USD pose.
function tareDisplay(digits){
 const original=digits.children[0],source=original.geometry
 const data=[],pos=source.attributes.position,index=source.index
 for(let i=0;i<(index?.count||pos.count);i+=3){
  const face=[i,i+1,i+2].map(j=>index?index.getX(j):j)
  const x=pos.getX(face[0])
  const shifts=x>.292?[-.090,-.0495,-.025,0]:x>.229&&x<.242?[0]:[]
  for(const dx of shifts)for(const j of face)data.push(pos.getX(j)+dx,pos.getY(j),pos.getZ(j))
 }
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new Float32BufferAttribute(data,3))
 geometry.computeVertexNormals()
 const zero=new Mesh(geometry,original.material)
 zero.name='Tara_QA'
 zero.userData.kind='Mesh'
 digits.parent.add(zero)
 return zero
}

function phase(t,u){
 if(u<18)return t<150?'Selecciona una muestra':'Busca la siguiente muestra'
 if(u<grasp)return t<150?'Agarra el cuello':'Suelta la botella en el separador'
 if(u<63)return t<150?'Saca la botella de la caja':'Devuelve la botella a su hueco'
 if(u<100)return t<150?'Lleva la muestra a la balanza':'Lleva la muestra a la caja'
 if(u<landing)return t<150?'Centra la botella en el plato':'Retira la muestra del plato'
 if(u<129)return t<150?'Estabilización del peso':'Recupera la muestra'
 return 'Comprueba la masa bruta'
}

// One closed pick / weigh / put-back per front well. The two samples that
// start on the pan and the rubber pad fit the two unoccupied front wells.
export async function qualityOperator(doc){
 const desk=doc.root.getObjectByName('Muestreo_de_calidad')
 const samples=desk?.getObjectByName('SimReady_Muestras')
 const panel=desk?.getObjectByName('Terminal_QA'),digits=desk?.getObjectByName('Lectura_QA')
 const bottles=samples?.children.filter(o=>o.userData.qaSample)
 if(bottles?.length!==12||!panel||!digits)throw Error('Falta el puesto de muestreo QA / 07.')
 const parent=desk.parent,scale=digits.parent,terminal=panel.parent
 const actor=await createPerson({sex:'female',height:1.78,action:'walk'})
 actor.name='Operaria_calidad'
 actor.userData.label='Calidad · Pesaje de botellas'
 actor.userData.operator={role:'quality',auto:true}
 parent.add(actor)
 const zero=tareDisplay(digits)
 const rest=bottles.map(o=>o.position.clone())
 const pan=rest[10]
 const rack=rest.map(p=>p.clone())
 rack[10].set(-.289,-.105,.958)
 rack[11].set(-.423,-.105,.958)
 const route=[10,11,0,3]
 const stride=personSpeed(actor,'walk')*stepPeriod*.52
 const camera={position:[-3.19,-3.36,1.91],target:[-4.91,-2.61,1.20]}
 let state,version
 function release(){
  if(!state)return
  for(const i of route)bottles[i].position.copy(rest[i])
  digits.visible=true;zero.visible=false
  delete panel.userData.qaReading
  state=null
 }
 function update(frame){
  if(!actor.userData.operator?.auto||actor.parent!==parent||!actor.visible||
     !desk.visible||desk.parent!==parent||!samples.visible||!samples.parent||
     !scale.visible||!scale.parent||!terminal.parent||!panel.parent||
     route.some(i=>bottles[i].parent!==samples||!bottles[i].visible))return release()
  const f=clamp(Math.floor(frame),0,1200)
  const position=actor.children[0]?.geometry?.attributes.position
  if(state?.frame===f&&version===position?.version)return
  const batch=Math.floor(f/period)%4,t=f%period,u=Math.min(t,period-t)
  const id=route[batch],src=rack[id],next=rack[route[(batch+1)%4]],sample=bottles[id]
  // Restore from the same reference positions on every seek. No new
  // bottles are spawned, and the original nodes keep their labels and lids.
  for(const i of route)bottles[i].position.copy(rack[i])
  const slide=ramp(u,63,100),lift=ramp(u,grasp,63),land=ramp(u,100,landing)
  const carry=u>=grasp&&u<landing,loaded=u>=landing
  const p=sample.position
  const retreat=.087*Math.sin(Math.PI*slide)
  p.set(lerp(src.x,pan.x,slide),lerp(src.y,pan.y,slide)-.135*Math.sin(Math.PI*slide),
   lerp(lerp(src.z,raised,lift),pan.z,land))

  // Sidestep parallel to the bench. At each end the right shoulder is
  // above the same longitudinal axis as the bottle, with both boots still.
  const change=ramp(t,278,300),dx=pan.x-src.x
  const returning=t>150
  const transfer=u>63&&u<100
  const distance=transfer?dx:Math.abs(next.x-src.x)
  const progress=transfer?(returning?1-slide:slide):change
  const cycles=transfer?2:1
  const gait=clamp(distance/(stride*cycles),0,1)*Math.min(1,progress*7,(1-progress)*7)
  const sidestep=transfer?(returning?1:-1):Math.sign(src.x-next.x)
  const x=p.x-side+(next.x-src.x)*change
  actor.position.copy(parent.worldToLocal(desk.localToWorld(new V(x,stand-retreat,.002))))
  actor.rotation.z=Math.PI
  const extend=ramp(u,16,33)-ramp(u,126,139)
  const weight=ramp(u,2,17)-ramp(u,134,148)
  const approach=.10*(1-ramp(u,33,grasp)+ramp(u,landing,126))
  const right=desk.localToWorld(new V(lerp(x+side,p.x,extend),lerp(stand+.143,p.y,extend),p.z+neck+approach))
  const look=desk.localToWorld(new V(p.x,p.y,p.z+.21))
  look.lerp(panel.localToWorld(new V(0,-.09,.05)),ramp(u,120,139))
  const lean=.72*extend
  posePerson(actor,cycles*stepPeriod*progress,-1,1/24,{
   right,mode:'grip',look,weight,lean,gait,sidestep,palmClearance:.0111,baseClearance:.006
  })
  version=position?.version
  digits.visible=loaded;zero.visible=!loaded
  const task=phase(t,u),kg=loaded?mass:0
  const sampleId=sample.name.slice(-2)
  panel.userData.qaReading={sampleId,kg,phase:task,period,landing}
  state={role:'quality',task,phase:task,frame:f,sample:sample.name,slot:batch+1,
   weighing:loaded,kg,stable:u>=129,carrying:carry,contact:carry,hand:right.toArray(),
   bottle:desk.localToWorld(p.clone()).toArray(),look:look.toArray()}
 }
 function status(){
  return state?{...state,auto:true}:{role:'quality',auto:false,task:'Control manual',contact:false,carrying:false}
 }
 update(0)
 return {actor,update,release,status,camera,frame:84}
}
