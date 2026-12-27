import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Triangle,Vector3} from 'three'
import {buildPlant} from './src/factory.js'
import {bottlePose,lineStatus} from './src/bottling.js'
import {applyAt} from './src/animation.js'

const doc=buildPlant(readFileSync('src/plant.bin')),root=doc.root
const get=n=>root.getObjectByName(n)
const source=get('Envases_en_transito'),groups=source.children
const press=get('Cabezales_taponado'),loads=[]
root.traverse(o=>{if(/^(Paquete_R0[23]_|Cartones_lote_|Preformas_lote_)/.test(o.name))loads.push(o)})
assert.equal(loads.length,24)
const check=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,'Expected '+a+' ≈ '+b)
assert.ok(get('Sopladora_PET')&&get('Empaquetadora_PACK')&&get('Cinta_envases_indexada'))
assert.ok(!get('Carrusel_01')&&!get('Carrusel_02'))
assert.equal(groups.length,31)
root.updateMatrixWorld(true)

// Actual triangle / swept-box tests catch even rails which are not colliders.
// The return path and the carton former are tested in the assembled factory.
const clearances=[
 ['PET',[-12.72,-.0601,1.0201],[3.86,.0601,1.3202]],
 ['Carton blank',[4.067,.421,1.26001],[4.633,2.14,1.278]],
 ['Packed case',[3.976,-.1785,1.029],[5.53,.1785,1.348]]
]
const triangle=new Triangle(),vertices=[triangle.a,triangle.b,triangle.c]
for(const [what,a,b] of clearances){
 const swept=new Box3(new Vector3(...a),new Vector3(...b))
 root.traverse(o=>{
  if(!o.isMesh||!swept.intersectsBox(new Box3().setFromObject(o)))return
  for(let p=o;p;p=p.parent)if(p.userData.keys?.length)return
  const g=o.geometry,idx=g.index.array,pos=g.attributes.position
  for(let i=0;i<idx.length;i+=3){
   for(let j=0;j<3;j++)vertices[j].fromBufferAttribute(pos,idx[i+j]).applyMatrix4(o.matrixWorld)
   assert.ok(!swept.intersectsTriangle(triangle),what+' crosses '+o.parent.name+' / '+o.name)
  }
 })
}

let shots=0,lastCount=0
const previous=new Map(),moving=[press],tools=[-.328,0,.328]
source.traverse(o=>{if(o.userData.keys?.length)moving.push(o)})
const bottles=groups.map(g=>tools.map((d,j)=>g.getObjectByName('PET_'+(j+1))))
for(let f=0;f<=doc.end;f++){
 for(const o of moving)applyAt(o,f)
 const round=Math.min(15,Math.floor(f/75)),t=f-round*75
 const info=lineStatus(f),centres=[],reached=[]
 assert.equal(info.cycle,round+1)
 assert.ok(info.bottles>=lastCount&&info.bottles<=48)
 lastCount=info.bottles
 if(info.jet)assert.equal(info.speed,0)
 let active=0
 for(const [index,g] of groups.entries()){
  const i=index-15,station=i+round
  const x=g.position.x
  if(previous.has(g))assert.ok(x>=previous.get(g)-1e-5,'Envelope moved backwards')
  previous.set(g,x)
  check(x,bottlePose(i,1,f).x,.004)
  if(g.scale.x<.99){
   assert.ok(x< -11.88||x>3.32,'Visible path discontinuity')
   continue
  }
  for(const [j,m] of bottles[index].entries()){
   const p=m.position.x+x
   check(p,x+tools[j])
   centres.push(p)
   const jet=m.getObjectByName('Chorro')
   if(jet?.scale.x>1e-4){
    check(p,-3.444+tools[j])
    assert.equal(station,9)
    assert.ok(info.jet>0)
    check(jet.position.z+jet.scale.z,.485)
    active++;reached.push(p)
   }
   const water=m.getObjectByName('Agua'),wave=m.getObjectByName('Ola')
   if(station===9){
    // The exported wave keys use a local 1.15 mm reduction tolerance.
    check(water.scale.z+wave.scale.z,.269*info.fill,.001153)
   }
   const cap=m.getObjectByName('Tapon'),label=m.getObjectByName('Etiqueta')
   if(station<11)assert.ok(!cap||cap.scale.x<.0001)
   if(station>11||station===11&&t>=24){
    check(cap.position.z,.427)
    check(cap.scale.z,1)
    check(g.position.z+m.scale.z*(cap.position.z+.028),1.3203)
   }else if(station===11&&t>3){
    check(m.scale.z*(cap.position.z+.028*cap.scale.z-.455),press.position.z)
   }
   if(station<13)assert.ok(!label||label.scale.x<.0001)
   if(station>13||station===13&&t>=36){
    check(label.position.z,.1865)
    check(label.scale.z,1)
   }
  }
 }
 assert.equal(active,info.jet?3:0)
 if(t===23){assert.equal(reached.length,3);shots+=3}
 centres.sort((a,b)=>a-b)
 for(let j=1;j<centres.length;j++)assert.ok(centres[j]-centres[j-1]>.32,'Bottle collision at '+f)
 const footprint=new Box3(new Vector3(centres[0]-.058,-.06,1.02),new Vector3(centres.at(-1)+.058,.06,1.3203))
 const packed=[]
 for(const o of loads){
  applyAt(o,f)
  if(o.scale.x<.001)continue
  o.updateWorldMatrix(true,false)
  const {half,offset}=o.userData.body
  const bounds=new Box3().setFromCenterAndSize(new Vector3(...offset),new Vector3(...half).multiplyScalar(2)).applyMatrix4(o.matrixWorld)
  assert.ok(!bounds.intersectsBox(footprint),'Load crosses bottle path at '+f+' '+o.name)
  if(o.name.startsWith('Paquete_')&&o.position.x<6)packed.push(bounds)
 }
 for(let i=0;i<packed.length;i++)for(let j=i+1;j<packed.length;j++){
  assert.ok(!packed[i].intersectsBox(packed[j]),'Outfeed cases overlap at '+f)
 }
}
assert.equal(shots,48)
assert.equal(lastCount,shots)
console.log('PET indexing · 48 fills, 3 nozzles, 16 batches, cap registration, label timing and 3 swept corridors OK')
