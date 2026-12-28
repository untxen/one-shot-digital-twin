import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ShaderLib,PerspectiveCamera} from 'three'
import {buildPlant} from '../../../src/factory/factory.js'
import {installPouring} from '../../../src/physics/fluids/pouring.js'
import {lineStatus} from '../../../src/factory/bottling/bottling.js'
import {captureBackground,disposeWaterBuffer} from '../../../src/physics/fluids/water-optics.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
const pour=doc.pouring||installPouring(doc.root)
const meshes=pour.meshes,counts=meshes.map(o=>o.geometry.attributes.position.count)
const drops=meshes.filter(o=>o.name==='Salpicaduras')
assert.equal(meshes.length,15)
assert.equal(drops.length,3)
for(const m of meshes)assert.ok(m.geometry.index&&m.geometry.index.count%3===0)
const check=(a,b,tol)=>assert.ok(Math.abs(a-b)<tol,'Expected '+a+' ≈ '+b)
function volume(m){
 const a=m.geometry.attributes.position,idx=m.geometry.index.array
 let height=0,area=0
 for(let j=0;j<idx.length;j+=3){
  const u=idx[j],v=idx[j+1],w=idx[j+2]
  const x=(a.getX(v)-a.getX(u))*(a.getY(w)-a.getY(u))-(a.getY(v)-a.getY(u))*(a.getX(w)-a.getX(u))
  height+=x*(a.getZ(u)+a.getZ(v)+a.getZ(w))/3
  area+=x
 }
 return height/area
}
let rebounds=0,disturbance=0,peak=0
for(let n=0;n<600;n++){
 const f=n/8,info=pour.setFrame(f)
 if(f<=3||f>=44)assert.equal(info.drops+info.bubbles+info.rippleMM,0)
 rebounds+=info.bounces
 peak=Math.max(peak,info.bubbles)
 disturbance=Math.max(disturbance,info.rippleMM)
 for(const [i,m] of meshes.entries()){
  const a=m.geometry.attributes.position
  assert.equal(a.count,counts[i])
  for(let j=0;j<a.count;j++){
   const h=a.getZ(j),r=Math.hypot(a.getX(j),a.getY(j))
   const clearance=h<.188?.054:h<.234?.054-(h-.188)*.66:.0198
   assert.ok(r<clearance)
   if(f>3&&f<44)assert.ok(h>=0&&h<=.31219)
  }
  if(m.name==='Ondas_concentricas'&&f>3&&f<44){
   check(volume(m),lineStatus(f).fill*.269*.66,1e-7)
  }
 }
}
assert.ok(rebounds>0&&disturbance>3&&peak>6)
function sample(f){
 pour.setFrame(f)
 return meshes.map(m=>m.geometry.attributes.position.array.slice())
}
const first=sample(19.25)
pour.setFrame(817)
assert.deepEqual(first,sample(19.25))
assert.deepEqual(first,sample(19.25+15*75))
assert.ok(pour.at(21).flowLps>1)
check(pour.at(43).litres,1.594,.003)
assert.deepEqual(first,meshes.map(m=>m.geometry.attributes.position.array))

// The equatorial vertices of an icosahedral drop follow a ballistic arc between
// emission and the first bounce. Check SI-unit acceleration at 192 Hz.
const rows=[]
for(let i=72;i<220;i++){
 pour.setFrame(i/8)
 const a=drops[0].geometry.attributes.position
 rows.push(Array.from({length:12},(_,k)=>a.getZ(k*12)))
}
let gravitational=0
for(let i=1;i<rows.length-1;i++)for(let j=0;j<12;j++){
 const z=rows[i][j]
 if(z>0&&Math.abs((rows[i-1][j]+rows[i+1][j]-2*z)*192**2+9.81)<.005)gravitational++
}
assert.ok(gravitational>520)

// The throat at the nozzle is thinner than the outlet. At impact, the
// stream spreads onto a crown attached to the moving surface.
pour.setFrame(20)
for(const m of meshes.filter(m=>m.name==='Chorro_libre')){
 const a=m.geometry.attributes.position
 const radius=i=>Array.from({length:12},(_,j)=>Math.hypot(a.getX(i*12+j),a.getY(i*12+j))).reduce((s,r)=>s+r)/12
 const outlet=a.count/12-1
 check(radius(outlet),.012*.66,1e-7)
 assert.ok(radius(outlet-2)<.94*radius(outlet))
 assert.ok(radius(0)>radius(3))
 const crest=m.parent.getObjectByName('Corona').geometry.attributes.position
 const wave=m.parent.getObjectByName('Ondas_concentricas').geometry.attributes.position
 for(let i=0;i<16;i++){
  check(crest.getZ(i),wave.getZ(17+i),1e-7)
  assert.ok(crest.getZ(32+i)>crest.getZ(i))
 }
}

// Exercise the actual standard-material injection points. A single capture
// feeds all optical materials, even across heads. Simulate a low-end renderer
// with refraction disabled on the next frame to test the fallback.
const materials=new Set()
doc.root.traverse(m=>{
 if(!m.material?.userData?.bottleOptics)return
 assert.equal(m.onBeforeRender,captureBackground)
 assert.ok(m.material.isMeshStandardMaterial&&m.material.transparent&&!m.material.depthWrite)
 materials.add(m.material)
})
assert.deepEqual(new Set([...materials].map(m=>m.userData.bottleOptics)),new Set(['wave','jet','crown','air','drop','pet','body']))
assert.equal(new Set([...materials].map(m=>m.customProgramCacheKey())).size,2)
let copies=0
const renderer={isWebGLRenderer:true,info:{render:{frame:1}},getRenderTarget:()=>null,
 getDrawingBufferSize:s=>s.set(640,480),copyFramebufferToTexture:t=>{copies++;assert.ok(t.isFramebufferTexture)}}
const shaders=[]
for(const m of materials){
 const s={vertexShader:ShaderLib.standard.vertexShader,fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}}
 m.onBeforeCompile(s,renderer)
 assert.match(s.fragmentShader,/bottleRay = refract/)
 assert.match(s.fragmentShader,/under = twinBend/)
 if(m.userData.bottleOptics==='body')assert.match(s.fragmentShader,/transmittance = exp/)
 if(m.userData.bottleOptics==='pet')assert.ok(m.opacity<.21)
 if(['air','drop'].includes(m.userData.bottleOptics))assert.ok(m.opacity<.65)
 shaders.push(s)
 assert.equal(s.uniforms.twinScene,shaders[0].uniforms.twinScene)
}
const camera=new PerspectiveCamera(38,1.4,.01,100)
camera.position.set(-3.44,-1,1.26)
camera.lookAt(-3.44,0,1.18)
camera.updateMatrixWorld()
doc.root.updateMatrixWorld(true)
const draw=()=>meshes.forEach(m=>m.onBeforeRender(renderer,null,camera,m.geometry,m.material))
draw()
assert.equal(copies,1)
for(const s of shaders)assert.equal(s.uniforms.twinReady.value,1)
renderer.twinRefraction=false
renderer.info.render.frame++
draw()
assert.equal(copies,1)
for(const s of shaders)assert.equal(s.uniforms.twinReady.value,0)
disposeWaterBuffer(renderer)
console.log('Pouring · 3 heads, 192 Hz waves, mean level, gravity, rebounds, bubbles, jet profile, containment, seeking and shared refraction OK')
