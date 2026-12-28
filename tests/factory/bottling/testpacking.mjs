import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Vector3,Box3,Triangle,Raycaster} from 'three'
import {buildPlant,views} from '../../../src/factory/factory.js'
import {applyAt} from '../../../src/scene/animation.js'
import {caseRoute} from '../../../src/factory/bottling/packaging.js'
import {processIndex,processData} from '../../../src/factory/process-panel.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin')),get=n=>doc.root.getObjectByName(n)
const cartons=Array.from({length:10},(_,i)=>get('Caja_en_proceso_'+i))
const near=(a,b,e=.0001)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b)
assert.ok(get('Empaquetadora_PACK')&&get('Formadora_de_cajas')&&get('Flejadora_doble'))
assert.equal(processIndex('strap'),20)

// Verify the actual A05 geometry, including the drop in the rear channel
// where the open cases cross from the transverse roller bed to the main one.
const transport=get('Transferencia_y_cinta')
transport.updateWorldMatrix(true,true)
for(const [name,count] of [['Entrada_lateral',19],['Encajonado',29],['Flejado',6],['Salida',25]]){
 const o=transport.getObjectByName('SimReady_A05_'+name)
 const {author,url,license}=o.userData.provenance
 assert.equal(author,'NVIDIA')
 assert.equal(license,'CC-BY-4.0')
 assert.match(url,/sm_warehouse_conveyorBelt_a05_01\.usda$/)
 const rollers=o.getObjectByName('Geo_steel')
 near(new Box3().setFromObject(rollers,true).max.z,1.0288,1e-6)
 assert.equal(rollers.geometry.index.count/3,count*400)
 assert.ok(o.getObjectByName('Geo_blue')&&o.getObjectByName('Geo_zinc'))
}
const corridors=[
 ['open case',[4.075,-.181,1.02899],[4.625,1.127,1.523]],
 ['closed case',[4.075,-.181,1.02899],[6.835,.181,1.353]],
 ...[5.396,5.724].map(x=>['32 mm strap slot '+x,[x-.015999,-.367,.84],[x+.015999,.367,1.05]])
].map(([label,a,b])=>[label,new Box3(new Vector3(...a),new Vector3(...b))])
const triangle=new Triangle(),vertices=[triangle.a,triangle.b,triangle.c]
transport.traverse(o=>{
 if(!o.isMesh)return
 const g=o.geometry,idx=g.index.array,pos=g.attributes.position
 for(let i=0;i<idx.length;i+=3){
  for(let j=0;j<3;j++)vertices[j].fromBufferAttribute(pos,idx[i+j]).applyMatrix4(o.matrixWorld)
  for(const [label,box] of corridors)
   assert.ok(!box.intersectsTriangle(triangle),label+' intersects '+o.parent.name+' / '+o.name)
 }
})

// Line of sight before cutting and after release. Both top spans and both
// front spans should be readable from the preset view, including the lower end.
const camera=new Vector3(...views[processIndex('strap')][1]),ray=new Raycaster()
for(const frame of [45,61]){
 doc.root.traverse(o=>{if(o.userData.keys?.length)applyAt(o,frame)})
 doc.root.updateMatrixWorld(true)
 const {x,z}=cartons[0].position
 for(const side of [-.164,.164])for(let i=0;i<=16;i++){
  for(const target of [new Vector3(x+side,-.18,z+.006+.0195*i),new Vector3(x+side,-.176+.022*i,z+.322)]){
   ray.set(camera,target.sub(camera).normalize())
   const hit=ray.intersectObject(doc.root,true)[0]?.object
   assert.equal(hit?.name,'Geo_strapPET','Band hidden by '+hit?.parent.name+' at frame '+frame)
  }
 }
}
console.log('NVIDIA A05 01 · 79 rollers · two 32 mm slots · carton clearances and strap visibility OK')
const p=new Vector3()
let min=6,max=0
for(let f=0;f<=1200;f+=.25){
 const active=[]
 const state=processData(doc,f,'pack')
 min=Math.min(min,state.stock);max=Math.max(max,state.stock)
 assert.ok(state.stock>=0&&state.stock<=6)
 for(const [k,o] of cartons.entries()){
  applyAt(o,f)
  const c=k-1,t=f-c*150
  if(o.scale.x<.99)continue
  assert.ok(t>=-15&&t<=236)
  const [x,y,z]=o.position.toArray()
  assert.ok(o.position.distanceTo(new Vector3(...caseRoute(f,c)))<.0017)
  const b=new Box3(new Vector3(x-.274,y-.1785,z),new Vector3(x+.274,y+.1785,z+.319))
  assert.ok(active.every(a=>!a.intersectsBox(b)),'Overlap at '+f)
  active.push(b)
  if(t>=18&&t<=138){near(x,4.35);near(y,0)}
  if(t>=164&&t<=211)near(x,5.56)
  const straps=o.getObjectByName('Flejes_PET')
  applyAt(straps,f)
  assert.equal(straps.scale.x>.99,t>=199)
  if(t>=211)assert.ok(z-.0014>=1.02899)
  for(const a of o.children.filter(a=>a.name.startsWith('Solapa_'))){
   applyAt(a,f)
   const minor=a.name.includes('corta')
   if(t<=(minor?121:129))near(a.quaternion.w,1)
   if(t>=(minor?128:137)){
    near(a.quaternion.w,Math.SQRT1_2)
    a.localToWorld(p.set(0,0,minor?.167:.1761))
    near(p.z-z,minor?.311:.317)
    near(minor?Math.abs(p.x-x):Math.abs(p.y-y),minor?.105:.0004)
   }
  }
 }
}
for(let c=0;c<8;c++){
 const f=c*150+116,box=cartons[c+1]
 applyAt(box,f)
 const [[x,y,z]]=[box.position.toArray()]
 const rows=[get('Trio_'+(32-c*2)),get('Trio_'+(31-c*2))]
 const payload=[]
 for(const row of rows){
  applyAt(row,f)
  for(const pet of row.children){
   if(pet.userData.keys)applyAt(pet,f)
   const q=pet.getWorldPosition(new Vector3())
   near(q.z,z+.005)
   assert.ok(Math.abs(q.x-x)+.0601<.27&&Math.abs(q.y-y)+.0601<.1745)
   assert.ok(q.z+.3003<z+.309)
   assert.ok(payload.every(a=>q.distanceTo(a)>.12))
   payload.push(q)
  }
 }
 assert.equal(payload.length,6)
 assert.equal(doc.pack.at(f).bottles,6)
 assert.equal(doc.pack.at(f+22).flaps,1)
}
assert.equal(doc.pack.at(1200).stock,doc.pack.at(0).stock)
console.log('Cases checked at ¼ frame · 8 × 6 PET · two-stage closing · contact clearance · buffer',min,'–',max)
