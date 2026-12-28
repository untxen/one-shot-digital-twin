import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {buildPlant} from '../../../src/factory/factory.js'
import {applyAt} from '../../../src/scene/animation.js'
import {SoftwareViewer} from '../../../src/rendering/software.js'
import {generate} from '../../../src/openusd/write.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin')),root=doc.root
const bench=root.getObjectByName('SimReady_Muestras')
const samples=bench.children.filter(o=>o.userData.qaSample)
assert.equal(samples.length,12)
const ref=samples[10],lid=ref.getObjectByName('Tapon'),label=ref.getObjectByName('Etiqueta')
const plastic=ref.getObjectByName('Envase_PET')
const shapes=['Envase_PET','Tapon','Etiqueta','Banda_NOVA']
const shared=Object.fromEntries(shapes.map(k=>[k,ref.getObjectByName(k).geometry]))
const check=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-6,value+' vs '+expected)
let triangles=0
for(const [name,g] of Object.entries(shared)){
 const position=g.attributes.position
 assert.ok(position.array.every(Number.isFinite))
 assert.ok(g.attributes.normal.array.every(Number.isFinite))
 const vertex=i=>new T.Vector3().fromBufferAttribute(position,g.index.getX(i))
 for(let i=0;i<g.index.count;i+=3){
  const tri=new T.Triangle(vertex(i),vertex(i+1),vertex(i+2))
  assert.ok(tri.getArea()>1e-12,name+' · Cara degenerada')
  triangles++
 }
}
assert.ok(triangles<1800)
const cap=lid.geometry.attributes.position
let peaks=0
for(let i=0;i<cap.count;i++){
 const x=cap.getX(i),y=cap.getY(i),z=cap.getZ(i)
 if(Math.abs(z-.0029)<1e-6&&Math.hypot(x,y)>.0449)peaks++
}
assert.equal(peaks,36)
for(const [i,o] of samples.entries()){
 assert.equal(o.name,'Muestra_QA_'+String(i+1).padStart(2,'0'))
 assert.match(o.userData.provenance.url,/sodaBottle/)
 assert.equal(o.getObjectByName('Agua').material.userData.bottleOptics,'body')
 assert.equal(o.getObjectByName('Envase_PET').material.userData.bottleOptics,'pet')
 const bounds=new T.Box3().setFromObject(o,true)
 const z=o.getWorldPosition(new T.Vector3()).z
 check(bounds.min.z,z);check(bounds.max.z-z,.3003)
 assert.ok(bounds.max.x-bounds.min.x<.117)
}
const all=[]
root.getObjectByName('Envases_en_transito').traverse(o=>{if(/^PET_[123]$/.test(o.name))all.push(o)})
assert.equal(all.length,96)
for(const parent of [...all,...samples])for(const name of shapes){
 const m=parent.getObjectByName(name)
 if(m)assert.equal(m.geometry,shared[name])
}
check(lid.position.z,.427)
check(label.position.z,.1865)
assert.equal(root.getObjectByName('Lectura_QA').parent.name,'Balanza_QA_07')
const capper=root.getObjectByName('Trio_27').getObjectByName('Tapon')
let spin=0,previous
for(let f=18;f<=24;f+=.125){
 applyAt(capper,f)
 const q=capper.quaternion
 if(previous){
  const delta=previous.invert().multiply(q)
  assert.ok(delta.z<1e-8,'El cabezal debe apretar en sentido horario')
  spin+=2*Math.atan2(delta.z,delta.w)
 }
 previous=q.clone()
}
check(spin,-2*Math.PI)
check(capper.position.z,.427)

// Render a real transparent PET in the interactive software renderer. Its
// shoulder must remain visible between the opaque cap and the water level.
const scene=new T.Scene(),camera=new T.OrthographicCamera(-.18,.18,.18,-.18,.04,5)
scene.add(ref)
ref.position.set(0,0,0);scene.environmentIntensity=.7
camera.position.set(0,-1,.15);camera.up.set(0,0,1);camera.lookAt(0,0,.15)
const sun=new T.DirectionalLight('#ffffff',1.8)
sun.position.set(1,-1,2)
const view={grid:{visible:false},root:ref,key:sun,fill:{visible:false},rim:{visible:false},lighting:{units:new Map()}}
const pixels={data:new Uint8ClampedArray(360*360*4)}
const ctx={clearRect(){pixels.data.fill(0)},getImageData(){return pixels},putImageData(){}}
const renderer={view,ctx,domElement:{width:360,height:360},cache:new WeakMap(),toneMappingExposure:1}
const render=()=>SoftwareViewer.prototype.render.call(renderer,scene,camera)
const alpha=z=>pixels.data[((329-z)*360+180)*4+3]
render()
assert.ok(alpha(222)>20&&alpha(222)<180,'Hombro translúcido')
assert.equal(alpha(286),255,'Tapa')
assert.equal(alpha(122),255,'Etiqueta')
assert.equal(alpha(59),255,'Agua')
plastic.visible=false
render()
assert.equal(alpha(222),0)
plastic.visible=true
const usda=generate({...doc,root:scene,factory:false},false,true)
assert.match(usda,/Banda_NOVA/)
assert.match(usda,/Cierre_HDPE_estriado/)
assert.match(usda,/sodaBottle/)
assert.doesNotMatch(usda,/NaN|Infinity|undefined/)
console.log('PET · 96 envases y 12 muestras, 36 estrías,',triangles,'triángulos compartidos, cuello en CPU y USD OK')
