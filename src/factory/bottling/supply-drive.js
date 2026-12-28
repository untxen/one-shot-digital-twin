// Both feeder beds use A05_01's original bearing centres and roller profile.
// Local +X is the direction of delivery. All dimensions below are metres.
import {Quaternion,Vector3} from 'three'

const axle=new Vector3(0,1,0)
const duration=pet=>pet?70:26
export function delivered(t,pet){
 const u=Math.max(0,Math.min(1,(t-108)/duration(pet)))
 return u*u*(3-2*u)
}

// The loads have two-frame position samples and linear interpolation between
// samples. Subdivide only large angles so quaternion interpolation never
// reverses a rapidly spinning small shaft. The final PET delivery spans 1200.
function rollTrack(distance,radius,pet,end){
 const samples=[{frame:0,q:[0,0,0,1]}],turn=new Quaternion()
 let angle=0
 function key(frame,a){
  samples.push({frame,q:turn.setFromAxisAngle(axle,a).toArray()})
 }
 for(let cycle=0;cycle<8;cycle++){
  const start=cycle*150
  key(start+108,angle)
  for(let f=108;f<108+duration(pet)&&start+f<end;f+=2){
   const delta=distance*(delivered(f+2,pet)-delivered(f,pet))/radius
   const steps=Math.max(1,Math.ceil(delta/(Math.PI*.82)))
   for(let j=1;j<=steps;j++)key(start+f+2*j/steps,angle+delta*j/steps)
   angle+=delta
  }
 }
 if(samples.at(-1).frame<end)key(end,angle)
 return samples
}

// One A05 aluminium roller, centred and corrected for the source's 10 µm
// quantisation. Keep the two O-ring grooves and both bevels. A small sector
// of one end is painted instead of placing raised marks under the load.
function shaftMesh(source,mark){
 const {centers,z,radius}=source.rollers
 const {vertices:v,triangles}=source.result[0],points=[]
 for(let i=0;i<v.length;i+=3){
  const x=v[i]-centers[0]*1e5,h=v[i+2]-z*1e5,d=Math.hypot(x,h)
  const ratio=d>radius*1e5-.9?radius*1e5/d:1
  points.push(x*ratio,v[i+1],h*ratio)
 }
 const metal=[],ink=[]
 for(let i=0;i<triangles.length;i+=3){
  const face=triangles.slice(i,i+3)
  const sum=d=>face.reduce((total,j)=>total+points[3*j+d],0)
  const angle=Math.atan2(sum(0),sum(2))
  const y=sum(1)/3
  const stripe=y>36822&&y<44381&&Math.cos(angle-mark)>Math.cos(.22)
  ;(stripe?ink:metal).push(...face)
 }
 function compact(indices,color){
  const used=new Map(),vertices=[],triangles=[]
  for(const id of indices){
   if(!used.has(id)){
    used.set(id,vertices.length/3)
    vertices.push(...points.slice(id*3,id*3+3))
   }
   triangles.push(used.get(id))
  }
  return {vertices,triangles,color}
 }
 return {result:[compact(metal,'steel'),compact(ink,'charcoal')]}
}

function supports({box,cyl,pipe},run,span,height){
 box('brushed',0,0,height-.01,run+.008,span+.008,.02)
 const side=span/2-.063,end=run/2-.087
 for(const a of [-1,1]){
  const x=a*end
  box('zinc',x,0,.135,.041,2*side,.044)
  box('lacquer',0,a*side,height-.047,run-.02,.055,.054)
  for(const b of [-1,1]){
   const y=b*side
   box('lacquer',x,y,(height+.053)/2,.063,.063,height-.095)
   box('zinc',x,y,height-.031,.123,.115,.022)
   for(const t of [-1,1])cyl('steel',x+t*.049,y,height-.046,.007,.01,'z',6)
   // Adjustable spindle above an anchored elastomer foot.
   box('zinc',x,y,.006,.136,.092,.012)
   cyl('rubber',x,y,.021,.039,.018,'z',16)
   cyl('steel',x,y,.047,.011,.036,'z',12)
   for(const h of [.035,.056])cyl('zinc',x,y,h,.017,.009,'z',6)
   for(const t of [-1,1])cyl('steel',x+t*.054,y,.018,.009,.012,'z',6)
   const rise=Math.min(.181,height*.38)
   pipe('brushed',[x-a*.022,y,height-.056-rise],[x-a*rise,y,height-.057],.014,8)
  }
  box('zinc',0,a*side,.141,run-.22,.033,.036)
 }
}

function gearMotor({box,cyl,pipe},x,y,z){
 // Worm gearbox and bracket sit outside the roller envelope.
 box('zinc',x,y+.025,z+.018,.136,.059,.138)
 box('lacquer',x,y+.079,z,.125,.089,.129)
 cyl('steel',x,y+.125,z,.046,.006,'y',18)
 cyl('dark',x,y+.13,z,.031,.007,'y',16)
 cyl('zinc',x,y+.136,z,.016,.009,'y',6)
 for(const i of [-1,1])for(const j of [-1,1])cyl('polish',x+i*.047,y+.128,z+j*.047,.005,.009,'y',6)
 const cy=y+.085
 cyl('lacquer',x-.145,cy,z,.052,.171,'x',22)
 for(let i=0;i<16;i++){
  const y0=cy+.052*Math.sin(i*Math.PI/8),z0=z+.052*Math.cos(i*Math.PI/8)
  pipe('brushed',[x-.211,y0,z0],[x-.091,y0,z0],.0032,5)
 }
 for(const i of [.07,.221])cyl('zinc',x-i,cy,z,.058,.013,'x',20)
 cyl('dark',x-.247,cy,z,.055,.043,'x',20)
 for(let i=-2;i<=2;i++)box('zinc',x-.269,cy,z+i*.013,.002,.07-Math.abs(i)*.005,.004)
 box('dark',x-.151,cy,z+.062,.072,.062,.032)
 cyl('zinc',x-.151,cy-.039,z+.062,.009,.02,'y',6)
 pipe('rubber',[x-.151,cy-.048,z+.062],[x-.151,y-.026,z+.052],.005,8)
}

export function inletDrive(api,belt,s,run,width,reach,clear,end){
 const {library,parts,own,cell,shadow,box,cyl,pipe,lettering,fitted}=api
 const pet=s.id==='R04',deck=s.deck
 const source=library.conveyorFine
 const {centers,z,radius,yMin,yMax}=source.rollers
 const sx=run/source.size[0],sy=width/(yMax-yMin),span=source.size[1]*sy,base=deck-(z+radius)*sx
 const travel=Math.hypot(s.target[0]-s.exit[0],s.target[1]-s.exit[1])
 belt.userData.provenance={...source.meta,author:'NVIDIA'}
 own(belt)
 const frame={result:source.result.slice(centers.length)}
 parts('A05_supply',frame,0,0,base,k=>k==='blue'?'lacquer':k,[sx,sy,sx])
 supports(api,run,span,base)
 shadow(0,0,0,run*1.28,span*1.55)
 const forms=Array.from({length:5},(_,i)=>shaftMesh(source,2*Math.PI*i/5))
 function bank(parent,locations,rad,depth){
  const keys=rollTrack(travel,rad,pet,end)
  for(const [i,x] of locations.entries()){
   const shaft=cell('Rodillo_'+String(i+1).padStart(2,'0'),x,0,deck-rad,parent)
   const mark=i%forms.length
   own(shaft)
   parts('A05_inlet_'+mark,forms[mark],0,0,0,null,[rad/radius,depth/(yMax-yMin),rad/radius])
   const p=shaft.position.toArray()
   shaft.userData.keys=keys.map(({frame,q})=>({frame,p:p.slice(),q:q.slice(),s:[1,1,1]}))
  }
  own(parent)
 }
 bank(belt,centers.map(x=>x*sx),radius*sx,width)
 for(let i=1;i<centers.length;i++){
  const y=(i%2?.31738:.35829)*sy
  for(const a of [-1,1]){
   const h=deck-radius*sx+a*(radius-.0025)*sx
   pipe('rubber',[centers[i-1]*sx,y,h],[centers[i]*sx,y,h],.002*sx,6)
  }
 }
 const edge=span/2
 gearMotor(api,run*.107,edge,deck-.152)
 // Polymer guides and sensor brackets leave the full envelope clear for
 // both the carried part and the suction pads on their return stroke.
 for(const a of [-1,1]){
  const y=a*((pet?s.d:s.w)/2+.021),h=deck+(pet?.042:.013)
  box('teal',0,y,h,run-.048,.014,pet?.029:.014)
  box('brushed',0,y+a*.011,h,run-.042,.01,pet?.032:.019)
  for(const x of [-.365*run,.305*run]){
   const support=a*(edge+.007)
   box('steel',x,support,(h+deck-.081)/2,.027,.014,h-deck+.107)
   box('brushed',x,(support+y)/2,h,.029,Math.abs(support-y)-.015,.014)
   for(const d of [.067,.038])cyl('polish',x,support+a*.009,deck-d,.006,.009,'y',6)
  }
  const x=run*.23,at=a*(edge+.015),sensorHeight=deck+(pet?.081:.029)
  box('zinc',x,at,deck-.014,.044,.022,.172)
  box('orange',x,at,sensorHeight,.043,.049,.043)
  cyl('tire',x,at-a*.03,sensorHeight,.012,.014,'y',14)
  cyl('glass',x,at-a*.038,sensorHeight,.009,.003,'y',14)
  box('mint',x,at+a*.025,sensorHeight+.009,.016,.003,.006)
  pipe('rubber',[x,at,deck-.09],[x,at-a*.033,deck-.12],.004,6)
 }
 const panel=cell('Mando_entrada',-run*.342,edge+.028,deck-.112,belt,Math.PI)
 own(panel)
 box('dark',0,0,0,.201,.066,.123)
 box('yellow',0,-.035,0,.197,.005,.116)
 fitted('emergency',-.047,-.049,-.035,.05683,.03232,.05635)
 fitted('pushbutton',.044,-.043,-.024,.03611,.01389,.03611)
 lettering(pet?'PET  IN':'CARTON',0,-.038,.039,.103,.012,'ink')
 for(const i of [-1,1])for(const j of [-1,1])cyl('zinc',i*.089,-.039,j*.047,.003,.004,'y',6)
 const bridge=cell('Rodillos_de_entrega',run*.5,0,0,belt)
 own(bridge)
 const count=Math.ceil(reach/.046),step=reach/count
 for(const a of [-1,1])box('brushed',reach*.5,a*(clear*.5+.008),deck-.028,reach,.016,.047)
 bank(bridge,Array.from({length:count},(_,i)=>(i+.5)*step),.019,clear)
}
