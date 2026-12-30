import * as R from '@dimforge/rapier3d-compat'
import * as T from 'three'
import {markImpact} from '../factory/logistics/shipping.js'
import {deformableBody} from './deformable.js'

// Each lane uses identical local coordinates and a fresh contact solver. Moving
// the comparison sideways in the viewer cannot change the physical results.
const hz=120,duration=5,speed=1.5,mass=67
const trials=[
 {kg:1,y:-4.6,color:0x26cf94},
 {kg:5,y:-5.95,color:0xff9b27},
 {kg:35,y:-7.30,color:0xff5750}
]
let ready

// Batch the painted lines, metre ticks, numbers and guard edges by material.
function markings(parent,index,color,owned){
 const unit=new T.BoxGeometry()
 const batches=new Map(),v=new T.Vector3(),mat=new T.Matrix4()
 function bar(c,x,y,z,w,d,h=.003,angle=0){
  if(!batches.has(c))batches.set(c,{positions:[],indices:[]})
  const {positions,indices}=batches.get(c),n=positions.length/3
  mat.makeRotationZ(angle).scale(v.set(w,d,h)).setPosition(x,y,z)
  for(let i=0;i<unit.attributes.position.count;i++){
   v.fromBufferAttribute(unit.attributes.position,i).applyMatrix4(mat)
   positions.push(v.x,v.y,v.z)
  }
  for(const id of unit.index.array)indices.push(n+id)
 }
 const dark=0x202c38,white=0xe6edf2
 for(const side of [-1,1]){
  const y=side*.652
  bar(dark,.75,y,.033,5.5,.04,.055)
  bar(color,.75,y,.063,5.5,.041,.009)
  for(let tick=-10;tick<=24;tick++){
   const major=tick%5===0
   bar(major?white:color,.85+.1*tick,y-side*(major?.091:.052),.019,.011,major?.125:.052)
  }
  for(const x of [-.38,3.48])bar(dark,x,y,.851,.028,.022,1.678)
  bar(0x9caab3,1.55,y,1.685,3.89,.016,.018)
  for(const x of [-.25,.04]){
   bar(color,x,side*.12,.02,.055,.284,.004,side*.55)
  }
 }
 bar(color,.85,0,.019,.042,1.08)
 bar(color,-.64,0,.019,.38,.53)
 // Two-digit floor stencil read from the approach end of the lane.
 function digit(number,y){
  const segments=['abcdef','bc','abged','abgcd'][number]
  for(const [letter,dx] of [['a',.135],['g',0],['d',-.135]])
   if(segments.includes(letter))bar(dark,-.64+dx,y,.022,.032,.136)
  for(const [letter,s,t] of [['b',1,-1],['c',-1,-1],['e',-1,1],['f',1,1]])
   if(segments.includes(letter))bar(dark,-.64+s*.068,y+t*.067,.022,.104,.032)
 }
 digit(0,.106);digit(index+1,-.106)
 unit.dispose()
 for(const [color,{positions,indices}] of batches){
  const g=new T.BufferGeometry(),m=new T.MeshStandardMaterial({color,roughness:.65})
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setIndex(indices);g.computeVertexNormals()
  const mesh=new T.Mesh(g,m)
  mesh.name='Marcas_carril_'+(index+1)
  parent.add(mesh);owned.push(g,m)
 }
}

function lane({kg,y,color},index,templates,owned,stats){
 const group=new T.Group()
 group.name='Muro_'+(index+1);group.position.y=y
 markings(group,index,color,owned)
 function actor(template,name,x,y,z,weight){
  const object=template.clone()
  object.name=name
  delete object.userData.keys
  object.userData.body={...object.userData.body,mode:'dynamic',mass:weight}
  object.quaternion.identity()
  group.add(object)
  return {object,x,y,z,fallen:false}
 }
 const prefix='M'+(index+1)+'_'
 const bot=actor(templates.mir,prefix+'MiR_100',-1.35,0,.013,mass)
 const boxes=[]
 for(let floor=0;floor<4;floor++)for(let col=-1;col<=1;col++){
  // Repeat the same slightly offset stack on all three lanes.
  const k=boxes.length
  boxes.push(actor(templates.boxes[k%2],prefix+'Caja_'+(k+1),.85+col*.017-floor*.027,col*.367,.193+floor*.366,kg))
  markImpact(boxes[k].object,index+1,floor+1,col+2,owned)
  boxes[k].object.userData.deformable={stiffness:.63,damping:.55}
 }
 const objects=[bot,...boxes],owners=new Map()
 let world,events,hits
 function contact(a,b,start){
  if(!start)return
  const left=owners.get(a),right=owners.get(b)
  if(!left||!right)return
  stats.contacts++
  if(left===bot||right===bot){
   hits++;stats.driven++
   stats.last=[left.object.name,right.object.name]
  }
 }
 function close(){
  for(const b of boxes){b.soft?.dispose();b.soft=null}
  events?.free();world?.free()
  events=null;world=null;owners.clear()
 }
 function reset(){
  close()
  world=new R.World({x:0,y:0,z:-9.81})
  world.timestep=1/hz;world.numSolverIterations=10
  events=new R.EventQueue(true);hits=0
  world.createCollider(R.ColliderDesc.cuboid(20,20,.1).setTranslation(0,0,-.09).setFriction(.31))
  for(const side of [-1,1])
   world.createCollider(R.ColliderDesc.cuboid(1.93,.012,.84).setTranslation(1.55,side*.652,.85).setFriction(.35))
  for(const o of objects){
   const vehicle=o===bot
   // The vehicle rolls along X with finite momentum. Its centre collider
   // sits above the coordinate origin, which is at the wheels.
   const d=R.RigidBodyDesc.dynamic().setTranslation(o.x,o.y,o.z+(vehicle?.177:0)).setCcdEnabled(true)
   if(vehicle)d.enabledTranslations(true,false,false).lockRotations().setLinvel(speed,0,0)
   else d.setAngularDamping(.27).setLinearDamping(.08)
   o.body=world.createRigidBody(d)
   const shape=vehicle?R.ColliderDesc.cuboid(.448,.293,.177).setMass(mass).setFriction(.30).setRestitution(.10):
    R.ColliderDesc.cuboid(.165,.176,.182).setMass(kg).setFriction(.15).setRestitution(.12)
   shape.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS)
   const collider=world.createCollider(shape,o.body)
   owners.set(collider.handle,o)
   o.object.position.set(o.x,o.y,o.z);o.object.quaternion.identity();o.fallen=false
   if(!vehicle)o.soft=deformableBody({object:o.object,body:o.body,collider,world,
    size:new T.Vector3(.165,.176,.182),center:new T.Vector3(),unit:1,carton:true})
  }
 }
 function tick(frame){
  // Identical open-loop braking for every run. Limit the impulse to avoid
  // reversing direction when the bot has slowed down against a heavy wall.
  if(frame>=hz*1.5){
   const vx=bot.body.linvel().x
   if(Math.abs(vx)>1e-5)bot.body.applyImpulse({x:-mass*Math.sign(vx)*Math.min(Math.abs(vx),.95/hz),y:0,z:0},true)
  }
  world.step(events);events.drainCollisionEvents(contact)
  // The initial stack settles under its own weight before the test starts.
  // Only process impact loads once this lane's actual vehicle makes contact.
  if(hits)for(const b of boxes)b.soft.step()
  for(const b of boxes)if(!b.fallen){
   const q=b.body.rotation()
   b.fallen=b.z-b.body.translation().z>.182||1-2*(q.x*q.x+q.y*q.y)<Math.SQRT1_2
  }
 }
 function sync(){
  bot.object.position.x=bot.body.translation().x
  for(const o of boxes){
   const r=o.body.rotation()
   o.object.position.copy(o.body.translation());o.object.quaternion.set(r.x,r.y,r.z,r.w)
   o.soft.render()
  }
 }
 function read(){
  let shift=0,fallen=0
  for(const b of boxes){
   const p=b.object.position
   shift+=Math.hypot(p.x-b.x,p.y-b.y)
   if(b.fallen)fallen++
  }
  return {kg,y,fallen,total:boxes.length,shift:shift/boxes.length,speed:Math.abs(bot.body.linvel().x),hits,
   peakStrain:Math.max(...boxes.map(b=>b.soft.peak)),residual:Math.max(...boxes.map(b=>b.soft.residual))}
 }
 return {group,close,reset,tick,sync,read}
}

export async function wallTrial(doc){
 const get=name=>doc.root.getObjectByName(name)
 const templates={mir:get('MiR_100_03'),boxes:[get('Bulto_1'),get('Bulto_2')]}
 if(!templates.mir||templates.boxes.some(b=>!b))throw Error('Vuelve a abrir la fábrica para recuperar el MiR y los bultos del ensayo.')
 await (ready??=R.init())
 const root=new T.Group(),owned=[],stats={contacts:0,last:[],driven:0}
 root.name='Ensayo_de_impacto'
 const lanes=trials.map((t,i)=>lane(t,i,templates,owned,stats))
 for(const l of lanes)root.add(l.group)
 let frame,acc,stopped=false,final
 function reset(){
  if(stopped)return
  frame=acc=stats.contacts=stats.driven=0;stats.last=[]
  for(const l of lanes)l.reset()
  root.updateMatrixWorld(true)
 }
 function step(dt){
  if(stopped||frame>=duration*hz||!(dt>0)||!Number.isFinite(dt))return
  acc+=dt*hz
  const n=Math.min(duration*hz-frame,Math.floor(acc+1e-8))
  if(!n)return
  acc-=n
  for(let i=0;i<n;i++,frame++)for(const l of lanes)l.tick(frame)
  for(const l of lanes)l.sync()
  root.updateMatrixWorld(true)
 }
 function read(){
  return final??{seconds:frame/hz,speed,mass,lanes:lanes.map(l=>l.read()),done:frame>=duration*hz}
 }
 function focus(i){
  lanes.forEach((l,n)=>{l.group.visible=i===-1||n===i})
 }
 function stop(){
  if(stopped)return
  final=read();stopped=true
  for(const l of lanes)l.close()
  root.removeFromParent()
  for(const resource of owned)resource.dispose()
 }
 try{reset()}catch(e){
  for(const l of lanes)l.close()
  for(const resource of owned)resource.dispose()
  throw e
 }
 return {root,stats,step,reset,stop,focus,read}
}
