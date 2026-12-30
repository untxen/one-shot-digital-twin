import {lineHardware} from './bottle-details.js'
import {bottleConveyor} from '../logistics/bottle-conveyor.js'

// Three-neck, linear indexing line. Every station is a whole number of advances
// away from the previous one. There is no rotating disk through this conveyor.
const end=1200,fps=24,period=75,travel=29,hold=45,n=16,deck=1.02
const pitch=.328,stroke=3*pitch,origin=-12.3,ports=[-pitch,0,pitch]
const indexer=bottleConveyor({period,hold,travel,stroke,fps,n})
const coord=i=>origin+i*stroke
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
const small=.00001,scale=.66
const capTop=deck+.455*scale
export const fillView=['Llenado',[-2.25,-4.65,2.52],[-3.444,0,1.58],45]
export const fillDetail=['Agua · Dosificación',[-3.36,-1.02,1.294],[-3.444,0,1.228],34]
export const supplyView=['Sopladora PET',[-9.2,-4.38,2.94],[-12.02,0,1.47],46]
export const packView=['Encajonado · PET',[3.06,-2.36,2.29],[4.015,.035,1.43],49]
export const packDetail=['Pinza de botellas',[4.39,-1.47,2.48],[4.05,0,1.416],39]
const placed=1.034,lift=1.605,arrival=4.35
const range=(t,start,stop)=>smooth((t-start)/(stop-start))
const interval=(start,finish)=>Array.from({length:finish-start+1},(_,i)=>i+start)

// Each pair of indexing stops makes one case. The wrist axes and bottle
// centres are sampled from the same stroke until release in the open case.
function carriage(t,row){
 const travel=range(t,14,25)-range(t,46,64)
 const z=deck+.115*(1-range(t,0,4))+(lift-deck)*range(t,6,14)-
  (lift-placed)*(range(t,25,34)-range(t,37,45))-(lift-deck-.115)*range(t,64,74)
 return {x:coord(n)+(arrival-coord(n))*travel,y:(row?.082:-.082)*travel,z,
  pitch:pitch+(.17-pitch)*travel,closed:range(t,4,6)-range(t,34,36)}
}
export function packingPose(frame){
 const pick=Math.floor(frame/period)
 return carriage(frame%period,pick%2)
}

function timing(frame){
 const f=Math.max(0,Math.min(end,frame))
 const step=Math.min(n-1,Math.floor(f/period)),t=f-step*period
 const u=clamp((t-hold)/travel)
 // Metered flow with two-frame opening and closing ramps. The volume is
 // obtained by integrating the valve profile, not by rescaling the jet height.
 const w=clamp((t-3)/40)*40
 const jet=clamp(w/2)*clamp((40-w)/2)
 const dose=(w<2?w*w/4:w<=38?w-1:38-(40-w)**2/4)/38
 return {step,t,u,jet,dose}
}
export function lineStatus(frame){
 const {step,t,u,jet,dose}=timing(frame)
 const phase=t<3?'Posicionamiento':t<43?'Dosificación':t<45?'Cierre de válvulas':t<74?'Avance de cinta':'Transferencia'
 return {phase,fill:dose,jet,heads:3,cycle:step+1,bottles:(step+Number(t>=43))*3,speed:6*u*(1-u)*stroke*fps/travel}
}
// Each physical bottle keeps its own seating error and angular registration.
// The second cohort repeats the first at the loop seam, irrespective of how
// often playback seeks backwards or the drive changes speed or direction.
function makeSeats(){
 let state=1783
 const signed=()=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return state/2147483648-1
 }
 return Array.from({length:3*n},()=>({
  yaw:Math.PI*signed(),dx:.0036*signed(),dy:.018*signed(),turn:.18*signed()
 }))
}
const seats=makeSeats()
// Guides register the necks for rinse, dosing, capping and pickup. Keep
// both adjacent indices aligned through the narrow label rollers as well.
const free=station=>+(station>0&&station<n&&station!==5&&station!==9&&(station<11||station>14))
function rowPose(group,frame){
 const pickup=(n-group)*period
 if(frame>=pickup){
  const {x,y,z,pitch}=carriage(Math.min(34,Math.max(6,frame-pickup)),(n-group)%2)
  return {x,y,z,pitch,freedom:0,fill:1,jet:0}
 }
 const {step,t,jet,dose}=timing(frame),at=group+step
 const u=indexer.offset(t)/stroke,progress=Math.max(0,Math.min(n,at+u))
 const freedom=free(at)*(1-u)+free(at+1)*u
 return {x:coord(progress),y:0,z:deck,pitch,freedom,fill:at===9?dose:+(at>9),jet:at===9?jet:0}
}
function pocket(group,lane,row){
 const seat=seats[3*((group+n)%n)+lane]
 return {x:(lane-1)*row.pitch+seat.dx*row.freedom,y:seat.dy*row.freedom,yaw:seat.yaw+seat.turn*row.freedom}
}
export function bottlePose(group,lane,frame){
 const row=rowPose(group,frame),offset=pocket(group,lane,row)
 return {x:row.x+offset.x,y:row.y+offset.y,z:row.z,yaw:offset.yaw,fill:row.fill,jet:row.jet}
}

// One cohort already on the line and one entering the enclosed blower. Their
// positions are monotonic even for fractional sampling in external USD tools.
function batches({cell,bottling,bottles,animate}){
 const axis=cell('Envases_en_transito',0,0,0,bottling)
 const keys=(o,times,pose)=>{
  const frames=[...new Set([0,...times.filter(f=>f>0&&f<end),end])].sort((a,b)=>a-b)
  const data=frames.map(f=>[f,...pose(f)])
  animate(o,data.map(([f,x,z,,y=0,yaw=0])=>[f,x,y,z,yaw]))
  o.userData.keys.forEach((k,i)=>{k.s=data[i][3]})
  o.scale.fromArray(o.userData.keys[0].s)
 }
 for(let i=1-n;i<=n;i++){
  const tray=cell('Trio_'+String(n+i).padStart(2,'0'),0,0,0,axis)
  const enter=-i*period,pickup=(n-i)*period
  const leave=Math.floor(pickup/150)*150+136
  const samples=[enter-1,enter,pickup,...interval(pickup+6,pickup+34),leave-1,leave]
  const drift=[]
  for(let f=Math.max(0,enter);f<Math.min(end,pickup);f+=period){
   // Sample densely under peak acceleration so tray interpolation and
   // individual longitudinal offsets together stay below 6 mm.
   for(let t=0;t<travel;t++)if(t<6||t>travel-7||t%2===0)samples.push(f+hold+t)
   samples.push(f+hold+travel)
   // A parent tray stays on the solved encoder path. Only changes in
   // registration need child keys. The same tracks travel to external USD.
   const station=i+f/period
   if(free(station)!==free(station+1)){
    for(let t=hold;t<hold+travel;t+=3)drift.push(f+t)
    drift.push(f+hold+travel)
   }
  }
  keys(tray,samples,f=>{
   const size=f<enter||f>=leave?small:1
   const {x,y,z}=rowPose(i,f)
   return [x,z,[size,size,size],y]
  })
  const capTime=(11-i)*period,labelTime=(13-i)*period
  for(let j=0;j<3;j++){
   const bottle=cell('PET_'+(j+1),ports[j],0,0,tray)
   bottle.scale.setScalar(scale)
   const spacing=j!==1&&pickup<end?interval(pickup+14,pickup+25):[]
   keys(bottle,[...drift,...spacing],f=>{
    const {x,y,yaw}=pocket(i,j,rowPose(i,f))
    return [x,0,[scale,scale,scale],y,yaw]
   })
   bottles.fill(bottle,f=>bottlePose(i,j,f),{end,fps,nozzle:.485})
   if(capTime<end){
    const lid=bottles.seal(bottle)
    keys(lid,Array.from({length:25},(_,t)=>t+capTime),f=>{
     const t=f-capTime
     const size=small+(1-small)*smooth((t-3)/4)
     const top=.455+.118*(1-smooth((t-7)/17))
     // One clockwise revolution as the spindle engages the 18 mm mould pitch.
     const yaw=2*Math.PI*clamp((top-.455)/.018)
     return [0,top-.028*size,[size,size,size],0,yaw]
    })
   }
   if(labelTime<end){
    // Open sleeves have no horizontal discs inside the PET when collapsed.
    const label=bottles.label(bottle)
    keys(label,[3,4,8,12,16,20,24,28,32,36].map(t=>t+labelTime),f=>{
     const size=small+(1-small)*smooth((f-labelTime-4)/32)
     const radial=f-labelTime<4?small:1
     return [0,.135+size*.0515,[radial,radial,size]]
    })
   }
  }
 }
 return axis
}

// Wash-down gearmotor at the discharge. Its output drum makes two full
// revolutions per index. A witness mark turns behind a clear inspection cap.
function motorPET({cell,own,cyl,box,soft,pipe},rail){
 const R=stroke/(4*Math.PI)
 const body=cell('Accionamiento_PET',2.21-rail.position.x,0,deck-R,rail)
 own(body)
 cyl('brushed',0,.239,0,.074,.046,'y',32)
 soft('blue',0,.326,0,.181,.137,.168,.026)
 for(const a of [-1,1])for(const b of [-1,1])
  cyl('zinc',.067*a,.398,.057*b,.008,.015,'y',6)
 cyl('polish',0,.408,0,.064,.03,'y')
 cyl('charcoal',0,.487,0,.067,.135,'y',32)
 for(let i=0;i<18;i++){
  const u=i*Math.PI/9,x=.067*Math.cos(u),z=.067*Math.sin(u)
  pipe('brushed',[x,.427,z],[x,.548,z],.005,6)
 }
 cyl('blue',0,.568,0,.074,.043,'y',32)
 cyl('dark',0,.592,0,.053,.008,'y',28)
 soft('blue',-.058,.48,.046,.071,.085,.052,.009)
 cyl('rubber',-.098,.483,.048,.013,.024,'x',10)
 pipe('dark',[-.108,.483,.048],[-.122,.418,-.024],.008)
 pipe('dark',[-.122,.418,-.024],[-.122,.212,-.044],.008)
 cyl('steel',0,-.237,0,.069,.042,'y',32)
 cyl('dark',0,-.259,0,.059,.006,'y',32)
 cyl('cncGlass',0,-.273,0,.054,.003,'y',32)
 for(let i=0;i<6;i++)cyl('zinc',.063*Math.cos(i*Math.PI/3),-.263,.063*Math.sin(i*Math.PI/3),.005,.014,'y',6)
 const shaft=cell('Eje_motriz_PET',0,-.265,0,body)
 own(shaft)
 cyl('brushed',0,0,0,.051,.006,'y',32)
 cyl('dark',0,-.003,0,.014,.005,'y',6)
 box('yellow',0,-.004,.032,.011,.002,.033)
 const keys=[]
 for(let f=0;f<=end;f++){
  const t=f%period
  if(f>0&&f<end&&(t<hold||t>hold+travel))continue
  const angle=indexer.offset(t)/R
  keys.push({frame:f,p:shaft.position.toArray(),s:[1,1,1],q:[0,Math.sin(angle/2),0,Math.cos(angle/2)]})
 }
 shaft.userData.keys=keys
}

export function buildBottling(api){
 const {bottling,packing,cell,own,cyl,box,soft,pipe,ring,lettering,animate,collider,hmi,beacon,shadow}=api
 const hardware=lineHardware(api)
 function part(name,x=0,y=0,z=0,parent=bottling){
  const o=cell(name,x,y,z,parent);own(o);return o
 }
 const left=coord(0)-.46,right=coord(n)+.46
 const rail=part('Cinta_envases_indexada',(left+right)/2)
 const len=right-left
 shadow(0,0,0,len*1.12,.88)
 collider(rail,'fixed',187,'box',[len/2,.207,.077],[0,0,deck-.077])
 box('tire',0,0,deck-.043,len,.326,.086)
 for(const s of [-1,1]){
  box('steel',0,s*.188,deck-.085,len,.058,.17)
  box('dark',0,s*.219,deck-.113,len,.02,.032)
  box('polish',0,s*.091,deck+.047,len,.012,.014)
  for(let u=-len/2+.18;u<len/2;u+=.52){
   box('zinc',u,s*.182,deck+.027,.026,.032,.058)
   box('tire',u,s*.137,deck+.047,.028,.096,.018)
  }
 }
 for(const x of [-10.7,-9.6,-8.56,-6.29,-5.58,-4.64,1.97,2.59]){
  part('Apoyo_cinta',x)
  for(const s of [-1,1]){
   cyl('dark',0,s*.18,.446,.048,.8)
   cyl('rubber',0,s*.18,.032,.079,.063)
  }
  box('steel',0,0,.265,.074,.42,.072)
 }
 motorPET(api,rail)

 // PET preforms are supplied from the robot cell to a transparent hopper.
 // The mould enclosure screens only the creation of the incoming batches.
 const blower=part('Sopladora_PET',origin)
 shadow(0,0,0,3.54,2.52)
 collider(blower,'fixed',820,'box',[1.1,.659,.398],[0,0,.442])
 hardware.blower()
 soft('white',0,0,2.046,2.253,1.341,.332,.048)
 box('red',0,-.68,2.047,2.141,.036,.237)
 lettering('00 / BLOW',0,-.704,2.047,1.253,.134)
 hmi(-.86,-.76,1.39,.343);beacon(.95,-.55,2.21)
 cyl('zinc',0,0,2.242,.149,.061)
 cyl('cncGlass',0,0,2.44,.152,.34,'z',30,2.16)
 cyl('cncGlass',0,0,2.771,.329,.32,'z',30)
 ring('polish',0,0,2.61,.327,.015)
 cyl('steel',0,0,2.948,.347,.046,'z',28)
 cyl('polish',0,-.494,2.4,.09,.616,'y')
 cyl('zinc',0,-.792,2.4,.115,.056,'y')
 for(let j=0;j<3;j++){
  const count=7+j*3
  for(let k=0;k<count;k++){
   const theta=(k+j*.41)*2*Math.PI/count,r=.115+.053*j
   const x=r*Math.cos(theta),y=r*Math.sin(theta),z=2.488+j*.122
   cyl('clear',x,y,z,.027,.107,'z',8)
   cyl('blue',x,y,z+.055,.032,.015,'z',8)
  }
 }

 // Side panels leave a continuous open tunnel around the belt and its guides.
 // Drive shafts and manifolds are located above the tallest capped bottle.
 for(const [index,s,title,tone] of [[1,5,'RINSE','teal'],[2,9,'FILL','blue'],[3,11,'CAP','red'],[4,13,'LABEL','red']]){
  const hood=part('Estacion_'+title,coord(s),0,0,index<3?bottling:packing)
  shadow(0,0,0,2.77,2.17)
  collider(hood,'fixed',370,'box',[.848,.636,.392],[0,0,.448])
  hardware.station(tone)
  soft('white',0,0,2.401,1.786,1.369,.355,.042)
  box(tone,0,-.701,2.405,1.707,.038,.267)
  lettering('0'+index+' / '+title,0,-.724,2.405,1.014,.141)
  hmi(.712,-.715,1.397,.308)
  beacon(-.718,-.501,2.569)
  box('steel',0,.188,2.068,1.369,.431,.091)
  if(index<3){
   // Air rinse and water are separate circuits, both fed from the rear.
   cyl('steel',0,.121,2.751,.245,.313,'z',28)
   for(const z of [2.632,2.857])ring('polish',0,.121,z,.247,.015)
   cyl('zinc',0,.121,2.942,.165,.082,'z',20)
   cyl(tone,0,.121,3.027,.101,.091,'z',18)
   hardware.fluidHead(ports,tone)
   cyl('polish',0,.269,1.932,.069,1.131,'x',16)
   for(const a of ports){
    cyl('zinc',a,0,1.892,.057,.425,'z',16)
    cyl(tone,a,0,1.793,.073,.189,'z',16)
    const nozzle=deck+.485*scale
    cyl('polish',a,0,1.55,.029,.31,'z',16)
    cyl('dark',a,0,1.682,.053,.04,'z',16)
    cyl(tone,a,0,1.528,.045,.086,'z',16)
    cyl('zinc',a,0,nozzle+.035,.032,.064,'z',16)
    cyl('tire',a,0,nozzle+.0015,.019,.003,'z',16)
    pipe('polish',[a,0,1.934],[a,.266,1.934],.034)
    for(const z of [1.71,1.873])ring('steel',a,0,z,.074,.006)
    box('dark',a,.228,1.391,.109,.071,.165)
    box('mint',a,.189,1.416,.056,.009,.023)
   }
   if(index===1){
    // A catch tray below the air knives, not a second belt.
    box('zinc',0,.335,1.008,1.32,.219,.059)
    for(const x of ports)cyl('teal',x,.336,1.062,.076,.059,'z',12)
   }
  }else if(index===3){
   hardware.capper(ports)
   const spindle=part('Cabezales_taponado',0,0,0,hood)
   for(const a of ports){
    cyl('polish',a,0,capTop+.29,.043,.409,'z',16)
    cyl('tire',a,0,capTop+.024,.036,.048,'z',16)
    cyl('zinc',a,0,capTop+.072,.049,.048,'z',16)
   }
   const schedule=[]
   for(let j=0;j<n;j++){
    for(let t=0;t<45;t++)schedule.push([j*period+t,0,0,.118*scale*(1-smooth((t-7)/17)+smooth((t-27)/15))])
   }
   animate(spindle,[...schedule,[end,0,0,.118*scale]])
  }else{
   hardware.labeller(ports)
   for(const a of ports){
    cyl('steel',a,.214,1.543,.026,1.03)
    cyl('red',a,.214,1.143,.148,.068,'z',20)
    for(const z of [1.101,1.185])cyl('zinc',a,.214,z,.151,.014,'z',20)
   }
  }
 }
 part('Circuito_enjuague_y_agua')
 hardware.processHeader(coord(5),coord(9))
 part('Control_calidad',-4.966)
 hardware.inspection()
 for(const y of [-.333,.365])box('dark',0,y,1.604,.081,.077,1.38)
 box('dark',0,0,2.249,.199,.802,.089);box('cyan',0,0,2.193,.153,.456,.022)
 box('blue',0,0,2.411,.247,.318,.24);hmi(0,-.447,1.729,.326)

 // A rear-mounted cantilever leaves the carton inlet and discharge clear.
 gantry(api)
 const index=indexer.bind(rail,batches(api),origin,f=>timing(f).dose)
 return {...index,at(frame){
  const telemetry=lineStatus(frame),drive=index.status()
  if(Math.abs(frame-drive.frame)<1e-6){
   telemetry.speed=drive.speed
   if(drive.blocked)telemetry.phase='Interbloqueo de cinta'
  }
  return {...telemetry,drive}
 }}
}

function gantry({cell,own,packing,box,soft,cyl,pipe,lettering,animate,collider,shadow,beacon}){
 const frame=cell('Portico_encajonado',0,0,0,packing)
 const part=(name,parent=frame)=>{
  const o=cell(name,0,0,0,parent);own(o);return o
 }
 const keys=(o,times,pose)=>{
  const frames=[]
  for(let n=0;n<16;n++)for(const t of times)frames.push(n*period+t)
  frames.push(end)
  const data=frames.map(f=>[f,...pose(packingPose(f))])
  animate(o,data.map(([f,x,y,z])=>[f,x,y,z]))
  data.forEach((v,i)=>{if(v[4])o.userData.keys[i].s=[1,1,v[4]]})
  o.scale.fromArray(o.userData.keys[0].s)
 }
 const xy=[0,...interval(14,25),...interval(46,64)]
 const vertical=[...interval(0,4),...interval(6,14),...interval(25,34),...interval(37,45),...interval(64,74)]
 for(const [i,x] of [2.67,3.75].entries()){
  const post=part('Montante_'+(i+1))
  post.position.set(x,.68,0)
  shadow(0,0,0,.81,.76)
  collider(post,'fixed',95,'box',[.07,.08,1.36],[0,0,1.36])
  box('dark',0,0,.032,.336,.304,.062)
  box('steel',0,0,1.368,.143,.163,2.675)
  box('white',0,-.087,1.306,.118,.016,2.382)
  for(const s of [-1,1]){
   box('dark',s*.047,-.098,1.306,.006,.008,2.378)
   for(const a of [-1,1])cyl('zinc',s*.115,a*.099,.073,.018,.023,'z',6)
  }
  box('yellow',0,0,.281,.169,.185,.433)
  box('dark',0,0,2.603,.164,.199,.213)
  box('steel',0,-.08,2.674,.159,.217,.092)
  pipe('zinc',[0,-.034,2.216],[0,-.2,2.521],.032)
 }
 own(frame)
 box('white',3.755,.49,2.582,2.422,.183,.263)
 box('dark',3.755,.385,2.566,2.383,.033,.179)
 for(const z of [2.519,2.62])cyl('polish',3.755,.365,z,.019,2.379,'x',12)
 for(const x of [2.587,4.918])box('blue',x,.462,2.568,.098,.254,.296)
 cyl('zinc',2.535,.468,2.581,.098,.095,'x')
 cyl('blue',2.355,.468,2.581,.104,.271,'x')
 box('dark',2.212,.468,2.581,.024,.169,.169)
 beacon(2.71,.501,2.703)
 box('teal',3.332,.482,2.801,1.274,.095,.189)
 lettering('05 / CASE',3.332,.43,2.801,.963,.101)
 box('steel',3.155,0,.458,.128,.33,.788)
 box('tire',3.155,0,.037,.234,.457,.072)
 box('dark',3.886,0,1.063,.036,.332,.084)
 for(const a of [-1,1]){
  box('panel',3.838,a*.164,1.086,.081,.061,.291)
  box('cyan',3.838,a*.132,1.142,.022,.005,.033)
 }
 const carriageX=part('Carro_X')
 box('zinc',0,.318,2.572,.322,.082,.241)
 box('blue',0,.143,2.581,.307,.324,.104)
 for(const sign of [-1,1]){
  cyl('steel',sign*.087,.007,2.497,.023,.559,'y',12)
  box('dark',0,.011+sign*.229,2.497,.248,.041,.087)
 }
 keys(carriageX,xy,p=>[p.x,0,0])
 const carriageY=part('Carro_Y',carriageX)
 box('dark',0,0,2.458,.289,.173,.132)
 box('blue',0,0,2.354,.264,.152,.108)
 cyl('steel',0,0,2.285,.065,.064)
 for(const a of [-1,1])cyl('zinc',a*.096,0,2.298,.023,.048)
 box('mint',.083,-.078,2.356,.059,.006,.017)
 keys(carriageY,xy,p=>[0,p.y,0])
 const cylinder=part('Corredera_vertical',carriageY)
 cyl('polish',0,0,.5,.041,1,'z',14)
 for(const a of [-1,1])cyl('zinc',a*.096,0,.5,.016,1,'z',10)
 keys(cylinder,vertical,p=>[0,0,p.z+.635,2.28-p.z-.635])
 const beam=part('Carro_Z',carriageY)
 box('zinc',0,0,.605,.831,.109,.081)
 box('dark',0,0,.661,.244,.124,.038)
 for(const z of [.566,.616])cyl('polish',0,-.061,z,.009,.796,'x',10)
 for(const a of [-1,1])box('blue',.409*a,0,.59,.041,.124,.116)
 keys(beam,vertical,p=>[0,0,p.z])
 for(let i=0;i<3;i++){
  const tool=part('Cabezal_'+(i+1),beam)
  soft('teal',0,0,.552,.123,.14,.088,.011)
  cyl('zinc',0,0,.487,.043,.059)
  cyl('polish',0,0,.425,.026,.089)
  for(const a of [-1,1])cyl('steel',a*.04,0,.438,.008,.153,'z',10)
  box('dark',0,0,.365,.095,.151,.039)
  box('yellow',0,-.078,.367,.082,.007,.024)
  box('mint',0,-.073,.544,.044,.008,.012)
  for(const a of [-1,1])cyl('dark',a*.038,-.071,.562,.006,.008,'y',6)
  if(i!==1)keys(tool,xy,p=>[(i-1)*p.pitch,0,0])
  for(const side of [-1,1]){
   const claw=part(side<0?'Mordaza_A':'Mordaza_B',tool)
   box('steel',0,0,.334,.054,.023,.023)
   box('zinc',0,side*.002,.307,.042,.011,.051)
   box('rubber',0,-side*.007,.29,.037,.007,.016)
   keys(claw,[0,...interval(4,6),...interval(34,36)],p=>[0,side*(.0402+.022*(1-p.closed)),0])
  }
 }
}
