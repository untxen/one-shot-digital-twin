import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Vector3,Box3,Matrix3,Matrix4} from 'three'
import {OBB} from 'three/addons/math/OBB.js'
import {buildPlant} from './src/factory.js'
import {feeders} from './src/supply.js'
import {applyAt} from './src/animation.js'
import {tankRoute} from './src/experiments.js'

const doc=buildPlant(readFileSync('src/plant.bin'))
const get=name=>doc.root.getObjectByName(name)
const bounds=o=>new Box3().setFromObject(o,true)
assert.ok(!bounds(get('Vacios_01')).intersectsBox(bounds(get('Elevador_Preformas'))))
for(const id of ['R01','R04']){
 const s=feeders[id],name=id==='R01'?'Cartones':'Preformas'
 const arm=get(id==='R01'?'R01_Carga_FANUC_M710iC_50E':'R04_Preformas_FANUC_M710iC_50E')
 const pad=arm.getObjectByName('TCP')
 const load=Array.from({length:8},(_,i)=>get(name+'_lote_'+(i+1)))
 const lift=get('Elevador_'+name).getObjectByName('Plataforma')
 let max=0
 for(let f=0;f<doc.end;f++){
  const i=Math.floor(f/150),t=f%150,part=load[i]
  for(const o of arm.children)if(o.userData.keys)applyAt(o,f)
  for(const o of [...load,lift])applyAt(o,f)
  if(t===0){
   const base=part.position.clone()
   assert.ok(base.distanceTo(new Vector3(...s.source,s.top))<1e-5)
   assert.ok(Math.abs(load.at(-1).position.z-s.h-lift.position.z)<1e-5)
  }
  if(t<=100){
   const error=pad.getWorldPosition(new Vector3()).distanceTo(part.position)
   max=Math.max(max,error)
   if(id==='R01')assert.ok(part.position.y-s.d/2>.93,'Sweep enters case former at '+f)
   assert.ok(error<.002,id+' pickup error '+error+' at '+f)
   assert.ok(part.position.z>=Math.min(s.top,s.deck+s.h)-1e-6)
  }
  if(t===100)assert.ok(part.position.distanceTo(new Vector3(...s.target,s.deck+s.h))<1e-5)
  if(i<7)assert.ok(load[i+1].position.z+s.h<=part.position.z+1e-6||t>=90)
  if(t>108)assert.ok(Math.abs(part.position.z-s.deck-s.h)<1e-6)
 }
 console.log(name,'8 transfers · max error at TCP',Math.round(max*10000)/10,'mm')
}
const bots=[1,2,3].map(i=>get('MiR_100_0'+i))
let max=0
for(let f=0;f<=1200;f++){
 for(const bot of bots)applyAt(bot,f)
 const {x,y}=tankRoute(f),state=doc.tank.at(f)
 assert.ok(bots[1].position.distanceTo(new Vector3(x,y,0))<1e-6)
 assert.equal(state.litres,62);max=Math.max(max,state.angle)
 const vehicles=bots.map(o=>new OBB(o.position.clone(),new Vector3(.478,.326,.55),new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(o.quaternion))))
 for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)assert.ok(!vehicles[i].intersectsOBB(vehicles[j]),'MiR clearance '+f)
}
// Including wall run-up from the spatial wave model at peak braking.
assert.ok(max>25&&max<32)
console.log('MiR trajectories · 62 L free surface angle up to',max,'degrees')
