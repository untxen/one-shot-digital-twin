import assert from 'node:assert/strict'
import {Group} from 'three'
import {tankRoute} from '../../../src/physics/experiments.js'
import {solveTank} from '../../../src/physics/fluids/wave-tank.js'
import {sprayFX} from '../../../src/physics/fluids/spray-fx.js'

const pos=m=>m.geometry.getAttribute('position')
const freeze=sys=>sys.meshes.map(m=>pos(m).array.slice())
const radius=.236
function activity(system){
 const [film,ribbon,air]=system.meshes.map(pos)
 let rise=0,foam=0,bubbles=0
 for(let i=0;i<film.count-3;i+=3)rise=Math.max(rise,film.getZ(i+2)-film.getZ(i))
 for(let i=0;i<ribbon.count-2;i+=2){
  if(Math.hypot(ribbon.getX(i)-ribbon.getX(i+1),ribbon.getY(i)-ribbon.getY(i+1))>.0005)foam++
 }
 for(let i=0;i<air.count;i+=8)if(air.getZ(i+6)-air.getZ(i+7)>.0005)bubbles++
 return {rise,foam,bubbles}
}

// Local impulse confined to one side of the tank. The opposite side must
// remain quiet, and trapped air must rise after the uprush has subsided.
const rest=.062/(Math.PI*radius**2)
const pulse={sample:(t,x)=>rest+Math.max(0,1-Math.abs(t-13)/3)*Math.max(0,x-.165)}
const sys=sprayFX(new Group(),pulse)
const none={rise:0,foam:0,bubbles:0}
assert.deepEqual(activity(sys),none)
sys.setFrame(13)
const hit=activity(sys)
assert.ok(hit.rise>.004&&hit.foam>0)
const lip=pos(sys.meshes[0])
for(let i=0;i<lip.count;i+=3)if(lip.getX(i)<0)assert.equal(lip.getZ(i),lip.getZ(i+2))
const air=pos(sys.meshes[2])
let rising=0
for(let f=17;f<=34;f++){
 sys.setFrame(f)
 const z=air.array.slice()
 sys.setFrame(f+.25)
 for(let j=0;j<air.count;j+=8){
  const k=j*3
  if(air.getZ(j+6)-air.getZ(j+7)<.00075||z[k+20]-z[k+23]<.00075)continue
  if(air.getZ(j)>z[k+2]+.0001)rising++
 }
}
assert.ok(rising>0)
sys.setFrame(67)
assert.deepEqual(activity(sys),none)

const fluid=solveTank(tankRoute)
const fx=sprayFX(new Group(),fluid)
assert.equal(fx.meshes.length,3)
assert.ok(fx.meshes.reduce((n,m)=>n+pos(m).count,0)<=1000)
for(const m of fx.meshes){
 assert.ok(m.userData.liquid&&m.material.isMeshStandardMaterial)
 for(const i of m.geometry.index.array)assert.ok(i<pos(m).count)
}
const t0=performance.now()
let peakBubbles=0,peakFoam=0,peakRise=0
for(let k=0;k<960;k++){
 const frame=k/4
 fx.setFrame(frame)
 const {rise,foam,bubbles}=activity(fx)
 peakRise=Math.max(peakRise,rise)
 peakFoam=Math.max(peakFoam,foam)
 peakBubbles=Math.max(peakBubbles,bubbles)
 for(const m of fx.meshes){
  const p=pos(m)
  for(let i=0;i<p.count;i++){
   assert.ok(p.getX(i)**2+p.getY(i)**2<radius**2)
   assert.ok(p.getZ(i)>.062&&p.getZ(i)<.543)
  }
  assert.ok(m.geometry.getAttribute('normal').array.every(Number.isFinite))
 }
}
assert.ok(peakRise>.006&&peakRise<.05)
assert.ok(peakFoam>12&&peakFoam<84)
assert.ok(peakBubbles>8)
// No air parcel can interpolate across the vessel when a slot is reused
// between samples in the exported 12 Hz USD clip.
fx.setFrame(0)
const cloud=pos(fx.meshes[2]),prev=cloud.array.slice()
for(let f=2;f<=240;f+=2){
 fx.setFrame(f)
 for(let i=0;i<cloud.count;i+=8){
  const k=3*i
  if(cloud.getZ(i+6)===cloud.getZ(i+7)&&prev[k+20]===prev[k+23])continue
  assert.ok(Math.hypot(cloud.getX(i)-prev[k],cloud.getY(i)-prev[k+1])<.05)
 }
 prev.set(cloud.array)
}
for(const frame of [0,74.125,85.5,120,199.75,239.75]){
 fx.setFrame(frame)
 const snapshot=freeze(fx)
 fx.setFrame(17)
 fx.setFrame(frame-240)
 assert.deepEqual(freeze(fx),snapshot)
}
console.log('MiR · 960 samples · peak film',Math.round(1000*peakRise),'mm · foam sectors',peakFoam,'· bubbles',peakBubbles,'· test',Math.round(performance.now()-t0),'ms')
