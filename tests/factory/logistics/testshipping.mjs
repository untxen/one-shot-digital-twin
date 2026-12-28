import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3,Raycaster,PerspectiveCamera} from 'three'
import {applyAt} from '../../../src/scene/animation.js'
import {buildPlant} from '../../../src/factory/factory.js'
import {barcode128,shippingLabel} from '../../../src/factory/logistics/shipping.js'
import {liters} from '../../../src/physics/fluids/pouring.js'
import {generate,packageUSD} from '../../../src/openusd/write.js'
import {wallTrial} from '../../../src/physics/walls.js'

// Independently checked against ReportLab's Code 128 encoder in set C.
const reference='2112321223122221222221222221222232112331112'
assert.deepEqual(barcode128('07010101'),{words:[105,7,1,1,1,18,106],widths:reference})
assert.throws(()=>barcode128('0701/01'))
assert.throws(()=>barcode128(7010101))
const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
const labels=[],counts=new Map(),get=name=>doc.root.getObjectByName(name)
doc.root.traverse(o=>{
 for(const label of o.userData.shipping||[]){
  labels.push(label)
  counts.set(label.code,(counts.get(label.code)||0)+1)
  const {words,widths}=barcode128(label.code)
  assert.equal(words[5],(105+words[1]+2*words[2]+3*words[3]+4*words[4])%103)
  assert.equal([...widths].reduce((sum,n)=>sum+Number(n),0),79)
  assert.equal(widths.length,43)
 }
})
assert.equal(labels.length,192)
const dupes=[...counts].filter(([,n])=>n>1)
assert.deepEqual(dupes,[['07010008',2],['07010101',2],['07010102',2]])
for(const [i,name] of ['Paquete_R02_Paletizado_3','Paquete_R03_Descarga_4','Paquete_R02_Paletizado_4'].entries()){
 const lot=get('Caja_en_proceso_'+i).userData.shipping[0]
 assert.deepEqual(lot,get(name).userData.shipping[0])
 assert.deepEqual(lot.dimensions,[548,357,319])
 assert.equal(lot.article,'6X PET / '+Math.round(liters*1000)+' ML')
}
assert.equal(get('Cargas_del_rack').userData.shipping.length,96)
assert.equal(new Set(get('Cargas_del_rack').userData.shipping.map(l=>l.station)).size,8)
// Collect the cost of the same label geometry independently of the rest of
// the plant. All three groups are folded into existing material batches.
let triangles=0
for(const label of labels){
 const owner={name:'Caja',userData:{}}
 const [w,d,h]=label.dimensions.map(m=>m*.001)
 const [a,b]=label.code.match(/.{4}/g).map(Number)
 if(a===701)owner.name='Caja_en_proceso_'+b%100
 if(a===702)owner.name='Cargas_del_rack'
 if(a===703)owner.name=label.station.replace('EXP ','Expedicion_')
 if(a===704)owner.parent={name:'Carga_'+label.station}
 if(a===705)owner.name='Carga_MiR'
 if(a===706)owner.name='Bulto_1'
 const options={x:0,y:0,z:0,w,d,h,serial:a===701?b%100:b,process:a===701,brand:label.article.includes('PET')}
 shippingLabel({put(g,k,x,y,z,sx,sy){
  triangles+=g.index.count/3
  assert.ok(['ink','label'].includes(k))
  const {position,normal}=g.attributes
  assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite))
  assert.ok(y< -d/2&&y> -d/2-.003)
  for(let i=0;i<position.count;i++){
   const X=x+position.getX(i)*sx,Z=z+position.getY(i)*sy
   assert.ok(X>0&&X<w/2&&Z>0&&Z<h)
   if(w===.548)assert.ok(X<.157&&X>.03)
  }
 }},owner,options)
}
assert.ok(triangles<=100000,'Triangle budget exceeded, '+triangles)
const target=get('Paquete_R03_Descarga_4'),camera=new PerspectiveCamera(31,1.35,.04,350)
doc.root.traverse(o=>{if(o.userData.keys?.length)applyAt(o,1020)})
doc.root.updateMatrixWorld(true)
camera.position.set(10.115,-.853,1.336);camera.up.set(0,0,1);camera.lookAt(9.958,-.173,1.2)
camera.updateMatrixWorld(true)
const ray=new Raycaster()
const hit=(u,v)=>{
 const aim=target.localToWorld(new Vector3(.035+u*.001,-.18057,-.319*.45+(.074-v*.001)))
 const clip=aim.clone().project(camera)
 assert.ok(Math.max(Math.abs(clip.x),Math.abs(clip.y))<1)
 ray.set(camera.position,aim.clone().sub(camera.position).normalize())
 ray.far=aim.distanceTo(camera.position)+.002
 const front=ray.intersectObject(doc.root,true)[0]
 assert.equal(front?.object.parent.name,target.name,'Label blocked at '+u+','+v+' by '+front?.object?.parent?.name)
 return front.object.name
}
for(const u of [1,56,111])for(const v of [1,74,147])hit(u,v)
// Sample the rendered bar and space widths at every module centre, including
// the required unprinted quiet zones. This also catches a backwards label.
const expected='0'.repeat(10)+[...reference].map((n,i)=>String(1-i%2).repeat(Number(n))).join('')+'0'.repeat(10)
for(let i=0;i<expected.length;i++)assert.equal(hit(7+i,102),expected[i]==='0'?'Geo_label':'Geo_ink')
const specimen=target.clone()
specimen.userData={};specimen.position.set(0,0,0)
const root=doc.root.clone(false);root.add(specimen)
const text=generate({root,axis:'Z',start:0,end:1,unit:1,fps:24,gravity:9.81})
assert.ok(text.includes('Geo_ink')&&text.includes('Geo_label')&&!text.includes('NaN'))
assert.ok(packageUSD('prueba.usda',text,{}).length>1000)
console.log('Etiquetas ·',labels.length,'impresiones,',counts.size,'referencias, 3 pares FIFO, 99 módulos visibles, USDZ,',triangles,'triángulos')

// Each lane uses Bulto_1 and Bulto_2 as templates. Their other artwork and
// geometry must remain unchanged after replacing the ink on the copies.
const originals=[1,2].map(n=>get('Bulto_'+n).getObjectByName('Geo_ink').geometry)
const oldIndices=originals.map(g=>g.index.array.slice())
const trial=await wallTrial(doc),wallCodes=new Set()
try{
 for(const [i,lane] of trial.root.children.entries()){
  const boxes=lane.children.filter(o=>o.name.includes('_Caja_'))
  assert.equal(boxes.length,12)
  for(const [k,o] of boxes.entries()){
   const label=o.userData.shipping[0]
   assert.equal(label.article,[1,5,35][i]+' KG')
   assert.equal(label.article,o.userData.body.mass+' KG')
   assert.equal(label.station,'M0'+(i+1))
   assert.equal(label.detail,'FILA 0'+(Math.floor(k/3)+1)+' / COL 0'+(k%3+1))
   wallCodes.add(label.code)
   const ink=o.getObjectByName('Geo_ink')
   assert.ok(!originals.includes(ink.geometry))
   assert.ok(ink.geometry.attributes.position.array.every(Number.isFinite))
   // Read the actual ink on the front, then verify the mass stencil on
   // the narrow end is exposed to the approaching mobile robot.
   const {left,y,bottom,scale}=o.userData.shippingStamp
   const bars=[...barcode128(label.code).widths].map((n,j)=>String(1-j%2).repeat(Number(n))).join('')
   ray.far=.01
   for(let j=0;j<79;j++){
    const eye=o.localToWorld(new Vector3(left+(17+j)*scale,y-.005,bottom+46*scale))
    ray.set(eye,new Vector3(0,1,0))
    const hit=ray.intersectObject(o,true)[0]
    assert.equal(hit?.object.name,bars[j]==='1'?'Geo_ink':'Geo_label')
   }
   ray.set(o.localToWorld(new Vector3(-.171,-.025,-.0385)),new Vector3(1,0,0))
   assert.equal(ray.intersectObject(o,true)[0]?.object,ink)
  }
 }
 assert.equal(wallCodes.size,36)
}finally{trial.stop()}
for(const [i,g] of originals.entries())assert.deepEqual(g.index.array,oldIndices[i])
console.log('Impacto · 36 etiquetas distintas, 1/5/35 kg según el cuerpo rígido, muro, fila y columna, impresión frontal y lateral verificadas')
