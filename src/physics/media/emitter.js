import * as T from 'three'
import {sourceShape} from './source.js'
import {liquid} from './liquid.js'
import {collide} from './contacts.js'

const V=T.Vector3,tau=2*Math.PI
const particle=()=>({pos:new V(),prev:new V(),vel:new V(),contact:new V(),delta:new V(),age:0})
export function emitter(o,config,doc){
 const {type,count,rate,spread,speed,life}=config
 const up=doc.axis.toLowerCase(),side=up==='z'?'y':'z',unit=doc.unit
 const water=type==='water',smoke=type==='smoke',sign=water?-1:1
 const {middle,extent,seeds,diameter:d}=sourceShape(o,config,unit)
 const rotation=new T.Quaternion(),box=new T.Box3()
 const points=[],pool=Array.from({length:count},particle)
 const fluid=water?liquid(count,d):null
 const radius=(smoke?.16:.46)*d
 const cone=1-Math.cos(spread*Math.PI/180)
 let rng,budget,next
 function random(){
  rng=(Math.imul(1664525,rng)+1013904223)>>>0
  return rng/4294967296
 }
 function update(){
  o.getWorldQuaternion(rotation)
 }
 function spawn(seed){
  const p=pool.pop()||points[next]
  if(points.length<count)points.push(p)
  else next=(next+1)%count
  p.age=0;p.phase=tau*random()
  if(seed)p.pos.fromArray(seed)
  else{
   p.pos.fromArray(middle)
   p.pos.x+=(random()-.5)*extent[0]
   p.pos[side]+=(random()-.5)*extent[side==='y'?1:2]
   p.pos[up]+=sign*.5*extent[up==='z'?2:1]
  }
  p.pos.applyMatrix4(o.matrixWorld).multiplyScalar(unit)
  const a=tau*random(),c=1-cone*random(),s=Math.sqrt(1-c*c)
  p.vel.x=s*Math.cos(a);p.vel[side]=s*Math.sin(a);p.vel[up]=sign*c
  p.vel.multiplyScalar(speed).applyQuaternion(rotation)
 }
 function reset(){
  rng=731;budget=0;next=0
  while(points.length)pool.push(points.pop())
  update()
  if(seeds)for(const seed of seeds)spawn(seed)
 }
 function step(dt,time,world){
  if(rate){
   // Constant lifetime: retire the oldest particles before reusing storage.
   for(let i=points.length-1;i>=0;i--){
    if(points[i].age+dt<life)continue
    pool.push(points[i]);points[i]=points[points.length-1];points.pop()
   }
   budget+=dt*rate
   while(budget>=1-1e-10){spawn();budget--}
  }
  if(!points.length)return 0
  box.makeEmpty()
  const g=(doc.gravity??9.81/unit)*unit
  for(const p of points){
   const {pos,vel,prev}=p
   p.age+=dt
   prev.copy(pos);p.contact.set(0,0,0)
   if(smoke){
    // Buoyancy with entrainment drag and a coherent, slowly curling draft.
    const swirl=1.9*time+pos[up]*3.2+p.phase*.36
    const amplitude=.22+.025*spread
    vel.x+=dt*amplitude*(Math.sin(swirl)+.56*Math.cos(p.phase+4*p.age))
    vel[side]+=dt*amplitude*(Math.cos(swirl)+.56*Math.sin(p.phase-3*p.age))
    vel[up]+=dt*.16*g*(1-.65*p.age/life)
    vel.multiplyScalar(1/(1+dt*1.35))
   }else{
    vel[up]-=dt*g
    if(!water)vel.multiplyScalar(1/(1+dt*.11))
   }
   pos.addScaledVector(vel,dt)
   box.expandByPoint(prev);box.expandByPoint(pos)
  }
  const obstacles=world.near(box,d)
  if(fluid)fluid.neighbors(points)
  for(let iteration=0;iteration<(water?2:1);iteration++){
   if(fluid)fluid.relax(points)
   for(const p of points)collide(p,obstacles,up,radius,doc.ground!==false)
  }
  let contacts=0
  for(const {pos,prev,vel,contact,delta} of points){
   delta.subVectors(pos,prev).multiplyScalar(1/dt)
   if(contact.lengthSq()){
    contacts++
    contact.normalize()
    const impact=Math.max(0,-vel.dot(contact))
    const bounce=impact>.18?impact*(water?.04:smoke?0:.46):0
    delta.addScaledVector(contact,-delta.dot(contact)).multiplyScalar(water?.905:smoke?.99:.91)
    delta.addScaledVector(contact,bounce)
   }
   vel.copy(delta)
  }
  if(fluid)fluid.viscosity(points)
  return contacts
 }
 reset()
 return {o,config,diameter:d,points,reset,update,step}
}
