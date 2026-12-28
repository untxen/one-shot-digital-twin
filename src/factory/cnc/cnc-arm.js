import {group} from '../../robots/robot.js'
import {makeRobot} from '../../robots/kinematics.js'

// All coordinates in metres, Z up. The TCP is the centre of the top face.
const base=[-7.19,4.79,.815],tip=.19,halfHeight=.028
const chuck=[-6.50,5.64,1.128],clear=[-6.50,5.64,1.305]
const ready=[-6.66,4.52,1.31],approach=[-6.50,4.97,1.305]
const x0=-6.472,pitch=.37,outY=4.49,inY=4.035,onRollers=.94+halfHeight
const outPort=[x0,outY,onRollers+halfHeight],inPort=[x0,inY,onRollers+halfHeight]
const outHigh=[x0,outY,1.25],inHigh=[x0,inY,1.25]
const route=[
 [0,ready],[590,ready],[611,approach],[642,clear],[660,chuck],[678,chuck],
 [695,clear],[728,approach],[756,outHigh],[779,outPort],[795,outPort],
 [814,outHigh],[843,inHigh],[861,inPort],[877,inPort],[895,inHigh],
 [943,approach],[975,clear],[994,chuck],[1018,chuck],
 [1034,clear],[1062,approach],[1080,ready],[1200,ready]
]
function ease(t,a,b){
 const s=Math.max(0,Math.min(1,(t-a)/(b-a)))
 return s*s*(3-2*s)
}
function target(frame){
 let i=1
 while(route[i][0]<frame)i++
 const [a,start]=route[i-1],[b,end]=route[i],s=ease(frame,a,b)
 return start.map((v,k)=>v+s*(end[k]-v))
}

// Exact elbow-up branch for the Syncro10's parallel jaws, using the
// offsets from its USD joint frames. J4 stays neutral. J5 and J6 cancel
// shoulder/elbow pitch and base yaw, keeping the stock parallel to the vise.
function solve([x,y,z]){
 const dx=x-base[0],dy=y-base[1],offset=.161518
 const r=Math.sqrt(dx*dx+dy*dy-offset*offset)
 const h=z-base[2]+tip+.0998-.2815
 const d=Math.hypot(r,h),a=.612000721,b=.1498+.5352
 const yaw=Math.atan2(dy,dx)-Math.atan2(r,-offset)
 const shoulder=Math.PI/2-Math.atan2(h,r)-Math.acos((d*d+a*a-b*b)/(2*a*d))
 const elbow=Math.PI/2-Math.acos((d*d-a*a-b*b)/(2*a*b))
 return [yaw,shoulder,elbow,0,shoulder-elbow,-yaw].map(v=>v*180/Math.PI)
}

function fixtures({cell,own,shop,box,cyl,soft,shadow,collider,lettering,library,fitted}){
 const stand=cell('Bancada_Syncro10',base[0],base[1],0,shop)
 own(stand)
 shadow(0,0,.005,.77,.71)
 soft('dark',0,0,.033,.52,.52,.061,.012)
 box('blue',0,0,.412,.306,.306,.71)
 for(const i of [-1,1])for(const j of [-1,1]){
  cyl('steel',i*.214,j*.214,.07,.017,.024,'z',6)
  box('zinc',i*.147,j*.147,.42,.028,.028,.685)
  cyl('steel',i*.127,j*.127,.814,.01,.014,'z',6)
 }
 box('white',0,-.157,.55,.225,.01,.083)
 lettering('CNC 01',0,-.164,.55,.186,.047,'dark')
 box('dark',0,-.161,.28,.124,.019,.106)
 box('yellow',0,-.172,.28,.118,.004,.099)
 for(const a of [-1,1])for(const b of [-1,1])cyl('zinc',.05*a,-.176,.28+.041*b,.003,.004,'y',8)
 const stop=cell('Parada_Syncro10',0,-.186,.274,stand)
 own(stop)
 fitted('emergency',0,0,-.028175,.05683,.03232,.05635)
 own(stand)
 lettering('E-STOP',0,-.1745,.317,.055,.009,'ink')
 soft('steel',0,0,.785,.365,.365,.054,.009)
 collider(stand,'fixed',102,'box',[.18,.18,.406],[0,0,.406])
 // The A05 01 rollers crest at 768.98 mm. Scale X and Z equally to keep
 // them round, then raise both tracks to the robot's programmed datum.
 const length=4*pitch,mid=(inY+outY)/2
 const [sourceLength,,sourceHeight]=library.conveyorFine.size
 const {z:centreHeight,radius}=library.conveyorFine.rollers
 const scale=length/sourceLength,deck=onRollers-halfHeight-(centreHeight+radius)*scale
 const feed=cell('Alimentador_doble_CNC',x0+pitch*1.5,mid,0,shop)
 own(feed)
 shadow(0,0,.005,1.82,1.12)
 soft('panel',0,0,deck-.035,length+.025,.896,.07,.009)
 for(const s of [-1,1])for(const v of [-1,1]){
  cyl('rubber',s*.647,v*.358,.025,.054,.044)
  cyl('steel',s*.647,v*.358,.063,.017,.05)
  box('zinc',s*.647,v*.358,(deck+.01)/2,.057,.057,deck-.15)
 }
 // The modular source has legs at its discharge end. A shared crossbar
 // supports the free end without obstructing the low return conveyor.
 const rail=deck+.59823*scale
 box('blue',-.628,0,rail-.015,.065,.882,.03)
 for(const y of [-.425,0,.425])box('blue',-.628,y,(deck+rail-.03)/2,.058,.032,rail-deck-.03)
 for(const side of [-1,1]){
  const y=side*(outY-inY)/2
  own(cell(side<0?'Transportador_CNC_entrada':'Transportador_CNC_salida',0,y,deck,feed))
  fitted('conveyorFine',0,0,0,length,.424,sourceHeight*scale)
  own(feed)
  box('tire',-.735,y,.965,.012,.357,.044)
  box('yellow',-.735,y,.989,.012,.357,.009)
  // The covers conceal stock replenishment between consecutive loops.
  // The staffed station replaces just the outfeed cap with a rotary pickup.
  if(side===1)own(cell('Cubierta_salida_CNC',0,0,0,feed))
  const hood=1.5*pitch
  for(const s of [-1,1]){
   box('panel',hood,y+.141*s,1.013,.37,.025,.134)
   box('zinc',hood-.092,y+.166*s,.97,.18,.039,.017)
  }
  soft('white',hood,y,1.106,.379,.32,.053,.01)
  box('panel',hood+.181,y,1.013,.019,.294,.134)
  box(side===1?'mint':'cyan',hood-.192,y,1.106,.008,.184,.014)
  box(side===1?'teal':'blue',hood,y,1.134,.221,.042,.006)
  for(const s of [-1,1])box(side===1?'teal':'blue',hood+.079*side,y+s*.032,1.134,.1,.036,.006,-side*s*.78)
 }
 own(feed)
 collider(feed,'fixed',157,'box',[length/2,.448,.47],[0,0,.47])
}

function gripper({own,cell,cyl,soft,box,animate},wrist){
 own(wrist)
 group('TCP',wrist,[0,0,tip])
 cyl('dark',0,0,.0292,.043,.022)
 cyl('polish',0,0,.0477,.036,.015)
 soft('blue',0,0,.0852,.112,.233,.06,.008)
 box('dark',0,0,.12,.083,.237,.013)
 for(const side of [-1,1]){
  box('steel',side*.045,0,.11,.015,.235,.011)
  cyl('steel',side*.056,-.066,.084,.013,.011,'x',8)
  box('mint',side*.056,.054,.081,.003,.035,.01)
  const jaw=cell(side>0?'Garra_A':'Garra_B',0,0,0,wrist)
  own(jaw)
  soft('zinc',0,0,.131,.086,.029,.022,.003)
  box('steel',0,side*.002,.177,.084,.008,.073)
  box('rubber',0,-side*.004,.202,.084,.004,.023)
  for(const x of [-.025,.025])cyl('dark',x,side*.008,.158,.005,.007,'y',8)
  animate(jaw,[[0,.106],[660,.106],[675,.086],[779,.086],[792,.106],
   [861,.106],[874,.086],[1005,.086],[1018,.106],[1200,.106]].map(([f,d])=>[f,0,side*d,0]))
 }
}

// Parts change ownership only while both gripper and workpiece are stationary.
// No duplicate is left inside the machine or on the roller pickup point.
function materialFlow({shop,cell,own,drawBillet,box},tcp){
 for(const finished of [true,false]){
  const y=finished?outY:inY
  const slot=i=>[x0+i*pitch,y,onRollers]
  for(let i=0;i<=(finished?2:3);i++){
   const name=finished?'Pieza_fresada_':'Bloque_Al_'
   const object=cell(name+(i+1),0,0,0,shop)
   own(object)
   drawBillet({box},finished)
   const keys=object.userData.keys=[]
   function put(frame,p,visible=true){
    const scale=visible?1:.0001
    keys.push({frame,p,q:[0,0,0,1],s:[scale,scale,scale]})
   }
   function carry(a,b){
    for(let f=a;f<=b;f++){
     const {x,y,z}=tcp.get(f)
     put(f,[x,y,z-halfHeight])
    }
   }
   if(!i&&finished){
    const seat=[chuck[0],chuck[1],chuck[2]-halfHeight]
    put(0,seat,false)
    put(674.999,seat,false)
    carry(675,779)
   }else if(!i){
    put(0,slot(0))
    carry(874,1004)
    put(1004.999,keys.at(-1).p)
    put(1005,keys.at(-1).p,false)
    put(1200,keys.at(-1).p,false)
   }else put(0,slot(i))
   if(i||finished){
    const direction=finished?1:-1
    for(let f=939;f<=1020;f+=3)put(f,slot(i+direction*ease(f,939,1020)))
    put(1200,slot(i+direction))
   }
   object.position.fromArray(keys[0].p)
   object.scale.fromArray(keys[0].s)
  }
 }
}

export function cncArm(workshop){
 const {shop,library,cell,own,parts,collider}=workshop
 const asset=library.syncro
 fixtures(workshop)
 const root=cell('Cobot_Addverb_Syncro10',...base,shop)
 root.userData.articulation=true
 root.userData.provenance={...asset.meta,author:'NVIDIA'}
 const links={}
 for(const [id,part] of Object.entries(asset.links)){
  const o=links[id]=cell(id,...part.p,root)
  own(o)
  o.quaternion.fromArray(part.q).normalize()
  collider(o,id==='base_link'?'fixed':'kinematic',part.mass,'hull')
  parts('syncro/'+id,part)
 }
 gripper(workshop,links.L6)
 const joints=cell('Articulaciones',0,0,0,root)
 for(const j of asset.joints){
  const o=group('CNC_'+j.name,joints)
  o.userData.joint={...j,a:links[j.a].uuid,b:links[j.b].uuid}
  o.userData.kind='PhysicsRevoluteJoint'
 }
 const objects=new Map()
 root.traverse(o=>objects.set(o.uuid,o))
 const rig=makeRobot({root,axis:'Z',unit:1},objects)
 for(const e of rig.axes)e.b.userData.keys=[]
 const tcp=new Map()
 function record(frame){
  const angles=solve(target(frame))
  rig.axes.forEach((e,i)=>{e.value=angles[i]})
  tcp.set(frame,rig.forward())
  for(const {b} of rig.axes){
   b.userData.keys.push({frame,p:b.position.toArray(),q:b.quaternion.toArray(),s:[1,1,1]})
  }
 }
 record(0)
 for(let f=590;f<=1080;f++)record(f)
 record(1200)
 rig.stop()
 for(const {b} of rig.axes){
  const key=b.userData.keys[0]
  b.position.fromArray(key.p)
  b.quaternion.fromArray(key.q)
 }
 materialFlow(workshop,tcp)
}
