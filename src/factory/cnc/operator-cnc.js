import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group,material} from '../../robots/robot.js'
import {applyAt} from '../../scene/animation.js'
import {createPerson,personSpeed,posePerson} from '../../people/person.js'

// All coordinates are in metres, relative to the workshop floor. The billet
// stays in the workcell's original node from the Syncro10 to the dispatch lift.
const pi=Math.PI,half=pi/2,V=T.Vector3,lerp=T.MathUtils.lerp
const ramp=(t,a,b)=>T.MathUtils.smoothstep(t,a,b)
const pickX=-4.944,dropX=-3.258,railY=4.49,railZ=.968,readyZ=1.042,carryZ=1.134
const pickupReach=.49,releaseReach=.51,stand=pickX+pickupReach,finish=dropX-releaseReach
const idle=[-4.18,3.045],approach=[stand,railY],delivery=[finish,railY],clear=[finish-.177,railY]
const head=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1])
const toBed=head(idle,approach),back=head(clear,idle)
const floorZ=.002

// The barrel table rises only after the load has cleared the last A05 roller.
// The drawer in the cart receives the same billet, then the safety leaves
// close above it. At loop rollover both the delivery bin and the mill are shut.
function equipment(parent){
 const station=group('Puesto_salida_CNC',parent)
 const base=group('Mesa_de_giro',station,[pickX,railY,0])
 const rotor=group('Disco_de_transferencia',base)
 const cart=group('Carro_de_expedicion_CNC',station,[dropX,railY,0])
 const tray=group('Bandeja_de_aluminio',cart)
 const doors=[-1,1].map(s=>group(s===1?'Tapa_posterior':'Tapa_anterior',cart))
 const paints={
  steel:material(['Inox_CNC','#a9b5c3',.78,.31]),dark:material(['Juntas_CNC','#1d2631',.28,.6]),
  blue:material(['Chapa_CNC','#346091',.36,.41]),highlight:material(['Indicador_CNC','#ffae28',.22,.42])
 }
 const batches=new Map()
 function add(o,k,g,x,y,z){
  const batch=batches.get(o)||new Map(),a=batch.get(k)||[]
  if(g.index)g=g.toNonIndexed()
  a.push(g.translate(x,y,z))
  batch.set(k,a);batches.set(o,batch)
 }
 const box=(o,k,x,y,z,w,d,h,b=0)=>add(o,k,b?new RoundedBoxGeometry(w,d,h,1,b):new T.BoxGeometry(w,d,h),x,y,z)
 const axis=(o,k,x,y,z,r,h,dir='z',sides=18)=>{
  const g=new T.CylinderGeometry(r,r,h,sides)
  if(dir==='z')g.rotateX(half)
  if(dir==='x')g.rotateZ(half)
  add(o,k,g,x,y,z)
 }
 box(base,'blue',0,0,.052,.365,.36,.065,.008)
 box(base,'steel',0,0,.4,.192,.192,.68,.01)
 box(base,'blue',0,0,.755,.325,.31,.117,.012)
 axis(base,'dark',0,0,.83,.135,.036,'z',36)
 // The piston remains engaged with its sleeve at full travel.
 axis(rotor,'steel',0,0,-.116,.078,.182)
 axis(rotor,'dark',0,0,-.041,.125,.052,'z',40)
 axis(rotor,'steel',0,0,-.023,.135,.009,'z',48)
 for(const s of [-1,1]){
  for(const a of [-1,1]){
   axis(base,'dark',s*.14,a*.14,.011,.029,.022)
   axis(base,'steel',s*.14,a*.14,.092,.013,.015,'z',6)
  }
  box(rotor,'dark',s*.09,0,-.00925,.074,.129,.0185,.003)
  box(rotor,'highlight',0,s*.108,-.0175,.066,.028,.002)
 }
 box(base,'dark',0,-.161,.749,.174,.017,.068,.005)
 for(let i=0;i<5;i++)box(base,'highlight',.06-i*.03,-.171,.75,.018,.004,.015)
 base.userData.contactShadows=[[0,0,.001,.57,.53]]
 // A guarded shipping trolley with toe clearance, swivel casters, a push
 // handle away from the loading face and a two-leaf retractable cover.
 box(cart,'dark',0,0,.147,.454,.79,.052,.013)
 box(cart,'blue',0,0,.295,.427,.758,.251,.015)
 for(const s of [-1,1]){
  box(cart,'steel',s*.202,0,.688,.022,.746,.564,.004)
  box(cart,'blue',0,s*.362,.69,.397,.022,.569,.004)
  box(cart,'dark',s*.174,0,.976,.049,.778,.024,.004)
  for(const a of [-1,1]){
   axis(cart,'dark',s*.166,a*.301,.047,.047,.036,'x',22)
   axis(cart,'steel',s*.166,a*.301,.047,.027,.039,'x')
   axis(cart,'dark',s*.166,a*.301,.047,.008,.066,'x',6)
   for(const v of [-1,1])box(cart,'steel',s*.166+v*.025,a*.301,.078,.008,.039,.078)
   axis(cart,'steel',s*.166,a*.301,.114,.032,.02)
   box(cart,'steel',s*.204,a*.355,.609,.026,.033,.69)
   axis(cart,'dark',s*.205,a*.32,.991,.006,.007,'z',6)
  }
  box(cart,'steel',0,s*.369,.701,.37,.025,.048)
  box(cart,'highlight',0,s*.386,.702,.344,.008,.021)
  axis(cart,'steel',.238,s*.25,.955,.011,.269)
  box(cart,'dark',.218,s*.25,.827,.068,.047,.033,.005)
  const door=doors[s>0?1:0]
  box(door,'steel',0,0,.959,.302,.183,.015,.003)
  box(door,'highlight',0,-s*.076,.967,.265,.022,.002)
  box(tray,'dark',0,s*.075,-.003,.128,.063,.006)
 }
 axis(cart,'dark',.238,0,1.093,.016,.537,'y')
 box(cart,'dark',0,-.38,.8,.234,.011,.095,.006)
 // Asset plate with stock lines on the front.
 for(const s of [-1,1])for(const t of [-1,1])axis(cart,'steel',s*.105,-.388,.8+t*.033,.0032,.005,'y',8)
 for(let i=0;i<18;i++)box(cart,'steel',-.088+i*.0104,-.387,.8,.002+(i%3)*.001,.004,.039)
 box(tray,'steel',0,0,-.019,.238,.228,.026,.005)
 axis(tray,'dark',0,0,-.245,.071,.428)
 cart.userData.contactShadows=[[0,0,.001,.75,1.2]]
 for(const [owner,batch] of batches){
  for(const [k,list] of batch){
   const mesh=new T.Mesh(mergeGeometries(list),paints[k])
   mesh.name='Acabado_'+k
   mesh.userData.kind='Mesh'
   mesh.castShadow=mesh.receiveShadow=true
   owner.add(mesh)
  }
 }
 return {station,cart,base,rotor,tray,doors}
}

function motion(t,a,b,A,B,stride,cycles=1){
 const duration=b-a,r=Math.min(8,duration*.3)
 const f=Math.max(0,Math.min(duration,t-a))
 // A trapezoidal speed profile keeps a planted foot still on the floor.
 const u=(f<r?f*f/(2*r):f<duration-r?f-r*.5:duration-r-(duration-f)**2/(2*r))/(duration-r)
 const amplitude=Math.min(1,Math.hypot(B[0]-A[0],B[1]-A[1])/Math.abs(cycles*stride))
 return {x:lerp(A[0],B[0],u),y:lerp(A[1],B[1],u),step:cycles*u,gait:amplitude*Math.min(1,f/r,(duration-f)/r)}
}
function worker(t,stride){
 let yaw=-2.52,walk,step
 const turn=(from,to,start,end,cycles=1)=>{
  const u=ramp(t,start,end)
  step+=cycles*u
  walk.gait+=.215*Math.sin(pi*u)
  return lerp(from,to,u)
 }
 // The gait cycle scales down for the short walk and the backward step.
 // Whole cycles at the end of the sequence make scrubbing and looping agree.
 if(t<=946){
  walk=motion(t,809,859,idle,approach,stride,1.25)
  step=Math.min(t,779)*7/779+walk.step
  yaw=turn(yaw,toBed,779,809)
  yaw=turn(yaw,-half,859,886)
 }else if(t<=1081){
  walk=motion(t,1007,1040,approach,delivery,stride)
  step=.25+walk.step
  yaw=turn(-half,half,957,1007,2)
 }else{
  const reverse=t<1099
  walk=reverse?motion(t,1081,1099,delivery,clear,stride,-.5):motion(t,1120,1166,clear,idle,stride,1.25)
  step=(reverse?.25:-.25)+walk.step
  yaw=turn(half,back,1099,1120)
  yaw=turn(yaw,-2.52,1166,1196)
 }
 return {...walk,yaw,step:step-Math.floor(step)}
}
function phase(t){
 if(t<675)return 'Supervisión de mecanizado'
 if(t<818)return 'Espera a que se retire el cobot'
 if(t<899)return 'Salida por rodillos'
 if(t<922)return 'Orientación de la pieza'
 if(t<937)return 'Agarre a dos manos'
 if(t<957)return 'Elevación de aluminio'
 if(t<1040)return 'Traslado al carro'
 if(t<1069)return 'Depósito en bandeja'
 if(t<1109)return 'Descenso de bandeja'
 if(t<1136)return 'Cierre del carro'
 return 'Regreso al puesto'
}

export async function cncOperator(doc){
 const shop=doc.cnc?.root?.parent
 if(!shop)throw Error('Falta el taller CNC de la fábrica.')
 const piece=shop.getObjectByName('Pieza_fresada_1')
 if(!piece?.userData.keys?.length)throw Error('Falta la pieza de salida del cobot CNC.')
 const hidden=['Cubierta_salida_CNC','Pieza_fresada_2','Pieza_fresada_3'].map(n=>shop.getObjectByName(n))
 const actor=await createPerson({sex:'male',height:1.74,action:'walk'})
 actor.name='Operario_CNC_01'
 actor.userData.label='CNC · Expedición de aluminio'
 actor.userData.operator={role:'cnc',auto:true}
 shop.add(actor)
 const {station,rotor,tray,doors}=equipment(shop)
 const period=1.04,stride=personSpeed(actor,'walk')*period
 const aim=new V(),panel=new V(-5.09,4.91,1.45),left=new V(),right=new V(),saved=new Map()
 let frame=0,active=false,posedFrame,version
 function update(f){
  if(!actor.userData.operator?.auto||actor.parent!==shop||!piece.userData.keys?.length||
    piece.parent!==shop||!piece.visible||station.parent!==shop||!actor.visible)return release()
  frame=T.MathUtils.clamp(f,0,1200)
  if(!active){
   active=station.visible=true
   for(const o of hidden)if(o){saved.set(o,o.visible);o.visible=false}
  }
  const t=frame,body=worker(t,stride)
  actor.position.set(body.x,body.y,floorZ)
  actor.rotation.z=body.yaw
  const rotate=-half*ramp(t,899,921)
  const plate=lerp(railZ,readyZ,ramp(t,893,909)-ramp(t,984,1010))
  const drop=ramp(t,1084,1109)
  const aperture=ramp(t,997,1024)-ramp(t,1112,1136)
  rotor.position.z=plate-.028
  rotor.rotation.z=rotate+half*ramp(t,989,1017)
  tray.position.z=lerp(.759,readyZ-.028,ramp(t,1026,1044)-drop)
  doors.forEach((o,i)=>{o.position.y=(i===1?1:-1)*lerp(.092,.283,aperture)})
  const deliveryHeight=tray.position.z+.028
  // The animation keys own all motion until the gripper clears the stock.
  // Never clone, reparent or swap the billet during handling.
  if(t>818){
   piece.scale.setScalar(1)
   if(t<937){
    piece.position.set(lerp(-6.472,pickX,ramp(t,818,893)),railY,plate)
    piece.rotation.z=rotate
   }else if(t<1069){
    const lift=ramp(t,937,957)-ramp(t,1040,1069)
    const reach=lerp(t<1007?pickupReach:releaseReach,.326,lift)
    piece.position.set(body.x+Math.sin(body.yaw)*reach,body.y-Math.cos(body.yaw)*reach,
     lerp(readyZ,carryZ,lift)+.008*body.gait*Math.sin(4*pi*body.step))
    piece.rotation.z=body.yaw
   }else{
    piece.position.set(dropX,railY,deliveryHeight)
    piece.rotation.z=half
   }
  }else applyAt(piece,t)
  const positions=actor.children[0]?.geometry?.attributes.position
  if(posedFrame===frame&&positions?.version===version)return
  const weight=ramp(t,888,907)-ramp(t,1093,1110)
  const center=piece.position
  const opening=.034*(1-ramp(t,922,937)+ramp(t,1069,1082))
  // The hand landmark lies 1.1 mm in front of this operator's finger pads.
  const span=.15-.001+opening
  const lower=ramp(t,902,930)-ramp(t,937,957)+ramp(t,1040,1069)-ramp(t,1073,1090)
  const yaw=body.yaw
  const reach=lerp(t<937?pickupReach:releaseReach,.245,1-ramp(t,907,923)+ramp(t,1077,1092))
  const x=t<937||t>1069?body.x+Math.sin(yaw)*reach:center.x
  const y=t<937||t>1069?body.y-Math.cos(yaw)*reach:center.y
  const z=t<937||t>1069?readyZ:center.z
  const up=.102*(1-ramp(t,914,931)+ramp(t,1075,1087))
  left.set(x+Math.cos(yaw)*span,y+Math.sin(yaw)*span,z+up)
  right.set(x-Math.cos(yaw)*span,y-Math.sin(yaw)*span,z+up)
  aim.set(-6.5,5.64,1.2)
  const check=ramp(t,105,143)-ramp(t,224,269)+ramp(t,424,464)-ramp(t,547,590)
  aim.lerp(panel,check)
  if(t>680&&t<1130)aim.lerp(piece.position,ramp(t,680,715)-ramp(t,1082,1130))
  shop.updateWorldMatrix(true,false)
  for(const p of [left,right,aim])p.applyMatrix4(shop.matrixWorld)
  posePerson(actor,period*body.step,-1,1/24,{left,right,weight,mode:'carry',look:aim,lookWeight:.85,lean:.72*lower,gait:body.gait})
  posedFrame=frame
  version=positions?.version
 }
 function release(){
  if(!active)return
  active=station.visible=false
  posedFrame=undefined
  for(const [o,v] of saved)o.visible=v
  saved.clear()
  if(piece.userData.keys?.length)applyAt(piece,frame)
 }
 function status(){
  const task=active?phase(frame):'Control manual'
  return {role:'cnc',name:actor.name,auto:active,frame,phase:task,task,piece:piece.name,
   carrying:active&&frame>=937&&frame<1069,delivered:active&&frame>=1069}
 }
 update(0)
 return {actor,update,release,status,frame:988,camera:{position:[-4.62,1.04,1.58],target:[-4.18,4.42,.84]}}
}
