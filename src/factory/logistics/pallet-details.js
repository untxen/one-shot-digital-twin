// Static hardware, in metres. All parts go through the factory's material
// batches, including the authored meshes, so CPU, WebGL and USD agree.
import {BufferGeometry,Float32BufferAttribute,Vector3,CurvePath,LineCurve3,QuadraticBezierCurve3,TubeGeometry} from 'three'

// A turned cross section, with optional hexagonal flats. Direct triangle
// normals retain sharp edges at the socket and the chamfer around the nut.
function turned(profile,sides){
 const points=[]
 const at=([r,z,hex],i)=>{
  const t=2*Math.PI*i/sides
  if(hex)r/=Math.cos(t%(Math.PI/3)-Math.PI/6)
  return [r*Math.cos(t),r*Math.sin(t),z]
 }
 for(let j=1;j<profile.length;j++){
  const a=profile[j-1],b=profile[j]
  for(let i=0;i<sides;i++){
   const u=at(a,i),v=at(a,i+1),w=at(b,i+1),q=at(b,i)
   if(a[0])points.push(...u,...v,...w)
   if(b[0])points.push(...u,...w,...q)
  }
 }
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute(points,3))
 g.computeVertexNormals()
 return g
}
// M20 socket heads in the four counterbores of the NVIDIA M-710iC base.
// The two rings at the very top of the head form the actual socket opening.
const socket=turned([[.014,0],[.015,.001],[.015,.0184],[.0135,.02],
 [.009,.02,true],[.0085,.0195,true],[.0085,.012,true],[0,.012]],18)
const nut=turned([[.021,0],[.023,.003,true],[.023,.021,true],[.021,.024],[.015,.024]],12)
function thread(){
 const points=[],pitch=.0035
 function edge(i,side){
  const t=Math.PI*2*i/14,r=side?.01325:.015
  return [r*Math.cos(t),r*Math.sin(t),(i/14+.48*side)*pitch]
 }
 for(let i=0;i<42;i++){
  const a=edge(i,-1),b=edge(i+1,-1),c=edge(i,0),d=edge(i+1,0),e=edge(i,1),f=edge(i+1,1)
  points.push(...a,...b,...d,...a,...d,...c,...c,...d,...f,...c,...f,...e)
 }
 const g=new BufferGeometry()
 g.setAttribute('position',new Float32BufferAttribute(points,3))
 g.computeVertexNormals()
 return g
}
const studThread=thread()
const grips=new Map()
function pull(length,depth,radius){
 const key=[length,depth,radius].join('/')
 if(!grips.has(key)){
  const path=new CurvePath(),corner=radius*1.95
  const p=(y,z)=>new Vector3(0,y,z)
  const l=length/2
  path.add(new LineCurve3(p(0,-l),p(-depth+corner,-l)))
  path.add(new QuadraticBezierCurve3(p(-depth+corner,-l),p(-depth,-l),p(-depth,-l+corner)))
  path.add(new LineCurve3(p(-depth,-l+corner),p(-depth,l-corner)))
  path.add(new QuadraticBezierCurve3(p(-depth,l-corner),p(-depth,l),p(-depth+corner,l)))
  path.add(new LineCurve3(p(-depth+corner,l),p(0,l)))
  grips.set(key,new TubeGeometry(path,24,radius,10))
 }
 return grips.get(key)
}

export function palletDetails({box,cyl,put,fitted,lettering}){
 function handle(x,y,z,length,depth,radius,finish='brushed'){
  for(const s of [-1,1]){
   cyl('rubber',x,y-.002,z+s*length/2,radius*1.59,.004,'y',12)
   cyl('steel',x,y-.006,z+s*length/2,radius*1.37,.006,'y',12)
  }
  put(pull(length,depth,radius),finish,x,y,z)
 }
 function fanucBase(){
  // Lower the plinth to the floor and seat the top plate exactly at joint Z=0.
  box('dark',0,0,-.1285,1.55,1.55,.233)
  box('yellow',0,0,-.006,1.49,1.49,.012)
  for(const i of [-1,1])for(const j of [-1,1]){
   const x=i*.58,y=j*.58,a=.17*i+.21*j
   // Four foundation studs in the plinth, distinct from the flange bolts.
   cyl('tire',x,y,.001,.038,.002,'z',16)
   cyl('brushed',x,y,.005,.033,.006,'z',18)
   put(nut,'zinc',x,y,.008,1,1,1,0,0,a)
   cyl('steel',x,y,.026,.0134,.038,'z',14)
   put(studThread,'polish',x,y,.033)
   cyl('brushed',x,y,.0455,.0134,.001,'z',14,.88)
   // Centres measured on robot_base. The annular seat is 20 mm above
   // the flange datum, 5 mm below the top face, with a radius of 19 mm.
   const u=i*.19,v=j*.24
   cyl('zinc',u,v,.010,.01,.02,'z',12)
   cyl('steel',u,v,.0215,.017,.003,'z',16)
   put(socket,'brushed',u,v,.023,1,1,1,0,0,a)
   cyl('tire',u,v,.03525,.0083,.0005,'z',6)
  }
 }
 function door(pitch,height){
  // A01 includes both posts, continuous hinge, lock plate, latch and knob.
  // Align post centres, not the edges of the wider floor plates.
  const sx=pitch/1.25,sz=height/1.7
  const present=fitted('guardDoor',.002*sx,0,0,1.39485*sx,.14884,height)
  if(!present)return false
  // The added pull uses the two existing fasteners on the inside of the
  // latch plate. Its clear grip is independent of the small sliding knob.
  handle(.411*sx,-.020,.9345*sz,.221*sz,.067,.0105,'steel')
  cyl('rubber',.411*sx,-.087,.9345*sz,.012,.121*sz,'z',16)
  for(const a of [-1,1])for(const b of [-1,1]){
   const x=a*.151,z=height-.345+b*.121
   cyl('zinc',x,-.026,z,.005,.007,'y',8)
   cyl('zinc',x,.026,z,.005,.007,'y',8)
  }
  return true
 }
 function foot(x,scale,height){
  for(const i of [-1,1])for(const j of [-1,1]){
   const u=x+i*.048*scale,v=j*.048,top=.011*height/1.7
   cyl('brushed',u,v,top+.001,.012,.002,'z',10)
   cyl('zinc',u,v,top+.007,.0095,.01,'z',6)
  }
 }
 function post(x,y){
  // The former painted block becomes a sealed local control station.
  box('dark',x,y-.098,1.4,.267,.032,.246)
  box('yellow',x,y-.118,1.4,.264,.009,.242)
  for(const a of [-1,1])for(const b of [-1,1])cyl('polish',x+a*.119,y-.124,1.4+b*.108,.004,.004,'y',8)
  fitted('buttonbox',x-.062,y-.152,1.315,.08343,.06111,.1691)
  fitted('emergency',x+.054,y-.134,1.381,.05683,.03232,.05635)
  lettering('E-STOP',x+.054,y-.123,1.461,.072,.012,'ink')
  cyl('rubber',x-.063,y-.135,1.303,.011,.025,'z',6)
  box('rubber',x-.063,y-.132,1.287,.014,.026,.013)
  box('rubber',x-.063,y-.109,1.287,.014,.05,.013)
 }
 return {door,foot,fanucBase,post,handle}
}

// Frame coordinates are local to the A05 conveyor. Rotate a single
// front-facing station 180 degrees for the far side; preserve outward normals.
export function conveyorControls({cell,own,parts,box,cyl,lettering,library},frame,side,half){
 const o=cell(side<0?'Mando_A':'Mando_B',-.45,side*(half+.13),-.149,frame,side>0?Math.PI:0)
 own(o)
 const emergency=library.emergency
 o.userData.provenance={...emergency.meta,author:'NVIDIA'}
 box('dark',0,.024,0,.186,.06,.105)
 box('rubber',0,-.007,0,.183,.002,.102)
 box('yellow',0,-.01,0,.18,.005,.1)
 for(const i of [-1,1])for(const j of [-1,1])cyl('steel',i*.079,-.014,j*.04,.003,.004,'y',8)
 parts('emergency',emergency,-.043,-.024,-.032)
 parts('pushbutton',library.pushbutton,.043,-.018,-.022,c=>c==='mint'?'blue':c)
 lettering('E-STOP',-.043,-.013,.034,.044,.007,'ink')
 lettering('RESET',.043,-.013,.034,.039,.007,'ink')
 cyl('rubber',0,.013,-.06,.009,.017,'z',6)
 box('tire',0,.026,-.071,.012,.042,.012)
 own(frame)
}
