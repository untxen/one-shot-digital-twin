import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Vector3} from 'three'
import {buildPlant} from '../../../src/factory/factory.js'
import {detailMachineRoofs} from '../../../src/factory/bottling/machine-roofs.js'

const {root}=buildPlant(readFileSync('assets/plant/plant.bin'))
root.updateMatrixWorld(true)
const roofs=detailMachineRoofs(root)
assert.equal(roofs.length,5)
assert.deepEqual(roofs.map(group=>group.parent.name),['Sopladora_PET','Estacion_RINSE','Estacion_FILL','Estacion_CAP','Estacion_LABEL'])
assert.equal(new Set(roofs.map(g=>g.name)).size,5)
let tris=0,meshes=0
const footprints=[]
for(const [i,roof] of roofs.entries()){
 const base=i===0?2.212:2.5785
 const bounds=new Box3().setFromObject(roof,true)
 const shift=roof.parent.getWorldPosition(new Vector3())
 for(const other of footprints)assert.equal(bounds.intersectsBox(other),false)
 footprints.push(bounds.clone())
 bounds.translate(shift.negate())
 for(const x of [bounds.min.x,bounds.max.x])assert.ok(Math.abs(x)<(i===0?1.12:.88))
 assert.ok(bounds.min.y>-.6&&bounds.max.y<.6)
 assert.ok(bounds.min.z>=base-.002&&bounds.min.z<=base+.033)
 assert.ok(bounds.max.z>base+.48&&bounds.max.z<3.36)
 assert.equal(new Set(roof.children.map(m=>m.material)).size,roof.children.length)
 for(const m of roof.children){
  assert.ok(m.isMesh&&m.material.isMeshStandardMaterial)
  assert.equal(m.userData.kind,'Mesh')
  const {index,attributes}=m.geometry
  for(const a of [attributes.normal,attributes.position,attributes.uv]){
   assert.equal(a.count,attributes.position.count)
   assert.ok(a.array.every(Number.isFinite))
  }
  assert.ok(index.array.every(n=>n<attributes.position.count))
  tris+=index.count/3
  meshes++
 }
}
assert.ok(meshes<=36&&tris<40000)
assert.ok(detailMachineRoofs(root).every((g,i)=>g===roofs[i]))
console.log('BLOW, RINSE, FILL, CAP y LABEL · detalle superior',meshes,'mallas agrupadas,',tris,'triángulos. Límites, cotas y geometría OK')
