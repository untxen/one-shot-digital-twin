import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {buildPlant} from '../../src/factory/factory.js'
import {applyAt} from '../../src/scene/animation.js'
import {curtainPresets} from '../../src/physics/curtain.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin')),c=doc.curtain
const bot=doc.root.getObjectByName('MiR_100_01')
assert.equal(c.meshes.length,9)
assert.equal(c.root.parent.name,'02_Logistica')
assert.ok(c.meshes.every(m=>m.geometry.index&&m.userData.flexible))
const pos=m=>m.geometry.attributes.position
const mid=c.meshes[4],tip=()=>pos(mid).getX(pos(mid).count-4)
const frame=(n,dt=1/24)=>{applyAt(bot,n);c.step(dt);return c.read()}
const start=()=>{applyAt(bot,0);c.reset()}

// Inspect the whole ribbon between simulation nodes, including the turns
// around the bumper, projecting cargo tray and cartons on top.
function geometry(){
 const cx=bot.position.x-c.root.position.x
 for(const mesh of c.meshes){
  const y=Math.abs(mesh.position.y),p=pos(mesh)
  assert.ok(Math.abs(p.getX(0)+p.getX(2))<1e-6&&Math.abs(p.getZ(0)-2.288)<1e-5)
  for(let j=4;j<p.count;j+=4){
   const x=p.getX(j),z=p.getZ(j),dx=x-p.getX(j-4),dz=z-p.getZ(j-4)
   assert.ok(Number.isFinite(x+z)&&z>.016&&Math.hypot(dx,dz)<.116)
   for(const t of [0,.25,.5,.75]){
    const u=Math.abs(x-t*dx-cx),h=z-t*dz
    if(y<.37)assert.ok(h>.354||u>.449,'Chassis intersection')
    if(y<.33)assert.ok(h>.377||u>.379,'Deck intersection')
    if(y<.283)assert.ok(h>.934||u>.315,'Carton intersection')
   }
  }
 }
}
const result=[]
for(const material of ['pvc','fabric']){
 start()
 const cfg=c.configure({material})
 for(const [k,v] of Object.entries(curtainPresets[material]))assert.equal(cfg[k],v)
 let out=0,back=0,peak=0,rebound=0
 for(let i=1;i<=600;i++){
  const {contacts,deflection}=frame(i)
  if(i<70)assert.equal(deflection,0)
  if(i===320)assert.ok(deflection<.025)
  if(i>75&&i<160||i>450&&i<528)geometry()
  if(contacts){
   peak=Math.max(peak,contacts)
   if(i<300)out=Math.max(out,tip())
   else back=Math.min(back,tip())
  }
  if(i>145&&i<250)rebound=Math.max(rebound,-tip())
 }
 assert.equal(peak,5)
 assert.ok(out>1&&back< -1&&rebound>.2)
 result.push(rebound)
}
assert.ok(Math.abs(result[0]-result[1])>.1)
for(const dt of [1/60,1/12,1/3]){
 start();c.configure({material:'pvc'})
 let peak=0
 for(let i=1;i*dt<=7;i++)peak=Math.max(peak,frame(i*dt*24,dt).deflection)
 assert.ok(peak>1.3&&peak<1.9)
}
start()
frame(100,0)
assert.ok(c.read().contacts>0);geometry()
const cfg={color:'#117799',opacity:.72,stiffness:.92,elasticity:.09,damping:.73,thickness:5}
const state=c.configure(cfg)
for(const [k,v] of Object.entries(cfg))assert.equal(state[k],v)
assert.equal(mid.material.color.getHexString(),'117799')
assert.ok(Math.abs(pos(mid).getX(0)-pos(mid).getX(2)-.005)<1e-6)
for(const p of [{material:'steel'},{thickness:0},{damping:NaN},{elasticity:1.1},{color:'red'},{bad:true}]){
 assert.throws(()=>c.configure(p))
 assert.deepEqual(c.read(),state)
}
c.configure({enabled:false})
assert.ok(c.meshes.every(m=>!m.visible))
assert.equal(frame(110).contacts,0)
c.configure({enabled:true})
assert.ok(c.meshes.every(m=>m.visible))
start()
assert.equal(c.step(1/24),false)
console.log('MiR curtain · PVC and fabric · both directions · 5 of 9 strips · rebound (m)',result.map(v=>v.toFixed(3)))
