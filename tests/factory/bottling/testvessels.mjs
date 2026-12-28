import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {Box3,Matrix4,Raycaster,Vector3 as V} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildPlant} from '../../../src/factory/factory.js'
import {detailVessels} from '../../../src/factory/bottling/process-vessels.js'

const {root}=buildPlant(readFileSync('assets/plant/plant.bin'))
root.updateMatrixWorld(true)
const tanks=[1,2,3,4].map(i=>root.getObjectByName('Tanque_T0'+i))
const header=root.getObjectByName('Colector_de_proceso')
const supports=header.getObjectByName('Geo_dark')
const posts=new MeshBVH(supports.geometry,{indirect:true})
const first=tanks[0].children[0]
assert.ok(tanks.every(o=>o.userData.vessel),'Faltan los equipos de los depósitos de proceso')
detailVessels(root)
assert.equal(tanks[0].children[0],first,'Detalles duplicados en la reinstalación')
const bounds=tanks.map(o=>new Box3().setFromObject(o))
const nominal=[[1.08,4.35],[1.16,4.65],[1.04,3.84],[1.09,3.89]]
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' ≠ '+y)
let faces=0,draws=0
for(const [i,tank] of tanks.entries()){
 const {radius:r,shoulder:h,top,feed}=tank.userData.vessel
 near(r,nominal[i][0]);near(h,nominal[i][1])
 near(bounds[i].min.z,.03);near(bounds[i].max.z,Math.max(5.23,top))
 for(const b of bounds.slice(0,i))assert.ok(!b.intersectsBox(bounds[i]),'Dos depósitos se solapan')
 const riser=tank.localToWorld(new V(...feed))
 const probe=new Raycaster(riser.clone().add(new V(0,0,.2)),new V(0,0,-1),0,.2)
 assert.ok(probe.intersectObject(header,true).length,'La alimentación queda fuera del colector')
 const steel=tank.getObjectByName('Geo_steel'),scale=tank.getObjectByName('Geo_teal')
 assert.equal(steel.material.userData.pbrTexture,'satin')
 assert.equal(steel.geometry.attributes.uv.count,steel.geometry.attributes.position.count)
 assert.ok(new Box3().setFromObject(scale).getSize(new V()).z>.8)
 const front=new Raycaster(tank.position.clone().add(new V(-.1,-2,2)),new V(0,1,0),0,1.3)
 assert.ok(front.intersectObject(steel).length,'El cuerpo no tiene normales hacia fuera')
 for(const o of tank.children){
  if(!o.isMesh)continue
  const {geometry:g}=o
  assert.ok(o.material.isMeshStandardMaterial&&g.index)
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  assert.ok(g.attributes.normal.array.every(Number.isFinite))
  const local=new Matrix4().copy(supports.matrixWorld).invert().multiply(o.matrixWorld)
  assert.ok(!posts.intersectsGeometry(g,local),'Colisión con el soporte del colector en '+tank.name)
  faces+=g.index.count/3
  draws++
 }
}
assert.ok(faces<75000&&draws<=40)
console.log('Depósitos T01–T04 · anclajes, colector, separación, acero PBR y cotas verificados ·',faces,'triángulos ·',draws,'lotes')
