import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Group,Vector3} from 'three'
import {buildPlant} from '../../../src/factory/factory.js'
import {palletPlacement} from '../../../src/factory/logistics/pallet-placement.js'
import {generate} from '../../../src/openusd/write.js'

const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,x+' ≈ '+y)
const {root}=buildPlant(readFileSync('assets/plant/plant.bin'))
root.updateMatrixWorld(true)
const find=name=>root.getObjectByName(name)
const rack=find('Cargas_del_rack')
const angles=new Set()
function pose(o,key,kind,x,y,z,yaw=0){
 const expected=palletPlacement(key,kind)
 near(o.position.x,x+expected.dx)
 near(o.position.y,y+expected.dy)
 near(o.position.z,z)
 near(o.rotation.z,yaw+expected.yaw)
 near(o.rotation.x,0)
 near(o.rotation.y,0)
 assert.notEqual(expected.yaw,0)
 angles.add(expected.yaw)
}
const loads=[]
for(const [name,x,y] of [['Expedicion_1',4.68,6.18],['Expedicion_2',6.25,6.71],['Expedicion_3',4.68,4.92],['Vacios_01',-13.25,-2.87]]){
 const load=find(name),deck=load.getObjectByName('SimReady_Pale')
 pose(load,name,'floor',x,y,.005)
 assert.equal(load.userData.body.mode,'fixed')
 assert.deepEqual(deck.position.toArray(),[0,0,0])
 near(deck.rotation.z,Math.PI/2)
 const bounds=new Box3().setFromObject(load,true)
 assert.ok(loads.every(other=>!other.intersectsBox(bounds)))
 loads.push(bounds)
}

// Inspect the exported mesh batches in each deck's local coordinate frame.
// Each B01 is nominally 819 mm wide on an 800 mm A07. Its slight designed
// overhang remains even as the deck is translated and turned.
const decks=[]
for(const o of rack.children.filter(x=>x.name.startsWith('A07_'))){
 const [,i,j,a]=o.name.split('_').map(Number)
 const x=(i-1)*2.18+(a-1)*.49,z=[.005,1.822,3.921][j]
 pose(o,o.name,'rack',x,0,z)
 const bounds=new Box3().setFromObject(o,true)
 near(bounds.min.z,z)
 if(j)near(bounds.min.z,j===1?1.822:3.921)
 assert.ok(decks.every(other=>!other.bounds.intersectsBox(bounds)))
 decks.push({bounds,x:o.position.x,z,local:o.matrix.clone().invert(),load:new Box3()})
}
assert.equal(decks.length,16)
const point=new Vector3()
for(const object of rack.children.filter(o=>o.isMesh)){
 const p=object.geometry.attributes.position
 for(let i=0;i<p.count;i++){
  point.fromBufferAttribute(p,i)
  const deck=decks.find(d=>Math.abs(d.x-point.x)<.47&&point.z>d.z&&point.z-d.z<1.78)
  assert.ok(deck,object.name)
  point.applyMatrix4(deck.local)
  assert.ok(Math.abs(point.x)<.431&&Math.abs(point.y)<.599,object.name+' '+point.toArray())
  if(object.name==='Geo_paper'||object.name==='Geo_kraft')deck.load.expandByPoint(point)
 }
}
for(const {load,bounds,z} of decks){
 near(load.min.z,bounds.max.z-z,.0001)
 assert.ok(load.min.x<-.39&&load.max.x>.39&&load.min.y<-.55&&load.max.y>.55)
}
for(const id of ['R02','R03']){
 const reserve=find('Reserva_'+id)
 for(let i=0;i<4;i++){
  const name=id+'_0'+(6-i)
  pose(reserve.getObjectByName(name),name,'reserve',0,0,i*.142,id==='R03'?Math.PI:0)
 }
 const next=find('Nuevo_'+id)
 near(next.position.x,reserve.position.x)
 near(next.position.y,reserve.position.y)
 near(next.position.z,reserve.position.z+4*.142)
}
for(const id of ['R04','R05']){
 const reserve=find('Reserva_'+id)
 for(const stack of reserve.children.filter(c=>c.name.startsWith('Pales_'))){
  const z=stack.position.z,key=id+'_'+z
  pose(stack,key,'rack',0,0,z)
  const [hx,hy,hz]=stack.userData.body.half
  for(const [i,deck] of stack.children.entries()){
   if(i)pose(deck,key+'_'+i,'stack',0,0,i*.14082,Math.PI/2)
   const m=stack.matrixWorld.clone().invert().multiply(deck.matrixWorld)
   for(const mesh of deck.children){
    const p=mesh.geometry.attributes.position
    for(let n=0;n<p.count;n++){
     point.fromBufferAttribute(p,n).applyMatrix4(m)
     // Mesh positions and exported collision extents are both float32.
     assert.ok(Math.abs(Math.fround(point.x))<=Math.fround(hx)&&Math.abs(Math.fround(point.y))<=Math.fround(hy)&&point.z<=hz*2+1e-6)
    }
   }
  }
 }
}
const tray=find('Cubetas'),shelf=find('Reserva_R04').getObjectByName('Pales_2')
near(tray.position.x,shelf.position.x)
near(tray.position.y,shelf.position.y)
near(tray.position.z,shelf.position.z+.14082)
near(tray.rotation.z,shelf.rotation.z)
assert.equal(angles.size,36)
const specimen=new Group(),deck=rack.getObjectByName('A07_0_1_2').clone()
specimen.add(deck)
const text=generate({root:specimen,axis:'Z',unit:1,start:0,end:1,fps:24,gravity:9.81})
const matrix=text.match(/matrix4d xformOp:transform:axis = (.+)/)[1].match(/-?\d+(?:\.\d+)?(?:e[+-]?\d+)?/gi).map(Number)
near(matrix[12],deck.position.x)
near(matrix[13],deck.position.y)
near(matrix[1],Math.sin(deck.rotation.z))
console.log('Pallet placement · 36 distinct level poses, 16 loaded rack bays, reserve support, aligned trays and USD transform OK')
