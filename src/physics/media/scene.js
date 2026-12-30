import * as T from 'three'
import {mediaConfig} from './config.js'
import {contacts} from './contacts.js'
import {emitter} from './emitter.js'
import {renderer} from './render.js'

// A regular editable USD mesh, also used to preview the initial volume.
export function createMedium(type,doc){
 const config=mediaConfig({type})
 if(!config)throw new TypeError('Unknown medium')
 const water=type==='water'
 const geometry=water?new T.BoxGeometry(.48,.36,.32):new T.CylinderGeometry(.105,.15,.24,40)
 if((doc.axis==='Z')!==water)geometry.rotateX(Math.PI/2)
 const mat=new T.MeshStandardMaterial({color:config.color,transparent:true,opacity:water?.63:.81,
  roughness:water?.14:.43,metalness:water?.18:.06})
 const o=new T.Mesh(geometry,mat)
 o.name=type[0].toUpperCase()+type.slice(1)
 o.userData={kind:'Mesh',medium:config}
 o.scale.setScalar(1/doc.unit)
 o.position[doc.axis.toLowerCase()]=(water?.95:.14)/doc.unit
 return o
}

function visible(o){
 for(let p=o;p;p=p.parent)if(!p.visible||p!==o&&p.userData.medium)return false
 return true
}

// Ephemeral geometry is a sibling of doc.root, never authored into the stage.
export function simulateMedia(doc,map,scene,{software=false}={}){
 const sources=[]
 for(const o of map.values()){
  if(!o.userData.medium||!visible(o))continue
  const config=mediaConfig(o.userData.medium)
  if(config)sources.push([o,config])
 }
 if(!sources.length)return null
 const root=new T.Group()
 root.name='Media';root.scale.setScalar(1/doc.unit)
 const stats={count:0,sources:sources.length,time:0,contacts:0}
 const systems=[]
 const world=contacts(doc,map)
 let stopped=false,acc=0,ticks=0
 const dt=1/120
 function draw(){
  stats.count=0;stats.time=ticks*dt
  for(const {system,render} of systems){render();stats.count+=system.points.length}
 }
 function stop(){
  if(stopped)return
  stopped=true
  for(const [o] of sources)o.visible=true
  root.removeFromParent()
  const materials=new Set()
  for(const mesh of root.children){
   mesh.geometry.dispose()
   if(mesh.isInstancedMesh)mesh.dispose()
   materials.add(mesh.material)
  }
  for(const m of materials)m.dispose()
  root.clear()
  systems.length=0
 }
 try{
  for(const [o,config] of sources){
   o.updateWorldMatrix(true,true)
   const system=emitter(o,config,doc)
   systems.push({system,render:renderer(root,system,software)})
   o.visible=false
  }
  scene.add(root);draw()
 }catch(error){stop();throw error}
 return {root,stats,stop,
  reset(){
   if(stopped)return
   ticks=acc=stats.contacts=0
   for(const {system} of systems)system.reset()
   draw()
  },
  step(seconds){
   if(stopped||!Number.isFinite(seconds)||seconds<=0)return false
   acc+=Math.min(.1,seconds)
   if(acc+1e-10<dt)return false
   world.update()
   for(const {system} of systems)system.update()
   while(acc+1e-10>=dt){
    for(const {system} of systems)stats.contacts+=system.step(dt,ticks*dt,world)
    ticks++;acc-=dt
   }
   draw()
   return true
  }
 }
}
