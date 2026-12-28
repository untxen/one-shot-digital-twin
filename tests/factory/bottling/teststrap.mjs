import assert from 'node:assert/strict'
import {Group,Vector3,Box3,BoxGeometry,Mesh,MeshBasicMaterial} from 'three'
import {applyAt} from '../../../src/scene/animation.js'
import {buildStrapper,strapStatus,strapView} from '../../../src/factory/bottling/strapping.js'

// Isolate the station to examine the dimensions of each PET length before
// the factory combines geometry by material.
const cell=(name,x=0,y=0,z=0,parent)=>{
 const o=new Group()
 o.name=name
 o.position.set(x,y,z)
 parent?.add(o)
 return o
}
const packing=cell('Envasado'),paint={},moving=[],noop=()=>{}
const cartons=Array.from({length:9},(_,i)=>cell('Caja_'+i,5.56,0,1.029,packing))
let owner
const own=o=>{owner=o}
function box(k,x,y,z,w,d,h){
 const o=new Mesh(new BoxGeometry(w,d,h),paint[k]??=new MeshBasicMaterial())
 o.name=k
 o.position.set(x,y,z)
 owner.add(o)
}
function animate(o,steps){
 o.userData.keys=steps.map(([frame,x,y,z])=>({frame,p:[x,y,z],q:[0,0,0,1],s:[1,1,1]}))
 moving.push(o)
}
const station=buildStrapper({packing,cell,own,box,soft:box,cyl:noop,pipe:noop,ring:noop,
 lettering:noop,animate,collider:noop,beacon:noop,hmi:noop,put:noop,shadow:noop,paint,cartons})
const get=n=>station.getObjectByName(n)
const press=get('Zapata_de_compresion'),head=get('Pinzas_de_soldadura_y_corte')
const path=Array.from({length:5},(_,i)=>get('Tramo_del_arco_'+(i+1)))
const loops=cartons.map(o=>o.getObjectByName('Flejes_PET'))
const at=f=>{for(const o of moving)applyAt(o,f)}
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,'Expected '+a+' ≈ '+b)
const size=p=>p.children[0].geometry.parameters
const len=p=>Math.max(size(p).height*p.scale.y,size(p).depth*p.scale.z)
assert.equal(strapView[0],'Flejado automático')
assert.equal(loops.length,9)
for(const m of moving){
 const keys=m.userData.keys
 assert.equal(keys[0].frame,0)
 assert.equal(keys.at(-1).frame,1200)
 for(const [i,k] of keys.entries()){
  if(i)assert.ok(keys[i-1].frame<k.frame)
  assert.ok([...k.p,...k.q,...k.s].every(Number.isFinite))
  assert.ok(k.s.every(x=>x>0))
 }
}
for(const loop of loops){
 assert.equal(loop.children.length,8)
 for(const mesh of loop.children){
  assert.equal(mesh.material,paint.strapPET)
  near(Math.abs(mesh.position.x),.164)
  near(mesh.geometry.parameters.width,.014)
 }
}
const carton=new Box3(new Vector3(5.286,-.1785,1.029001),new Vector3(5.834,.1785,1.348))
const phases=new Set()
let cuts=0
for(let f=0;f<=1200;f+=.25){
 at(f)
 const phase=strapStatus(f),i=Math.floor((f+12)/150),t=f-i*150+150
 phases.add(phase.phase)
 assert.deepEqual(phase,strapStatus(f+150))
 assert.equal(phase.closed,t>=199&&t<232)
 assert.ok(phase.tension>=0&&phase.tension<=1)
 for(const [j,loop] of loops.entries())assert.equal(loop.scale.x>.99,f>=49+j*150)
 assert.ok(press.position.z>=1.348-1e-6)
 if(t<164||t>=211)near(press.position.z,1.59)
 if(t>=175&&t<=201)near(press.position.z,1.348)
 if(t>=175&&t<199){
  // The head supports the lower strap until the joint is sealed. Both loops
  // stay outside the package throughout retraction, including subframes.
  near(head.position.z,path[0].position.z)
  for(const p of path)for(const mesh of p.children){
   mesh.updateWorldMatrix(true,false)
   assert.ok(!carton.intersectsBox(new Box3().setFromObject(mesh)),p.name+' enters carton at '+f)
  }
 }
 if(t===198.75){
  near(path[2].position.z,1.3505)
  near(path[1].position.y,.1801)
  near(path[3].position.y,-.1801)
  near(path[0].position.z,1.0283)
 }
 if(t===199){
  cuts++
  loops[i].updateWorldMatrix(true,true)
  const b=new Box3().setFromObject(loops[i])
  near(b.min.x,5.389);near(b.max.x,5.731)
  near(b.min.y,-.1808);near(b.max.y,.1808)
  near(b.min.z,1.0276);near(b.max.z,1.3512)
 }
 if(t>=199&&t<=232)assert.ok(path.every(p=>len(p)<.002))
 if(t>=232&&t<=278){
  // Feeding a new loop takes 46 frames. Width and X spacing are invariant.
  const deployed=path.reduce((sum,p,j)=>sum+(j%2?p.scale.z:p.scale.y),0)
  near(deployed,3.164*(t-232)/46,.00006)
  for(const p of path)near(p.scale.x,1)
 }
}
assert.equal(cuts,8)
assert.equal(phases.size,8)
console.log('Flejado PET verificado en 8 ciclos, 16 flejes y 4801 muestras')
