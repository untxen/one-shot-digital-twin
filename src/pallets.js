import {buildDriver} from './driver.js'

// The two cells share one schedule, with R02 delayed by 60 frames. There is
// one physical stacker per cell and no hand-off between inbound/outbound rigs.
const pi=Math.PI
export const stations=[
 {id:'R03',x:9.924,y:-1.768,start:0,gate:-3.64,dock:'D03'},
 {id:'R02',x:10.322,y:1.758,start:60,gate:3.96,dock:'D02'}
]
export const restartPick=1048
const openFrom=448,openTo=474,closeFrom=990,closeTo=1016
const clamp=u=>Math.max(0,Math.min(1,u))
export function ramp(t,a,b){
 const u=clamp((t-a)/(b-a))
 return u*u*(3-2*u)
}
export const gateOpen=t=>ramp(t,openFrom,openTo)-ramp(t,closeFrom,closeTo)

// Coordinates in metres relative to the centreline of each gate. The forward
// axle of the A01 is 574 mm ahead of its origin. At a standstill the steered
// drive wheel can swing the rear around the midpoint of the two load wheels.
const pivot=5.015,bay=2.90,axle=.574,reach=.25,offset=axle-reach
const spacing=.142,stockHeight=4*spacing,insert=.009,slack=.0199,lift=.102
const floor=(sign,u)=>sign<0?.005+.007*ramp(u,3.83,4.27):.005
function travel(t,from,to){
 const u=clamp((t-from)/(to-from)),r=.18
 return (u<r?u*u/(2*r):u>1-r?1-r-(1-u)*(1-u)/(2*r):u-r/2)/(1-r)
}
export function truckRoute(station,f,inbound=false){
 const {x,y,start}=station,t=f-start,sign=Math.sign(y)
 // Every turn begins after withdrawal. The tips are clear of the pockets
 // before the carriage changes level for the opposite side of the aisle.
 const stroke=(a,b,c,d)=>travel(t,a,b)-travel(t,c,d)
 const approach=stroke(openTo,516,526,574)+stroke(890,938,948,closeFrom)
 const along=pivot+(Math.abs(y)-offset-pivot)*approach
 const across=(bay+offset)*(stroke(606,648,658,700)-stroke(764,806,816,858))
 const turn=pi/2*(-travel(t,574,606)+2*travel(t,700,764)-travel(t,858,890))
 const yaw=-sign*turn,dx=Math.sin(turn),du=Math.cos(turn)
 const truckY=along+axle*du,ground=floor(sign,truckY)
 const truck=[x+across+axle*dx,sign*truckY,ground,(sign<0?pi:0)+yaw]
 const forkZ=insert+lift*(ramp(t,516,526)-ramp(t,648,658)+ramp(t,806,816)-ramp(t,938,948))
  +stockHeight*(ramp(t,678,730)-ramp(t,838,888))
 const carried=base=>[x+across+offset*dx,sign*(along+offset*du),Math.max(base,ground+forkZ-slack),yaw]
 const road=floor(sign,pivot),home=[x,y,.005,0]
 const full=t<516?home:t>=658?[x+bay,sign*pivot,road,sign*pi/2]:carried(t<526?.005:road)
 const empty=t<806?[x-bay,sign*pivot,road+stockHeight,-sign*pi/2]:t>=948?home:carried(t<816?road+stockHeight:.005)
 return {truck,forkZ,full,empty,pallet:inbound?empty:full}
}

// AP03 close-up, Z up, 38° vertical FOV. Interpolate the same two-frame keys
// as the chassis so the grippers remain steady even while scrubbing a turn.
export function g2Camera(frame){
 const lo=2*Math.floor(frame/2),u=(frame-lo)/2
 const a=truckRoute(stations[0],lo).truck,b=truckRoute(stations[0],lo+2).truck
 const [x,y,z,heading]=a.map((v,i)=>v+(b[i]-v)*u)
 const c=Math.cos(heading),s=Math.sin(heading)
 const world=(i,j,k)=>[x+c*i-s*j,y+s*i+c*j,z+k]
 return [world(1.13,-.166,1.51),world(.117,1.182,1.31)]
}

const stages=[
 [404,'Paletizando'],[openFrom,'Retirada del brazo'],[openTo,'Abriendo resguardo'],
 [516,'Entrada de carretilla'],[526,'Elevando carga'],[574,'Retirada del palé lleno'],
 [606,'Giro a expedición'],[648,'Entrega en muelle'],[658,'Descargando'],
 [700,'Retirada de horquillas'],[764,'Giro a la reserva'],[806,'Entrada en la pila'],
 [816,'Elevando palé superior'],[858,'Retirada del palé vacío'],[890,'Giro a la célula'],
 [938,'Reposición'],[948,'Depositando palé'],[closeFrom,'Salida de carretilla'],
 [closeTo,'Cerrando resguardo'],[Infinity,'Producción reanudada']
]
export function palletStatus(frame){
 const pallets=[],trucks=[]
 for(const station of stations){
  const {id,dock,start}=station,t=frame-start,boxes=9+[84,244,404].filter(f=>t>=f).length
  const tag='AP'+id.slice(1),phase=stages.find(([until])=>t<until)[1]
  const {forkZ}=truckRoute(station,frame)
  const loaded=t>=516&&t<658&&forkZ>slack
  const replenishing=t>=806&&t<948&&forkZ>slack+(t<816?stockHeight:0)
  const shipped=t>=648&&!loaded,placed=t>=938&&!replenishing,reserve=!placed&&!replenishing
  trucks.push({id:tag,station:id,phase,load:loaded?id+'-01':replenishing?id+'-02':null,
   reserve:reserve?5:4,gate:gateOpen(t),forkZ})
  pallets.push({id:id+'-01',station:shipped?dock:loaded?tag:id,
   state:shipped?'Expedición':loaded?'Traslado':t<404?'Cargando':'Completo',boxes})
  pallets.push({id:id+'-02',station:reserve?'Reserva '+id:replenishing?tag:id,
   state:reserve?'Superior de pila':replenishing?'Reposición':t<closeTo?'En puesto':'Cargando',boxes:t>=restartPick+84?1:0})
  for(let n=3;n<=6;n++)pallets.push({id:id+'-0'+n,station:'Reserva '+id,state:'Disponible',boxes:0})
 }
 return {phase:trucks.map(a=>a.station+' · '+a.phase).join('   /   '),trucks,pallets,
  full:pallets.filter(p=>p.boxes===12).length,empty:pallets.filter(p=>!p.boxes).length}
}

// A broadside pickup of the A07 needs straddle legs. Move both wheel beams
// and their attached hardware outboard, leaving the lifting tines centred.
// The wheels can now stay on the floor when picking from the fifth level.
function straddleBase(model){
 return model.result.filter((_,i)=>i!==6).map(part=>{
  const {vertices:v,triangles:i}=part,leg=new Set()
  for(let k=1;k<v.length;k+=3)if(v[k]<0)leg.add((k-1)/3)
  if(!leg.size)return part
  let prev
  do{
   prev=leg.size
   for(let j=0;j<i.length;j+=3){
    if(leg.has(i[j])||leg.has(i[j+1])||leg.has(i[j+2]))leg.add(i[j]).add(i[j+1]).add(i[j+2])
   }
  }while(prev!==leg.size)
  return {...part,vertices:v.map((n,j)=>j%3===0&&leg.has(j/3)?n+Math.sign(n)*50000:n)}
 })
}

function palletBodies(pallet,cell,collider){
 // The old single bounding box sealed both tine pockets. These shapes follow
 // the A07 top, floor boards and three rows of wood blocks in local space.
 collider(pallet,'kinematic',6,'box',[.399,.599,.020],[0,0,.1204])
 for(const s of [-1,0,1]){
  const board=cell('Patin_'+(s+2),s*.349,0,.010,pallet)
  collider(board,'kinematic',1,'box',[.05,.599,.0099])
  const row=cell('Tacos_'+(s+2),0,s*.56,.060,pallet)
  collider(row,'kinematic',1,'box',[.399,.039,.0399])
 }
}

export function buildPallets(api){
 const {logistics,store,cell,own,library,parts,source,loadedPallet,box,cyl,lettering,fence,shadow,collider,animate,frames}=api
 const model=library.fork,base=straddleBase(model)
 for(const station of stations){
  const {id,x,y,gate,dock}=station,sign=Math.sign(y)
  const warehouse=cell('Muelle_'+dock,0,0,0,logistics)
  own(warehouse)
  fence(x-2.68,gate,5.36,false,1.55,station)
  own(warehouse)
  for(const s of [-1,1]){
   const u=x+s*2.68
   const post=cell('Guia_'+(s<0?'A':'B'),u,gate,0,warehouse)
   own(post)
   box('dark',0,0,1.977,.13,.222,3.954)
   box('yellow',0,0,1.088,.151,.239,2.176)
   for(let j=0;j<4;j++)box('tire',0,0,.225+.238*j,.154,.242,.085)
   box('steel',-s*.074,0,2.014,.028,.052,3.877)
   shadow(0,0,0,.52,.57)
   cyl('blue',0,0,3.976,.144,.233,'x')
   // Keep the operator station on the fixed guide, clear of the shutter.
   if(s===sign){
    const keypad=cell('Botonera_'+id,0,sign*.15,1.357,post,sign>0?pi:0)
    own(keypad)
    api.fitted('buttonbox',0,0,0,.08343,.06111,.1691)
    cyl('rubber',0,0,-.011,.011,.022,'z',6)
    box('tire',0,.015,-.025,.013,.043,.012)
    box('ink',0,.029,.193,.112,.005,.033)
    lettering(id,0,.026,.193,.064,.017,'white')
    own(post)
   }
   collider(post,'fixed',75,'box',[.075,.12,1.975],[0,0,1.975])
  }
  own(warehouse)
  box('yellow',x,gate,3.97,5.42,.13,.127)
  box('panel',x,gate,3.984,.923,.148,.247)
  lettering(id+' / 07',x,gate-.079,3.985,.749,.135)
  const ground=floor(sign,pivot)
  own(cell('Marcas_'+dock,0,0,0,warehouse))
  for(const i of [-1,1]){
   const u=x+bay*i,v=sign*pivot,color=i>0?'yellow':'white'
   for(const a of [-1,1])for(const b of [-1,1]){
    box(color,u+.357*a,v+.665*b,ground-.0015,.28,.036,.001)
    box(color,u+.478*a,v+.545*b,ground-.0015,.038,.262,.001)
   }
   lettering(i>0?dock+'  OUT':'STOCK  '+id,u,v+sign*.995,ground-.0005,1.22,.195,'white','floor')
  }
  const buffer=cell('Reserva_'+id,x-bay,sign*pivot,ground,warehouse)
  for(let i=0;i<4;i++)source('pallet',id+'_0'+(6-i),0,0,i*spacing,pi/2-sign*pi/2,1,buffer)
  collider(buffer,'fixed',48)
  own(buffer);shadow(0,0,0,1.48,1.91)
  const full=loadedPallet('Carga_'+id,x,y,.005,3,store,true,-sign)
  const empty=source('pallet','Nuevo_'+id,0,0,0,0,1,warehouse)
  palletBodies(full.getObjectByName('SimReady_Pale'),cell,collider)
  palletBodies(empty,cell,collider)
  own(empty);shadow(0,0,0,1.53,2.11)
  const vehicle=cell('Carretilla_'+id,0,0,0,warehouse)
  const carriage=cell('Horquillas',0,0,0,vehicle)
  own(vehicle)
  vehicle.userData.provenance={url:model.meta.url,license:model.meta.license,author:'NVIDIA'}
  parts('truck_base',{result:base})
  shadow(0,.554,0,1.43,1.14)
  collider(vehicle,'kinematic',800,'box',[.412,.324,.979],[0,.622,.979])
  for(const a of [-1,1]){
   shadow(a*.705,-.13,0,.25,1.85)
   box('orange',a*.54,.389,.072,.426,.088,.117)
   box('tire',a*.724,.433,.076,.059,.011,.094)
   const leg=cell('Estabilizador_'+(a>0?'A':'B'),a*.705,-.139,.043,vehicle)
   collider(leg,'kinematic',32,'box',[.072,.555,.043])
  }
  for(const a of [-1,1]){
   const tag=cell('Identificador_'+(a>0?'A':'B'),a*.393,.656,.54,vehicle,a*pi/2)
   own(tag)
   box('label',0,0,0,.278,.011,.102)
   lettering('AP'+id.slice(1),0,-.006,0,.211,.061,'ink')
  }
  own(carriage)
  parts('truck_fork',{result:[model.result[6]]})
  for(const a of [-1,1]){
   const tine=cell(a>0?'Diente_A':'Diente_B',.206*a,-.318,.0506,carriage)
   collider(tine,'kinematic',24,'box',[.073,.617,.0298])
  }
  const truckKeys=[],liftKeys=[],fullKeys=[],emptyKeys=[]
  for(let f=0;f<=frames;f+=2){
   const pose=truckRoute(station,f)
   truckKeys.push([f,...pose.truck])
   liftKeys.push([f,0,0,pose.forkZ])
   fullKeys.push([f,...pose.full])
   const [px,py,pz,yaw]=pose.empty
   emptyKeys.push([f,px,py,pz,yaw+pi/2])
  }
  animate(vehicle,truckKeys);animate(carriage,liftKeys)
  animate(full,fullKeys);animate(empty,emptyKeys)
  buildDriver({...api,vehicle})
 }
}
