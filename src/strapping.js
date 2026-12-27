import {BoxGeometry,MeshStandardMaterial,DoubleSide,Quaternion,Vector3} from 'three'

// Two parallel PET chutes. Shared coordinates with the slotted conveyor deck.
const X=5.56, deck=1.029, lanes=[-.164,.164], width=.014, gauge=.0014
const open={y:.366,top:1.715,bottom:.865}
const tight={y:.1801,top:deck+.3215,bottom:deck-gauge/2}
const period=150, cut=199, refill=232, ready=278, end=1200
const cycle=f=>138+((f-138)%period+period)%period
const clamp=t=>Math.max(0,Math.min(1,t))
const progress=(t,start,stop)=>clamp((t-start)/(stop-start))
const ease=(t,start,stop)=>{const u=progress(t,start,stop);return u*u*(3-2*u)}
const mix=(from,to,p)=>from+(to-from)*p
const pull=t=>ease(t,175,192)
const eps=.00001

export const strapView=['Flejado automático',[6.36,-2.35,2.5],[X,-.035,1.1],42]
export function strapStatus(frame){
 const t=cycle(frame)
 const phase=t<164?'Entrada':t<175?'Prensado':t<192?'Tensado':t<cut?'Soldadura y corte':
  t<211?'Liberación':t<refill?'Salida':t<ready?'Alimentación del arco':'Arco preparado'
 return {phase,tension:t<refill?pull(t):0,closed:t>=cut&&t<refill}
}

// Only write the changing portions of each cycle, preserving the two clip boundaries.
function samples(times){
 const frames=new Set([0,end])
 for(let c=-1;c<=7;c++)for(const t of times){
  const f=t+period*c
  if(f>0&&f<end)frames.add(f)
 }
 return [...frames].sort((a,b)=>a-b)
}

// Feed the tip at a constant linear speed from the bottom head, up the rear
// channel, over the case and down the front channel. Once threaded, the strip
// leaves the guide and contracts to match the four faces of the carton.
const span=open.top-open.bottom, total=4*open.y+2*span
const breaks=[0,open.y,open.y+span,3*open.y+span,3*open.y+2*span,total]
const feedTimes=breaks.map(d=>mix(refill,ready,d/total))
const pullTimes=[175,177,180,183,186,189,191,192]
function path(t){
 const q=t>=cut?0:pull(t)
 const y=mix(open.y,tight.y,q),a=mix(open.bottom,tight.bottom,q),b=mix(open.top,tight.top,q)
 return [[0,a],[y,a],[y,b],[-y,b],[-y,a],[0,a]]
}

// A removable cartridge sits in an opening cut through the door skin. The
// folded blades overhang the filter, leaving a downward-facing air passage.
const blade=new BoxGeometry()
export function serviceDoor({box,cyl,put},{y,z,w,h,vent,width,rows}){
 const compact=h<.2,face=y-.018,pitch=compact?.022:.033
 const height=rows*pitch,lo=vent-height/2,hi=vent+height/2
 const bolt=(x,z)=>cyl('polish',x,face-.008,z,.006,.007,'y',6)
 box('rubber',0,y-.003,z,w+.013,.006,h+.012)
 const skin=(x,z,w,h)=>box('brushed',x,face+.006,z,w,.012,h)
 skin(0,(lo+z-h/2)/2,w,lo-z+h/2)
 skin(0,(hi+z+h/2)/2,w,z+h/2-hi)
 box('tire',0,face+.01,vent,width,.004,height)
 for(const a of [-1,1]){
  skin(a*(w+width)/4,vent,(w-width)/2,height)
  box('zinc',a*(width/2+.011),face-.001,vent,.022,.009,height+.026)
  box('steel',0,face-.002,vent+a*(height/2+.006),width,.009,.012)
  for(const s of [-1,1])bolt(a*(width/2+.011),vent+s*(height/2-.003))
 }
 for(let i=0;i<rows;i++){
  const top=lo+pitch*(i+.91)
  put(blade,'brushed',0,face-pitch*.236,top-pitch*.24,width,.83*pitch,.0017,.62)
  box('steel',0,face-pitch*.563,top-pitch*.535,width,.0024,pitch*.114)
 }
 if(compact){
  for(const a of [-1,1])for(const s of [-1,1]){
   const x=a*(w/2-.025),u=z+s*(h/2-.023)
   cyl('zinc',x,face-.002,u,.011,.005,'y',10)
   bolt(x,u)
  }
  return
 }
 // External hinges, a recessed pull and quarter-turn compression latches.
 for(const s of [-1,1]){
  const u=z+s*(h/2-.083)
  box('zinc',-w/2,face-.003,u,.069,.009,.072)
  cyl('steel',-w/2,face-.011,u,.009,.081,'z',8)
  for(const a of [-1,1])bolt(-w/2+a*.022,u)
  const x=w/2-.053
  cyl('dark',x,face-.003,u,.021,.007,'y',10)
  cyl('polish',x,face-.009,u,.015,.006,'y',10)
  box('dark',x,face-.013,u,.003,.002,.017)
 }
 const pull=z+h*.273
 box('dark',0,face-.002,pull,.162,.005,.041)
 box('steel',0,face-.01,pull+.017,.17,.018,.008)
 box('polish',0,face-.018,pull+.013,.17,.003,.009)
}

export function buildStrapper({packing,cell,own,box,soft,cyl,put,pipe,ring,lettering,animate,collider,beacon,shadow,paint,cartons,hmi}){
 paint.strapPET??=new MeshStandardMaterial({name:'PET_verde',color:'#008b59',roughness:.27,metalness:.1,side:DoubleSide})
 const station=cell('Flejadora_doble',X,0,0,packing)
 own(station)
 // Service cabinet and levelling pads below the belt. The collision envelope
 // stops below the two slots, leaving the passage for products open.
 soft('dark',0,0,.448,.893,.79,.751,.023)
 soft('white',0,-.394,.46,.857,.038,.679,.014)
 box('zinc',0,0,.828,.909,.83,.021)
 box('teal',0,-.415,.755,.843,.006,.056)
 serviceDoor({box,cyl,put},{y:-.413,z:.215,w:.655,h:.138,vent:.215,width:.483,rows:3})
 for(const s of [-1,1]){
  box('brushed',s*.376,-.416,.508,.054,.007,.367)
  for(const z of [.348,.666]){
   cyl('zinc',s*.376,-.421,z,.014,.005,'y',10)
   cyl('polish',s*.376,-.426,z,.009,.006,'y',6)
  }
 }
 for(const x of [-.381,.381])for(const y of [-.335,.335]){
  cyl('rubber',x,y,.021,.047,.034)
  cyl('polish',x,y,.057,.018,.055,'z',8)
  ring('zinc',x,y,.04,.027,.005)
  shadow(x,y,0,.14,.14)
 }
 shadow(0,0,0,1.07,1.018)
 collider(station,'fixed',196,'box',[.446,.396,.418],[0,0,.418])

 // The reel shafts are horizontal. Quarter-turn fairleads behind the two
 // top rollers redirect the web to the under-table accumulator.
 const spinAxis=new Vector3(0,1,0),spinFrames=samples(Array.from({length:13},(_,i)=>mix(refill,ready,i/12)))
 for(const [index,x] of lanes.entries()){
  const sign=Math.sign(x)
  own(station)
  cyl('charcoal',x,-.436,.495,.155,.037,'y',32)
  cyl('strapPET',x,-.48,.495,.141,.064,'y',36)
  cyl('dark',x,-.514,.495,.089,.009,'y',24)
  cyl('polish',x,-.545,.495,.027,.058,'y')
  cyl('tire',x,-.576,.495,.022,.015,'y',8)
  const feedX=x+sign*.141
  box('strapPET',feedX,-.48,.601,gauge,width,.212)
  cyl('zinc',feedX,-.46,.707,.022,.091,'y')
  cyl('polish',feedX,-.51,.707,.011,.011,'y',8)
  box('strapPET',feedX,-.448,.73,width,.066,gauge)
  const reel=cell('Bobina_PET_'+(index+1),x,-.527,.495,station)
  own(reel)
  for(let n=0;n<6;n++){
   const a=n*Math.PI/3,dx=Math.sin(a),dz=Math.cos(a)
   pipe('steel',[dx*.028,0,dz*.028],[dx*.142,0,dz*.142],.009,8)
   cyl(n===0?'yellow':'zinc',dx*.131,-.008,dz*.131,.009,.009,'y',8)
  }
  cyl('zinc',0,0,0,.043,.018,'y')
  animate(reel,spinFrames.map(f=>[f,x,-.527,.495]))
  for(const key of reel.userData.keys){
   // The accumulator takes back the surplus during tensioning. The reel only
   // advances by the length consumed by each sealed loop plus the overlap.
   const t=cycle(key.frame),n=Math.round((key.frame-t)/period)+1+progress(t,refill,ready)
   const angle=-sign*n*(4*tight.y+2*(tight.top-tight.bottom)+.04)/.141
   key.q=new Quaternion().setFromAxisAngle(spinAxis,angle).toArray()
  }
  reel.quaternion.fromArray(reel.userData.keys[0].q)
 }

 // Narrow front stiles leave the tightening loops and carton visible.
 for(const [index,s] of [-1,1].entries()){
  const upright=cell('Guias_'+(s<0?'frontales':'posteriores'),0,s*.422,0,station)
  own(upright)
  collider(upright,'fixed',16,'box',[.198,.054,.475],[0,0,1.313])
  for(const x of lanes){
   soft('dark',x,0,1.323,.059,.089,.969,.011)
   box('steel',x,-s*.048,1.293,.036,.009,.852)
   box('charcoal',x,-s*.053,1.293,.018,.004,.852)
   box('teal',x,s*.045,1.302,.027,.004,.789)
   for(const z of [.896,1.729]){
    soft('zinc',x,0,z,.075,.106,.094,.009)
    for(const dz of [-.023,.023])cyl('polish',x,s*.055,z+dz,.008,.008,'y',6)
   }
  }
  // Entry/exit optical sensors face one another across the belt.
  for(const sX of [-1,1]){
   box('steel',sX*.278,0,.87,.222,.056,.06)
   box('dark',sX*.372,0,1.012,.025,.038,.26)
   soft(index?'dark':'orange',sX*.372,0,1.146,.053,.065,.074,.006)
   cyl('charcoal',sX*.372,-s*.04,1.148,.021,.015,'y',12)
   cyl('glass',sX*.372,-s*.05,1.148,.013,.006,'y',12)
   box('mint',sX*.372,-.034,1.164,.013,.004,.006)
  }
 }
 own(station)
 for(const x of lanes){
  box('dark',x,0,1.765,.057,.782,.086)
  box('steel',x,0,1.72,.037,.77,.005)
  box('charcoal',x,0,1.718,.018,.77,.003)
 }
 soft('white',0,0,1.863,.48,.941,.116,.016)
 box('teal',0,-.469,1.863,.422,.009,.081)
 lettering('PET   2X',0,-.475,1.865,.297,.046)
 beacon(-.143,.365,1.922)
 // Compact operator panel and emergency stop are offset from the line of sight.
 box('zinc',-.286,-.424,1.776,.237,.061,.041)
 hmi(-.354,-.507,1.735,.214,'strap')

 // Electric hold-down between the two loops. Skid pads touch the lid before
 // tension starts, and the head clears the load before the conveyor restarts.
 for(const y of [-.09,.09]){
  cyl('steel',0,y,1.993,.047,.148)
  cyl('dark',0,y,2.086,.053,.058)
  cyl('zinc',0,y,1.796,.04,.026)
 }
 const press=cell('Zapata_de_compresion',0,0,0,station)
 own(press)
 collider(press,'kinematic',11,'box',[.096,.144,.029],[0,0,.029])
 soft('yellow',0,0,.035,.192,.288,.047,.009)
 box('rubber',0,0,.006,.183,.279,.012)
 for(const y of [-.09,.09]){
  cyl('zinc',0,y,.07,.037,.028)
  cyl('polish',0,y,.26,.019,.36)
 }
 for(let i=-2;i<=2;i++)box('charcoal',.034*i,-.145,.035,.017,.003,.036)
 animate(press,samples([165,167,170,173,175,201,203,205,207,209]).map(f=>{
  const t=cycle(f)
  return [f,0,0,mix(1.59,deck+.319,ease(t,165,175)-ease(t,201,209))]
 }))

 const head=cell('Pinzas_de_soldadura_y_corte',0,0,0,station)
 own(head)
 for(const x of lanes){
  box('zinc',x,0,-.096,.026,.115,.178)
  box('dark',x,0,-.0048,.025,.076,.008)
 }
 animate(head,samples([...pullTimes,cut,201,203,205]).map(f=>{
  const t=cycle(f)
  return [f,0,0,mix(open.bottom,tight.bottom,pull(t)-ease(t,cut,205))]
 }))
 const times=samples([...pullTimes,cut-.001,cut,...feedTimes])
 for(let i=0;i<5;i++){
  const segment=cell('Tramo_del_arco_'+(i+1),0,0,0,station)
  own(segment)
  const vertical=i%2===1
  for(const x of lanes)box('strapPET',x,0,0,width,vertical?gauge:1,vertical?1:gauge)
  const scales=[],poses=[]
  for(const f of times){
   const t=cycle(f),points=path(t),[y,z]=points[i],[Y,Z]=points[i+1]
   const fill=t<cut?1:progress(t,feedTimes[i],feedTimes[i+1])
   const len=Math.max(eps,(Math.abs(y-Y)+Math.abs(z-Z))*fill)
   // Keep X at unit scale while a strip grows, so it advances along its
   // channel rather than emerging diagonally from the centre of the machine.
   scales.push(vertical?[1,1,len]:[1,len,1])
   poses.push([f,0,mix(y,Y,fill/2),mix(z,Z,fill/2)])
  }
  animate(segment,poses)
  segment.userData.keys.forEach((key,k)=>{key.s=scales[k]})
  segment.scale.fromArray(scales[0])
 }
 // At the cut transfer the same loop dimensions to the carton transform.
 // A short time interval keeps the switch sharp even with fractional scrubbing.
 cartons.forEach((carton,index)=>{
  const loop=cell('Flejes_PET',0,0,0,carton)
  own(loop)
  const {y,top,bottom}=tight
  for(const x of lanes){
   for(const side of [-y,y])box('strapPET',x,side,(bottom+top)/2-deck,width,gauge,top-bottom)
   for(const z of [bottom,top])box('strapPET',x,0,z-deck,width,2*y+gauge,gauge)
  }
  const frame=cut+(index-1)*period
  const keys=frame<=end?[0,frame-.001,frame,end]:[0,end]
  animate(loop,keys.map(f=>[f,0,0,0]))
  for(const key of loop.userData.keys)if(key.frame<frame)key.s=[eps,eps,eps]
  loop.scale.fromArray(loop.userData.keys[0].s)
 })
 own(packing)
 return station
}
