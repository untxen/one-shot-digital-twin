import {Quaternion,Vector3} from 'three'
import {buildStrapper,serviceDoor,strapStatus} from './strapping.js'
import {shippingLabel} from '../logistics/shipping.js'

const origin=4.35,z=1.029,end=1200,period=150
export const feedStart=7.02
const ease=(t,a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i)
const timeline=times=>[...new Set([0,...times.filter(t=>t>0&&t<end),end])].sort((a,b)=>a-b)
const cycles=range(-1,8)
const repeated=times=>timeline(cycles.flatMap(c=>times.map(t=>t+c*period)))
const clamp=(frame,c)=>frame-period*c
export function caseRoute(f,c){
 const t=clamp(f,c)
 return [origin+1.21*ease(t,138,164)+ease(t,211,236),.946*(1-ease(t,-6,18)),z+.0014*ease(t,202,210)]
}
const fold=(minor,t)=>minor?ease(t,121,128):ease(t,129,137)
function flapPose(minor,s,fraction){
 const axis=minor?new Vector3(0,1,0):new Vector3(1,0,0)
 return new Quaternion().setFromAxisAngle(axis,(minor?-s:s)*Math.PI*.5*fraction).toArray()
}
const hide=(object,visible)=>{
 for(const key of object.userData.keys)if(!visible(key.frame))key.s=[.00001,.00001,.00001]
 object.scale.fromArray(object.userData.keys[0].s)
}

// A05 01 is supplied with 29 rollers, a floor frame and tall end posts.
// In these machines the forming cabinet and the dual strap head support the
// roller frame themselves. Keep whole rollers and cut their side rails at the
// intervening gaps, rather than flattening every roller to fit a short module.
// Coordinates in the packed SimReady meshes are in units of 10 micrometres.
function clipX(poly,x,sign){
 const result=[]
 let prev=poly.at(-1)
 for(const p of poly){
  const inside=sign*(p[0]-x)>=0
  if(inside!==(sign*(prev[0]-x)>=0)){
   const t=(x-prev[0])/(p[0]-prev[0])
   result.push([x,prev[1]+(p[1]-prev[1])*t,prev[2]+(p[2]-prev[2])*t])
  }
  if(inside)result.push(p)
  prev=p
 }
 return result
}
function rollerFrame(source,count,crossing){
 const pitch=source.size[0]*1e5/29
 const a=(Math.floor((29-count)/2)-14.5)*pitch,b=a+count*pitch
 const result=[]
 for(const [partIndex,{color,vertices:v,triangles:i}] of source.result.entries()){
  if(color==='tire')continue
  if(color==='steel'){
   const center=source.rollers.centers[partIndex]*1e5
   if(center>=a&&center<b)result.push({color,triangles:i,vertices:v.map((n,j)=>j%3===0?n-(a+b)/2:n)})
   continue
  }
  const vertices=[],triangles=[],indices=new Map()
  function index([x,y,z,id]){
   if(indices.has(id))return indices.get(id)
   // The receiving rail at the T-junction has a lowered lip for lateral entry.
   if(crossing&&y>0&&z>74700)z=74700+(z-74700)*.36
   const k=vertices.length/3
   vertices.push(x-(a+b)/2,y,z)
   if(id!==undefined)indices.set(id,k)
   return k
  }
  for(let j=0;j<i.length;j+=3){
   const poly=[]
   for(let h=j;h<j+3;h++){
    const id=i[h],x=v[id*3],y=v[id*3+1],z=v[id*3+2]
    // Drop the pedestal and its brackets, leaving the blue channels,
    // fasteners, orange cross ties and existing markings on those channels.
    if(z<59815||Math.abs(y)>(color==='blue'?50300:51300))break
    poly.push([x,y,z,id])
   }
   if(poly.length!==3||color==='zinc'&&poly.every(p=>p[2]<=65827))continue
   const clipped=clipX(clipX(poly,a,1),b,-1)
   for(let j=2;j<clipped.length;j++)triangles.push(index(clipped[0]),index(clipped[j-1]),index(clipped[j]))
  }
  if(triangles.length)result.push({color,vertices,triangles})
 }
 return {meta:source.meta,size:[count*pitch*1e-5,...source.size.slice(1)],result}
}

function installRollers({cell,own,library,fitted,collider,box,cyl,shadow},belt){
 const deck=1.0288
 function section(name,a,b,count,sideways=false,crossing=false){
  const span=b-a,mid=(a+b)/2,depth=sideways?.562:.555
  const conveyor=cell('SimReady_A05_'+name,sideways?origin:mid,sideways?mid:0,deck,belt,sideways?-Math.PI/2:0)
  own(conveyor)
  const source=library.conveyorFine,{z,radius,yMin,yMax}=source.rollers
  const crown=z+radius
  const frame=rollerFrame(source,count,crossing),[length,width,height]=frame.size
  const scale=span/length,key='conveyor_A05_'+name
  // Use fitted's usual material batching and source attribution. The original
  // library.conveyor is also used by other stations, so leave it untouched.
  library[key]=frame
  try{fitted(key,0,0,-crown*scale,span,width*depth/(yMax-yMin),height*scale)}
  finally{delete library[key]}
  const h=(crown-.59815)*scale
  collider(conveyor,'fixed',42,'box',[span/2,depth/2,h/2],[0,0,-h/2])
  return deck-h
 }
 const inlet=section('Entrada_lateral',.324,1.222,19,true)
 const first=section('Encajonado',4.007,5.38,29,false,true)
 const centre=section('Flejado',5.412,5.708,6)
 const last=section('Salida',5.74,6.898,25)
 own(belt)
 // Support the four independent frames without bridging either 32 mm channel.
 for(const s of [-1,1]){
  for(const y of [.425,1.15])box('zinc',origin+s*.299,y,(inlet+.9045)/2,.028,.088,inlet-.9045)
  for(const x of [4.1,4.59])box('zinc',x,s*.296,(first+.9045)/2,.088,.028,first-.9045)
  for(const [x,top] of [[5.24,first],[5.56,centre],[5.856,last]])
   box('zinc',x,s*.296,(top+.8385)/2,.114,.028,top-.8385)
 }
 for(const [x,top] of [[4.862,first],[6.055,last],[6.75,last]]){
  for(const s of [-1,1]){
   box('zinc',x,s*.293,(top+.074)/2,.063,.042,top-.074)
   cyl('rubber',x,s*.293,.037,.046,.074)
   shadow(x,s*.293,0,.148,.148)
  }
  box('steel',x,0,.285,.063,.548,.069)
 }
}
export function buildPackaging(api){
 const {packing,cell,own,box,soft,cyl,pipe,lettering,animate,collider,shadow,beacon}=api
 const line=cell('Empaquetadora_PACK',0,0,0,packing)
 const setup=(name,...p)=>{const o=cell(name,...p,line);own(o);return o}
 // A cross-transfer bed under the discharge of the blank forming chamber.
 const former=setup('Formadora_de_cajas',origin,0,0)
 shadow(0,.64,0,1.17,2.52)
 soft('white',0,.52,.497,.718,1.69,.815,.024)
 box('teal',0,-.33,.719,.65,.023,.131)
 lettering('05 / PACK',0,-.344,.715,.539,.075)
 for(const s of [-1,1]){
  box('dark',s*.352,1.116,1.305,.053,.972,.804)
  box('white',s*.384,1.114,1.253,.011,.975,.695)
  box('zinc',s*.392,1.113,1.259,.005,.822,.554)
  box('brushed',s*.398,1.113,1.259,.007,.805,.536)
  for(const a of [-1,1])for(const b of [-1,1])
   cyl('polish',s*.405,1.113+a*.367,1.259+b*.231,.009,.008,'x',6)
  for(const y of [-.235,1.217]){
   cyl('rubber',s*.278,y,.006,.055,.012,'z',12)
   cyl('dark',s*.278,y,.034,.054,.044)
   cyl('steel',s*.278,y,.082,.022,.066)
   cyl('zinc',s*.278,y,.081,.037,.017,'z',6)
  }
  cyl('polish',s*.305,-.345,.719,.007,.008,'y',6)
  box('brushed',s*.35,.623,1.299,.047,.014,.562)
  for(const z of [1.052,1.551])cyl('polish',s*.35,.613,z,.009,.007,'y',6)
 }
 soft('white',0,1.121,1.687,.78,1.008,.215,.022)
 box('teal',0,.612,1.697,.677,.018,.118)
 lettering('CF   /   06',0,.599,1.703,.416,.071)
 box('glass',0,1.597,1.45,.63,.043,.272)
 box('panel',0,1.59,1.093,.622,.045,.147)
 box('dark',0,1.235,1.11,.622,.016,.147)
 serviceDoor(api,{y:-.325,z:.387,w:.605,h:.47,vent:.322,width:.326,rows:5})
 beacon(.244,1.01,1.799)
 // Interlocked roll-up door opens only for transfer, screening the internal
 // conversion of the flat blank to a formed carton from the operator.
 const door=cell('Persiana_de_formado',0,.648,1.577,former)
 own(door)
 box('panel',0,0,-.272,.615,.024,.544)
 for(let i=0;i<11;i++)box('zinc',0,-.014,-.02-i*.048,.614,.005,.009)
 box('yellow',0,-.015,-.531,.614,.008,.014)
 animate(door,repeated([...range(-11,-2),...range(9,17)]).map(f=>[f,0,.648,1.577]))
 for(const k of door.userData.keys){
  const t=(k.frame+15)%period-15
  k.s[2]=1-.994*(ease(t,-11,-2)-ease(t,9,17))
 }
 door.scale.fromArray(door.userData.keys[0].s)
 // The outfeed and cross-transfer share one plane. Leave the two band
 // channels open all the way through the bed and its support flanges.
 const belt=setup('Transferencia_y_cinta',0,0,0)
 installRollers(api,belt)
 for(const s of [-1,1]){
  box('dark',4.938,s*.331,1.034,.043,.026,.23)
  box('dark',4.938,s*.302,1.13,.043,.031,.034)
  box('orange',4.938,s*.265,1.13,.052,.044,.058)
  cyl('glass',4.938,s*.235,1.13,.018,.023,'y')
  for(const [x,w] of [[4.905,.464],[6.26,.784]]){
   box('steel',x,s*.225,1.085,w,.026,.043)
   for(const u of [-1,1]){
    box('zinc',x+u*w*.30,s*.331,1.038,.029,.026,.119)
    box('zinc',x+u*w*.30,s*.278,1.085,.029,.08,.025)
   }
  }
 }
 const cartons=cycles.map(c=>{
  const carton=setup('Caja_en_proceso_'+(c+1),0,0,0)
  box('kraft',0,0,.0025,.548,.357,.005)
  for(const s of [-1,1]){
   box('paper',s*.272,0,.158,.004,.349,.306)
   box('paper',0,s*.1765,.161,.548,.004,.312)
   box('flute',s*.2704,0,.311,.001,.346,.001)
   for(let i=-1;i<=1;i++)box('kraft',s*.2743,i*.047,.119,.0006,.026,.075)
  }
  box('scarlet',-.08,-.179,.183,.209,.00081,.078)
  lettering('NOVA',-.08,-.1796,.185,.177,.042,'label')
  box('scarlet',0,-.179,.055,.519,.00079,.019)
  shippingLabel(api,carton,{x:0,y:0,z:0,w:.548,d:.357,h:.319,serial:c+1,brand:true,process:true})
  collider(carton,'kinematic',10,'box',[.274,.1785,.1595],[0,0,.1595])
  const poses=timeline([-15.001,-15,...range(-6,18),...range(138,164),...range(202,236),236.001].map(t=>t+period*c))
  animate(carton,poses.map(f=>[f,...caseRoute(f,c)]))
  hide(carton,f=>clamp(f,c)>=-15&&clamp(f,c)<=236)
  for(const minor of [true,false])for(const s of [-1,1]){
   const [x,y,h]=minor?[s*.272,0,.311]:[0,s*.1765,.317]
   const flap=cell('Solapa_'+(minor?'corta':'larga')+(s>0?'_A':'_B'),x,y,h,carton)
   own(flap)
   const width=minor?.004:.535,depth=minor?.343:.004,len=minor?.167:.1761
   box('paper',0,0,len*.5,width,depth,len)
   box('kraft',0,0,len-.0014,width+.0004,depth+.0004,.0028)
   const keys=timeline(range(121,137).map(t=>period*c+t))
   animate(flap,keys.map(f=>[f,x,y,h]))
   for(const k of flap.userData.keys)k.q=flapPose(minor,s,fold(minor,clamp(k.frame,c)))
   flap.quaternion.fromArray(flap.userData.keys[0].q)
  }
  return carton
 })
 // Two pairs of rotary shoes, with the rear head lifted clear of the incoming
 // open carton. The shoes return independently, while the flaps stay folded.
 const bed=setup('Cerradora_de_solapas',origin,0,0)
 for(const minor of [true,false])for(const s of [-1,1]){
  own(bed)
  const x=minor?.272*s:.411,y=minor?-.368:.1765*s
  const raised=!minor&&s>0?.23:.058
  const h=z+(minor?.311:.317)
  box('dark',minor?x:.395,minor?y:s*.34,.982,.068,minor?.07:.044,.224)
  box('zinc',minor?x:.395,minor?y:s*.34,1.248+raised*.5,.037,.049,.356+raised)
  if(!minor)box('zinc',.395,s*.258,1.38+raised,.04,.191,.038)
  const head=cell((minor?'Plegador_corto':'Plegador_largo')+(s>0?'_A':'_B'),x,y,h,bed)
  own(head)
  const move=repeated([...range(17,24),...range(109,147)])
  const from=minor?121:129,to=minor?128:137
  animate(head,move.map(f=>{
   const t=f%period
   const up=1-ease(t,from-9,from-2)+ease(t,to+1,to+5)
   return [f,x+(minor?s*.032*up:0),y+(!minor?s*.055*up:0),h+up*raised]
  }))
  soft('teal',0,0,0,.064,.068,.07,.007)
  cyl('steel',0,0,0,.022,.091,minor?'y':'x',12)
  const rotor=cell('Leva',0,0,0,head)
  own(rotor)
  const axis=minor?'y':'x'
  const v=minor?[s*.017,.368,.12]:[-.411,s*.017,.12]
  const u=minor?[s*.017,.368,-.016]:[-.411,s*.067,.076]
  const a=minor?[s*.017,0,-.016]:[0,s*.067,.076]
  pipe('zinc',[0,0,0],a,.009)
  pipe('polish',a,u,.008)
  pipe('zinc',u,v,.009)
  cyl('tire',...v,.014,.078,axis,16)
  cyl('polish',...v,.005,.089,axis,10)
  animate(rotor,move.map(f=>[f,0,0,0]))
  for(const key of rotor.userData.keys){
   const t=key.frame%period
   key.q=flapPose(minor,s,fold(minor,t)-ease(t,to+.1,to+5))
  }
 }
 buildStrapper({...api,cartons,route:caseRoute})
 const buffer=setup('Acumulador_vertical',6.73,0,0)
 shadow(0,0,0,1.84,1.31)
 for(const s of [-1,1]){
  soft('white',0,s*.42,1.143,1.21,.039,2.106,.013)
  for(const x of [-.568,.568]){
   box('zinc',x,s*.39,1.154,.071,.056,2.185)
   cyl('rubber',x,s*.39,.01,.056,.02,'z',12)
   cyl('brushed',x,s*.39,.031,.053,.022,'z',12,.48)
   cyl('polish',x,s*.39,.051,.014,.022,'z',8)
   cyl('zinc',x,s*.39,.055,.025,.014,'z',6)
   box('brushed',x,s*.447,1.144,.046,.017,2.065)
   box('zinc',x,s*.457,1.144,.011,.004,1.899)
   for(const z of [.147,2.14])cyl('polish',x,s*.458,z,.01,.008,'y',6)
  }
  box('white',s*.594,0,1.817,.036,.824,.816)
  box('zinc',s*.615,0,1.828,.006,.651,.663)
  box('brushed',s*.621,0,1.828,.007,.633,.645)
  for(const a of [-1,1])for(const b of [-1,1])
   cyl('polish',s*.628,a*.285,1.828+b*.29,.009,.008,'x',6)
 }
 soft('panel',0,0,2.239,1.249,.901,.092,.017)
 box('zinc',0,.444,1.116,.98,.009,1.887)
 box('brushed',0,.453,1.116,.958,.009,1.863)
 box('teal',0,-.442,1.91,1.107,.018,.174)
 lettering('06 / BUFFER',0,-.456,1.91,.79,.097)
 box('dark',0,-.446,1.637,.812,.026,.153)
 for(let i=0;i<6;i++)box('tire',(i-2.5)*.123,-.46,1.636,.103,.004,.072)
 for(const s of [-1,1]){
  cyl('polish',s*.384,-.462,1.637,.007,.007,'y',6)
  cyl('polish',s*.514,-.454,1.91,.009,.007,'y',6)
  for(const z of [.222,2.007])cyl('polish',s*.443,.461,z,.009,.008,'y',6)
 }
 serviceDoor(api,{y:-.4395,z:.831,w:.954,h:1.291,vent:.447,width:.596,rows:7})
 // Track individual conveyor entries and exits. Products inside this opaque
 // vertical accumulator are counted, not individually animated.
 const outgoing=[]
 function register(f){outgoing.push((f+end)%end)}
 const stock=f=>4+cycles.filter(c=>f>=c*period+236).length-outgoing.filter(t=>f>=t).length
 function indicators(){
  const changes=timeline([...cycles.map(c=>c*period+236),...outgoing].flatMap(f=>[f-.01,f]))
  for(let i=0;i<6;i++){
   const led=cell('Reserva_'+(i+1),0,0,0,buffer)
   own(led)
   box('mint',0,0,0,.094,.011,.061)
   animate(led,changes.map(f=>[f,(i-2.5)*.123,-.463,1.636]))
   hide(led,f=>stock(f)>i)
  }
 }
 const at=f=>{
  const c=Math.min(7,Math.floor(f/period)),t=clamp(f,c),strap=strapStatus(f)
  return {phase:t<18?'Entrada de caja':t<34?'Bajada · fila 1':t<75?'Espera de fila 2':t<109?'Carga · fila 2':t<121?'Retirada de pinza':t<129?'Solapas cortas':t<137?'Solapas largas':'Hacia flejadora',
   lot:c+1,bottles:t<34?0:t<109?3:6,flaps:(fold(true,t)+fold(false,t))/2,stock:stock(f),strap}
 }
 own(packing)
 return {at,register,indicators}
}
