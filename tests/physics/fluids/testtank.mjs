import assert from 'node:assert/strict'
import * as T from 'three'
import {waterTank} from '../../../src/physics/fluids/water.js'
import {tankSurface} from '../../../src/physics/fluids/tank-surface.js'
import {tankRoute} from '../../../src/physics/experiments.js'
import {litreHeight} from '../../../src/physics/fluids/tank-hardware.js'
import {generate} from '../../../src/openusd/write.js'

const bot=new T.Group()
bot.name='MiR_100_02'
const tank=waterTank(bot,tankRoute,{solver:tankSurface})
const root=tank.root,base=.062,radius=.236,roof=.481
const staticParts=root.children.filter(o=>!tank.meshes.includes(o)&&o.isMesh)
const opaque=staticParts.filter(o=>!o.material.transparent)
const window=root.getObjectByName('Pared_de_la_cuba')
assert.equal(window.material.name,'Visor_policarbonato')
assert.equal(window.material.depthWrite,false)
assert.ok(window.material.opacity<.17)
assert.equal(staticParts.length,8)
let triangles=0
for(const o of staticParts){
 const g=o.geometry
 for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite),o.name)
 assert.equal(g.attributes.position.count,g.attributes.normal.count)
 assert.equal(g.attributes.uv.count,g.attributes.position.count)
 triangles+=g.index.count/3
}
assert.ok(triangles<26000)
const bounds=new T.Box3()
bot.updateMatrixWorld(true)
for(const mesh of staticParts)bounds.expandByObject(mesh)
assert.ok(Math.abs(bounds.min.z-.35399)<1e-6&&bounds.max.z<.96)
assert.ok(bounds.min.y>-.293&&bounds.max.y<.293)
assert.ok(bounds.min.x>-.448&&bounds.max.x<.448)

// Verify actual geometry, including the two 62 L orange lines and all
// graduations, against the wet diameter used by the liquid simulation.
const detail=root.getObjectByName('Escala_volumetrica').geometry.attributes.position
const stripe=root.getObjectByName('Bloqueo_de_valvula').geometry.attributes.position
// Ray-test the mounted thermometer after all material batches have merged.
// The nominal 20 °C pointer must be in front of the white enamel dial.
const angle=-Math.PI/4
const face=(x,r,z)=>root.localToWorld(new T.Vector3(x,-r,z+.277)
 .applyAxisAngle(new T.Vector3(0,0,1),angle))
for(const [x,z,material] of [[-.011,.011,'Bloqueo_de_valvula'],[.011,.011,'Escala_volumetrica']]){
 const eye=face(x,.45,z)
 const ray=new T.Raycaster(eye,face(x,.3,z).sub(eye).normalize())
 assert.equal(ray.intersectObjects(opaque,false)[0]?.object.material.name,material)
}
for(const angle of [Math.PI/6,-Math.PI/3]){
 const points=(a,r)=>{
  const out=[]
  for(let i=0;i<a.count;i++){
   const x=a.getX(i),y=a.getY(i)
   if(Math.abs(Math.hypot(x,y)-r)<1e-7&&Math.abs(Math.atan2(x,-y)-angle)<.112)out.push(a.getZ(i))
  }
  return out
 }
 const scale=points(detail,.2441),charge=points(stripe,.2442)
 const mid=(Math.min(...charge)+Math.max(...charge))*.5
 assert.ok(Math.abs((mid-base)*1000*Math.PI*radius**2-62)<.00001)
 for(let v=5;v<=78;v++){
  const h=litreHeight({base,radius},v)
  const half=v===62?.0015:v%10===0?.00115:v%5===0?.0009:.0005
  const zz=v===62?charge:scale
  for(const s of [-1,1])assert.ok(zz.some(z=>Math.abs(z-(h+s*half))<1e-6),v+' L')
 }
}

const surface=tank.meshes[0].geometry.attributes.position
const wall=tank.meshes[1].geometry.attributes.position
const point=new T.Vector3(),casts=new T.Raycaster(),counts=[]
const minRadius=.2365*Math.cos(Math.PI/112)
for(let f=0;f<=240;f++){
 tank.setFrame(f)
 for(let i=0;i<wall.count;i++){
  const v=point.fromBufferAttribute(wall,i)
  assert.ok(Math.hypot(v.x,v.y)<minRadius)
 }
 assert.ok(tank.at(f).crest/1000<roof)
 assert.ok(Math.abs(tank.at(f).integratedLitres-62)<.00005)
 if(f!==73&&f!==87)continue
 // Use the real zoom offset. The lower valve, vent and calibrated bars
 // must leave the moving surface legible in both of the demo close-ups.
 const eye=new T.Vector3(.475,-.804,.61+.748)
 bot.rotation.z=tankRoute(f).yaw
 bot.updateMatrixWorld(true)
 let visible=0,total=0
 for(let r=5;r<=20;r+=5)for(let k=0;k<88;k+=4){
  const v=point.fromBufferAttribute(surface,1+(r-1)*88+k).applyMatrix4(root.matrixWorld)
  casts.far=v.distanceTo(eye)
  casts.set(eye,v.sub(eye).normalize())
  if(!casts.intersectObjects(opaque,false).length)visible++
  total++
 }
 counts.push(Math.round(100*visible/total))
 assert.ok(visible/total>.60)
}
bot.rotation.z=0
root.remove(...tank.meshes)
const stage=new T.Group()
stage.add(bot)
const usd=generate({root:stage,axis:'Z',unit:1,start:0,end:1,fps:24,gravity:9.81})
assert.ok(!/NaN|Infinity/.test(usd))
for(const item of staticParts)assert.ok(usd.includes('def Mesh "'+item.name+'"'),item.name)
console.log('MiR vessel ·',triangles,'hardware triangles, two calibrated scales, 241 frames contained, visible surface samples (%)',counts,'and OpenUSD OK')
