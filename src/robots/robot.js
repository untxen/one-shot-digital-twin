import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export const presets=[
 ['Naranja','#ff701e',.27,.31],['Acero','#bbc4d0',.87,.26],['Grafito','#32363f',.57,.35],
 ['Cobalto','#3974dd',.29,.27],['Porcelana','#eeeeec',.05,.23],['Cobre','#cd8050',.83,.32],
 ['Goma','#17191d',.02,.52],['Aluminio','#949da8',.72,.35],['Amarillo','#ffc13e',.14,.36]
]
export function material(p=presets[0]){
 const [name,color,metalness,roughness]=p
 return Object.assign(new T.MeshStandardMaterial({color,metalness,roughness}),{name})
}
const tau=2*Math.PI, V=T.Vector3
export function group(name,parent,pos=[0,0,0]){
 const g=new T.Group()
 g.name=name
 g.position.fromArray(pos)
 parent?.add(g)
 return g
}
export function assembly(){
 const root=group(''), world=group('World',root), robot=group('Brazo_robotico',world), joints=group('Articulaciones',world)
 robot.userData.articulation=true
 const [O,S,G,B,W,C,K,A,Y]=presets.map(material)
 const D=material(['Antracita','#23272c',.66,.25]), F=material(['Esmalte','#e9510a',.35,.32])
 const part=(name,pos,mass,fixed=false)=>{
  const p=group(name,robot,pos)
  p.userData={part:true,body:{mode:fixed?'fixed':'dynamic',shape:'box',mass,friction:.58,bounce:.08},kind:'Xform'}
  return p
 }
 const shapes=new Map()
 let p,cen,ang
 function at(g,c=g.position.toArray(),a=0){p=g;cen=c;ang=a}
 function shape(geo,m,x=0,y=0,z=0){
  geo.rotateY(-ang)
  geo.translate(x*Math.cos(ang)-z*Math.sin(ang)+cen[0]-p.position.x,y+cen[1]-p.position.y,x*Math.sin(ang)+z*Math.cos(ang)+cen[2]-p.position.z)
  if(!shapes.has(p))shapes.set(p,new Map())
  const map=shapes.get(p)
  if(!map.has(m))map.set(m,[])
  geo.deleteAttribute('uv')
  map.get(m).push(geo.index?geo.toNonIndexed():geo)
  return geo
 }
 function box(m,x,y,z,l,w,h,r=.02){return shape(r?new RoundedBoxGeometry(l,w,h,2,r):new T.BoxGeometry(l,w,h),m,x,y,z)}
 function cyl(m,x,y,z,r,h,axis='z',r2=r,n=48){
  const g=new T.CylinderGeometry(r2,r,h,n)
  if(axis==='z')g.rotateX(Math.PI/2)
  if(axis==='x')g.rotateZ(-Math.PI/2)
  shape(g,m,x,y,z)
 }
 function disc(m,x,y,z,r,h,n){cyl(m,x,y,z,r,h,'y',r,n)}
 function face(m,points,y,thick,bevel=.02){
  const path=new T.Shape(points.map(([x,z])=>new T.Vector2(x,z)))
  path.closePath()
  const geo=new T.ExtrudeGeometry(path,{depth:thick,steps:1,bevelEnabled:!!bevel,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel})
  return shape(geo.rotateX(Math.PI/2),m,0,y+thick/2,0)
 }
 function wire(m,points,r,n=32){
  let curve=new T.CatmullRomCurve3(points.map(q=>new V(...q)))
  shape(new T.TubeGeometry(curve,n,r,12,false),m)
  return curve
 }
 function collar(curve,t,r,h,m){
  const v=curve.getPoint(t)
  shape(new T.CylinderGeometry(r,r,h,24).applyQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),curve.getTangent(t))),m,...v.toArray())
 }
 function screws(x,y,z,r,n=8,d=.035){
  for(let i=0;i<n;i++){
   let a=tau*i/n+tau/(n*2),u=x+r*Math.cos(a),v=z+r*Math.sin(a)
   disc(S,u,y,v,d,.026,12)
   disc(K,u,y-.014,v,d*.52,.004,6)
  }
 }
 function hub(x,y,z,r){
  disc(D,x,y,z,r,.118,64)
  disc(A,x,y-.06,z,r*.91,.06,64)
  disc(G,x,y-.102,z,r*.86,.06,64)
  disc(K,x,y-.135,z,r*.6,.024,64)
  disc(D,x,y-.151,z,r*.54,.038,64)
  screws(x,y-.14,z,r*.726,8,r*.065)
  disc(G,x,y-.172,z,r*.35,.016)
  disc(S,x,y-.184,z,r*.141,.012)
  disc(K,x,y-.191,z,r*.096,.012,6)
 }
 const bx=-.93
 const base=part('Base',[bx,0,0],24,true)
 at(base)
 for(const [z,r,h,m,r2] of [[.055,1.04,.10,K],[.145,1.08,.12,G],[.224,1.08,.044,A,1.045],[.26,1.047,.032,D],[.312,.86,.084,G,.81],[.392,.8,.09,D],[.45,.81,.032,S],[.49,.795,.057,K],[.55,.8,.06,O],[.63,.8,.102,O,.743],[.707,.74,.056,F],[.762,.711,.066,O,.66]]){
  cyl(m,0,0,z,r,h,'z',r2??r,80)
 }
 for(let i=0;i<12;i++){
  const a=i/12*tau,x=.95*Math.cos(a),y=.95*Math.sin(a)
  cyl(K,x,y,.285,.073,.02,'z',.073,20)
  cyl(S,x,y,.318,.053,.05,'z',.053,6)
  cyl(D,x,y,.345,.027,.005,'z',.027,6)
 }
 const shoulder=part('Hombro',[bx,0,.68],16)
 at(shoulder)
 box(O,0,0,.37,1.17,1.01,.79,.16)
 box(F,0,.33,.365,1.18,.19,.63,.1)
 disc(O,0,0,.633,.591,.87,64)
 disc(D,0,-.478,.633,.535,.08)
 disc(O,0,-.55,.633,.52,.084)
 disc(O,0,.5,.633,.494,.14)
 disc(G,0,.635,.633,.432,.16)
 box(D,-.24,-.508,.19,.44,.03,.164,.015)
 for(let i=0;i<6;i++)box(A,-.401+i*.063,-.526,.19,.018,.012,.102,0)
 const a0=[bx,0,1.313], a1=[-1.91,0,3.83], a2=[1.142,0,3.43], a3=[1.93,0,2.88],a4=[1.93,0,2.39]
 function link(from,to,part){at(part,from,Math.atan2(to[2]-from[2],to[0]-from[0]));return Math.hypot(to[2]-from[2],to[0]-from[0])}
 const upper=part('Brazo',a0,12)
 let l=link(a0,a1,upper)
 // A cast, tapered truss with a raised cover, bearing flanges and a recessed service panel.
 face(O,[[0,-.435],[.58,-.421],[1.68,-.286],[l,-.326],[l,.33],[1.66,.32],[.56,.459],[0,.44]],-.23,.48,.076)
 disc(O,0,-.325,0,.557,.554,64)
 disc(O,l,-.233,0,.484,.544,64)
 hub(0,-.653,0,.424)
 face(F,[[.51,-.293],[2.22,-.215],[2.25,.214],[.51,.313]],-.543,.025,.025)
 face(O,[[.54,-.281],[2.22,-.2],[2.22,.20],[.54,.299]],-.571,.03,.034)
 for(let x of [.65,2.12])for(let s of [-1,1])disc(G,x,-.624,s*(x<1?.226:.149),.027,.023,8)
 box(D,.91,-.627,0,.32,.022,.351,.012)
 for(let i=0;i<4;i++)box(A,.82+i*.06,-.642,0,.024,.009,.216,0)
 // A second load cylinder and polished piston tucked behind the link.
 cyl(D,.95,.23,-.52,.146,1.57,'x')
 for(let x of [.27,1.63])cyl(A,x,.23,-.52,.176,.085,'x')
 cyl(S,2,.23,-.52,.084,.78,'x')
 box(G,2.4,.221,-.39,.24,.247,.46,.046)
 at(upper,[0,0,0])
 let harness=wire(K,[[-1.53,.03,.8],[-1.91,0,1.14],[-2.15,0,1.97],[-2.41,.03,2.84],[-2.377,.053,3.52],[-2.082,.18,3.89]],.094)
 for(const t of [.09,.13,.43,.475,.76,.8])collar(harness,t,.11,.08,G)
 const lower=part('Antebrazo',a1,8)
 l=link(a1,a2,lower)
 face(O,[[0,-.453],[.56,-.39],[1.24,-.31],[2.43,-.262],[2.81,-.294],[l,-.279],[l,.29],[1.22,.343],[.51,.447],[0,.447]],.085,.64,.066)
 disc(O,0,.03,0,.526,.839,64)
 disc(O,0,-.543,0,.493,.26,64)
 hub(0,-.69,0,.407)
 disc(O,l,0,0,.391,.654,64)
 disc(D,l,-.35,0,.307,.083)
 hub(l,-.422,0,.256)
 box(O,.58,.01,.32,.92,.59,.264,.07)
 box(G,.65,.0,.491,.488,.425,.087,.033)
 box(A,.65,.0,.544,.376,.34,.026,.008)
 // Stencilled AXIS wordmark made of geometry, also retained in USD.
 const stripe=(pts,m=D)=>face(m,pts,-.307,.009,0)
 const mark=(x,z,pts)=>stripe(pts.map(([u,v])=>[x+u*.247+v*.035,z+v*.247]))
 mark(.793,-.1,[[0,0],[.37,1],[.6,1],[.97,0],[.72,0],[.485,.703],[.241,0]])
 mark(1.055,-.1,[[0,0],[.33,.5],[.01,1],[.29,1],[.485,.69],[.69,1],[.96,1],[.64,.5],[.98,0],[.7,0],[.485,.31],[.269,0]])
 mark(1.343,-.1,[[0,0],[.25,0],[.25,1],[0,1]])
 mark(1.451,-.1,[[0,0],[0,.2],[.6,.2],[.6,.4],[0,.4],[0,1],[.85,1],[.85,.807],[.245,.807],[.245,.61],[.85,.61],[.85,0]])
 for(let i=0;i<3;i++){let x=2.14+i*.124;stripe([[x,-.14],[x+.065,-.14],[x+.2,.174],[x+.136,.174]])}
 for(let x of [.59,2.65])for(let s of [-1,1])disc(G,x,-.309,s*.225,.029,.03,8)
 for(let i=0;i<2;i++){
  const y=-.176+.244*i
  let c=wire(i?G:K,[[.05,y,.407],[.32,y,.913],[.81,y,1.033-i*.056],[1.48,y,.779],[2.09,y,.561],[2.624,y,.45],[2.953,y,.243]],.069-i*.006)
  for(const t of [.054,.087,.296,.596,.825,.901])collar(c,t,.081,.082,t===.054||t===.901?S:D)
 }
 for(let x of [1.71,2.482])box(G,x,0,.365,.096,.604,.097)
 const wrist=part('Muneca',a2,4)
 l=link(a2,a3,wrist)
 box(O,.454,.157,0,.981,.407,.447,.116)
 disc(G,.026,.316,0,.316,.194)
 disc(O,l,.013,0,.315,.599)
 hub(l,-.288,0,.24)
 box(D,.522,-.053,0,.247,.035,.18,.01)
 for(let i=0;i<3;i++)box(A,.448+i*.07,-.074,0,.023,.013,.121,0)
 at(wrist,a3)
 cyl(O,0,0,-.226,.298,.34,'z',.321)
 cyl(D,0,0,-.386,.31,.095)
 cyl(S,0,0,-.45,.313,.05)
 cyl(G,0,0,-.488,.291,.04)
 let c=wire(K,[[-.875,.17,.771],[-.194,.164,.588],[.347,.123,.36],[.392,.11,-.196],[.226,.102,-.326]],.045)
 for(let t of [.07,.85,.904])collar(c,t,.062,.088,D)
 const claw=part('Pinza',a4,2)
 at(claw)
 cyl(A,0,0,-.044,.261,.087)
 cyl(D,0,0,-.105,.247,.051)
 box(G,0,0,-.24,.806,.425,.246,.045)
 box(S,0,-.197,-.233,.733,.072,.155,.018)
 box(D,0,-.239,-.24,.325,.013,.091,.005)
 for(let s of [-1,1]){
  disc(K,.307*s,-.239,-.234,.033,.02,8)
  box(A,s*.276,0,-.39,.247,.354,.112,.014)
  face(D,[[s*.189,-.39],[s*.382,-.39],[s*.405,-.692],[s*.244,-.956],[s*.131,-.956],[s*.136,-.77],[s*.219,-.68]],0,.198,.019)
  box(S,s*.137,0,-.886,.082,.226,.194,.013)
  for(let i=0;i<4;i++)box(G,s*.096,0,-.822-i*.04,.013,.212,.013,0)
  disc(A,s*.296,-.129,-.521,.045,.02,12)
 }
 // One indexed mesh per finish per body instead of a draw call per fastener.
 for(const [owner,map] of shapes){
  for(const [m,gs] of map){
   const merged=mergeGeometries(gs)
   const result=new T.Mesh(mergeVertices(merged,.00001),m)
   result.name='Malla_'+m.name
   result.userData.kind='Mesh'
   owner.add(result)
   gs.forEach(g=>g.dispose());merged.dispose()
  }
 }
 for(const [idx,b] of robot.children.slice(1).entries()){
  const a=robot.children[idx],j=group(['Giro_base','Eje_hombro','Eje_codo','Eje_muneca','Giro_pinza'][idx],joints)
  j.userData={kind:'PhysicsRevoluteJoint',joint:{type:'revolute',a:a.uuid,b:b.uuid,axis:idx===0||idx===4?'Z':'Y',min:-110,max:110,drive:true,target:0,enabled:true,pos0:b.position.clone().sub(a.position).toArray(),pos1:[0,0,0]}}
 }
 robot.userData.keys=[0,60,120,180,240].map((frame,i)=>({frame,p:[0,0,0],q:new T.Quaternion().setFromAxisAngle(new V(0,0,1),[0,-.55,0,.55,0][i]).toArray(),s:[1,1,1]}))
 return {root,selected:lower,axis:'Z',unit:1,end:240,fps:24,start:0,name:'Brazo_robotico.usda',demo:true}
}
