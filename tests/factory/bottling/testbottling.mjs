import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Matrix4,Triangle,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildPlant} from '../../../src/factory/factory.js'
import {bottlePose,lineStatus} from '../../../src/factory/bottling/bottling.js'
import {applyAt} from '../../../src/scene/animation.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin')),root=doc.root
const get=n=>root.getObjectByName(n)
const source=get('Envases_en_transito'),groups=source.children
const press=get('Cabezales_taponado'),loads=[]
root.traverse(o=>{if(/^(Paquete_R0[23]_|Cartones_lote_|Preformas_lote_)/.test(o.name))loads.push(o)})
assert.equal(loads.length,24)
const check=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,'Expected '+a+' ≈ '+b)
assert.ok(get('Sopladora_PET')&&get('Portico_encajonado')&&get('Cinta_envases_indexada'))
assert.ok(!get('Carrusel_01')&&!get('Carrusel_02'))
assert.equal(groups.length,32)
root.updateMatrixWorld(true)

// Actual triangle / swept-box tests catch even rails which are not colliders.
// The return path and the carton former are tested in the assembled factory.
const clearances=[
 ['PET',[-12.72,-.0601,1.0201],[3.86,.0601,1.3202]],
 ['Carton blank',[4.067,1.041,1.26001],[4.633,2.14,1.278]],
 ['Packed case',[3.976,-.1785,1.029],[5.53,.1785,1.348]],
 ['Gripped row',[3.05,-.143,1.60],[4.582,.143,1.906]],
 ['Insertion',[4.12,-.143,1.034],[4.58,.143,1.906]]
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

let shots=0,lastCount=0,cases=0
const previous=new Map(),moving=[press],tools=[-.328,0,.328]
source.traverse(o=>{if(o.userData.keys?.length)moving.push(o)})
const gantry=get('Portico_encajonado')
gantry.traverse(o=>{if(o.userData.keys?.length)moving.push(o)})
const heads=tools.map((d,i)=>gantry.getObjectByName('Cabezal_'+(i+1)))
const bottles=groups.map(g=>tools.map((d,j)=>g.getObjectByName('PET_'+(j+1))))
for(let f=0;f<=doc.end;f+=.5){
 for(const o of moving)applyAt(o,f)
 const round=Math.min(15,Math.floor(f/75)),t=f-round*75
 const info=lineStatus(f),centres=[],reached=[],positions=[]
 assert.equal(info.cycle,round+1)
 assert.ok(info.bottles>=lastCount&&info.bottles<=48)
 lastCount=info.bottles
 if(info.jet)assert.equal(info.speed,0)
 let active=0,placed=0
 for(const [index,g] of groups.entries()){
  const i=index-15,station=i+round
  const x=g.position.x
  if(previous.has(g))assert.ok(x>=previous.get(g)-1e-5,'Envelope moved backwards')
  previous.set(g,x)
  // Half-frame probes interpolate the authored carriage stroke linearly.
  check(x,bottlePose(i,1,f).x,.006)
  if(g.scale.x<.99){
   assert.ok(x< -11.88||x>3.32,'Visible path discontinuity')
   continue
  }
  for(const [j,m] of bottles[index].entries()){
   const p=m.position.x+x,location=new Vector3(p,g.position.y,g.position.z)
   const age=f-(16-i)*75,expected=bottlePose(i,j,f)
   check(p,expected.x,.007)
   check(location.y,expected.y,.001)
   check(location.z,expected.z,.007)
   positions.push(location)
   if(age<=6)centres.push(p)
   if(age>=6&&age<=34){
    const head=heads[j],tip=head.getWorldPosition(new Vector3())
    check(tip.distanceTo(location),0)
    for(const [name,sign] of [['Mordaza_A',-1],['Mordaza_B',1]]){
     const jaw=head.getObjectByName(name).getWorldPosition(new Vector3())
     check(jaw.y-tip.y,sign*.0402)
    }
    if(age>=14&&age<=25)assert.ok(location.z>=1.60)
   }
   if(age>=34){
    check(p,4.18+j*.17)
    check(location.y,(16-i)%2===0?-.082:.082)
    check(location.z,1.034)
    assert.ok(Math.abs(p-4.35)+.058<.274&&Math.abs(location.y)+.058<.1785)
    assert.ok(location.z+.455*.66<1.348)
    placed++
   }
   const jet=m.getObjectByName('Chorro')
   if(Number.isInteger(f)&&jet?.scale.x>1e-4){
    check(p,-3.444+tools[j])
    assert.equal(station,9)
    assert.ok(info.jet>0)
    check(jet.position.z+jet.scale.z,.485)
    active++;reached.push(p)
   }
   const water=m.getObjectByName('Agua'),wave=m.getObjectByName('Ola')
   if(station===9&&Number.isInteger(f)){
    // The exported wave keys use a local 1.15 mm reduction tolerance.
    check(water.scale.z+wave.scale.z,.269*info.fill,.001153)
   }
   const cap=m.getObjectByName('Tapon'),label=m.getObjectByName('Etiqueta')
   if(station<11)assert.ok(!cap||cap.scale.x<.0001)
   if(station>11||station===11&&t>=24){
    check(cap.position.z,.427)
    check(cap.scale.z,1)
    check(m.scale.z*(cap.position.z+.028),.3003)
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
 if(Number.isInteger(f))assert.equal(active,info.jet?3:0)
 if(t===23){assert.equal(reached.length,3);shots+=3}
 centres.sort((a,b)=>a-b)
 for(let j=1;j<centres.length;j++)assert.ok(centres[j]-centres[j-1]>.32,'Bottle collision at '+f)
 for(let i=0;i<positions.length;i++)for(let j=i+1;j<positions.length;j++){
  const a=positions[i],b=positions[j]
  assert.ok(Math.abs(a.z-b.z)>.3003||(a.x-b.x)**2+(a.y-b.y)**2>.116**2,'PET overlap during loading at '+f)
 }
 if(f%150===120){assert.equal(placed,6);cases++}
 if(f%150===136)assert.equal(placed,0)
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
assert.equal(cases,8)
console.log('PET indexing · 48 fills, 3 nozzles, 16 gripped rows, 8 cases of six, cap registration and 5 swept corridors OK')

// A broad swept box cannot distinguish the two right-angle linkages. Check
// the moving triangles on a full close / return stroke, including both rests.
const bed=get('Cerradora_de_solapas'),carton=get('Caja_en_proceso_1')
const movingTools=[],actuators=[],flaps=[],pairs=[]
for(const node of [bed,carton])node.traverse(o=>{
 if(o.userData.keys?.length)movingTools.push(o)
})
for(const node of [...bed.children,...carton.children]){
 const flap=node.name.startsWith('Solapa_')
 if(!flap&&!node.name.startsWith('Plegador_'))continue
 node.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  g.boundsTree=new MeshBVH(g,{indirect:true})
  const collection=flap?flaps:actuators
  collection.push({o,node,g,bounds:new Box3(),short:/cort[ao]_/.test(node.name)})
 })
}
assert.equal(new Set(actuators.map(a=>a.node)).size,4)
assert.equal(new Set(flaps.map(a=>a.node)).size,4)
for(const [i,a] of actuators.entries()){
 for(const b of [...actuators.slice(i+1),...flaps]){
  // The working roller is allowed to contact its own flap.
  if(a.short!==b.short)pairs.push([a,b])
 }
}
const relative=new Matrix4(),parts=[...actuators,...flaps]
for(let f=108;f<=148;f+=.125){
 for(const m of movingTools)applyAt(m,f)
 bed.updateWorldMatrix(true,true)
 carton.updateWorldMatrix(true,true)
 for(const {o,g,bounds} of parts)bounds.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
 for(const [a,b] of pairs){
  if(!a.bounds.intersectsBox(b.bounds))continue
  relative.copy(a.o.matrixWorld).invert().multiply(b.o.matrixWorld)
  assert.ok(!a.g.boundsTree.intersectsGeometry(b.g,relative),
   a.node.name+' / '+a.o.name+' meets '+b.node.name+' / '+b.o.name+' at frame '+f)
 }
}
console.log('Case closer · BVH cross checks of the four folding linkages and opposing flaps at ⅛ frame OK')
