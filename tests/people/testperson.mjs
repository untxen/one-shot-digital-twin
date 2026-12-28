import assert from 'node:assert/strict'
import {Box3,Group,Vector3} from 'three'
import {createPerson,personSpeed,posePerson,setPerson,transitionPerson} from '../../src/people/person.js'
import {generate} from '../../src/openusd/write.js'

const near=(x,y,e=.0001)=>assert.ok(Math.abs(x-y)<=e,x+' != '+y+' ± '+e)
const box=o=>new Box3().setFromObject(o)
const center=o=>box(o).getCenter(new Vector3())
const vertices=o=>o.children.map(m=>m.geometry.attributes.position.array.slice())
const shift=(o,previous)=>{
 let peak=0
 for(const [k,m] of o.children.entries()){
  const p=m.geometry.attributes.position.array
  for(let i=0;i<p.length;i++)peak=Math.max(peak,Math.abs(p[i]-previous[k][i]))
 }
 return peak
}

for(const bad of [{sex:'other'},{height:.5},{unit:0},{axis:'A'},{distance:21},{speed:0},{action:'invalid'}]){
 await assert.rejects(createPerson(bad))
}

for(const sex of ['male','female']){
 const [worker,cm]=await Promise.all([
  createPerson({sex,height:1.75}),
  createPerson({sex,height:1.75,axis:'Y',unit:.01})
 ])
 assert.ok(worker.isGroup&&worker.userData.part)
 assert.deepEqual(worker.userData.person,{sex,height:1.75,action:'idle',distance:0,speed:1})
 const serialized=structuredClone(worker.userData)
 assert.deepEqual(serialized,worker.userData)
 near(box(worker).min.z,0);near(box(worker).max.z,1.75)
 near(box(cm).min.y,0);near(box(cm).max.y,175)
 assert.ok(worker.children.length>=4&&worker.children.length<=24)
 const initial=vertices(worker)
 let count=0
 for(const [k,m] of worker.children.entries()){
  const {geometry:g,material}=m
  const p=g.attributes.position,q=cm.children[k].geometry.attributes.position
  const c=g.attributes.color,n=g.attributes.normal
  assert.ok(m.isMesh&&!m.isSkinnedMesh&&g.index&&g.attributes.normal&&material.isMeshStandardMaterial)
  assert.notEqual(p.array,q.array)
  assert.notEqual(material,cm.children[k].material)
  for(let i=0;i<p.count;i++){
   near(p.getX(i),q.getX(i)*.01)
   near(p.getY(i),-q.getZ(i)*.01)
   near(p.getZ(i),q.getY(i)*.01)
   near(Math.hypot(n.getX(i),n.getY(i),n.getZ(i)),1)
   assert.ok(Math.max(c.getX(i)*material.color.r,c.getY(i)*material.color.g,c.getZ(i)*material.color.b)<=1.00001)
  }
  count+=p.count
 }
 assert.ok(count>1000)
 assert.equal(posePerson(worker,.001),false)
 const snapshot=structuredClone(worker.userData)
 for(const cfg of [{height:10},{speed:1/8},{distance:-1},{action:'bad'},{sex:sex==='male'?'female':'male'}]){
  assert.throws(()=>setPerson(worker,cfg))
  assert.deepEqual(worker.userData,snapshot)
 }
 const duplicate=worker.clone(true)
 setPerson(duplicate,{height:1.4})
 near(box(duplicate).max.z,1.4)
 assert.notEqual(worker.children[0].geometry,duplicate.children[0].geometry)
 near(shift(worker,initial),0)
 setPerson(duplicate,{height:2.15})
 near(box(duplicate).max.z,2.15)
 assert.ok(personSpeed(worker,'run')>personSpeed(worker,'walk'))
 near(personSpeed(duplicate,'walk')/personSpeed(worker,'walk'),2.15/1.75)
 for(const action of ['walk','run','wave','inspect','lift','idle']){
  setPerson(duplicate,{action,height:1.75})
  posePerson(duplicate,0)
  const first=vertices(duplicate)
  posePerson(duplicate,action==='lift'?2:action==='inspect'?1.5:.75)
  assert.ok(shift(duplicate,first)>.0001,'Sin cambio de postura en '+action)
  assert.ok(box(duplicate).min.z>-.002,action+' bajo el suelo')
  assert.ok(box(duplicate).max.z<2.6,action+' fuera de escala')
  posePerson(duplicate,0)
  near(shift(duplicate,first),0)
 }
 near(shift(worker,initial),0)
 transitionPerson(worker,.18)
 worker.userData.person.action='walk'
 posePerson(worker,.75,-1,0)
 near(shift(worker,initial),0)
 posePerson(worker,.75,-1,.09)
 const midpoint=vertices(worker)
 assert.ok(shift(worker,initial)>.01)
 posePerson(worker,.75,-1,.09)
 assert.ok(shift(worker,midpoint)>.01)
 assert.equal(posePerson(worker,.75),false)
 const walkSpeed=personSpeed(worker)
 near(personSpeed(cm,'walk'),walkSpeed)
 posePerson(worker,.75)
 const walking=vertices(worker)
 posePerson(worker,.75,1)
 assert.ok(shift(worker,walking)>.1,'Falta el saludo durante la marcha')
 posePerson(worker,.75)
 near(shift(worker,walking),0)
 const stationary=center(worker)
 setPerson(worker,{distance:3})
 const moved=center(worker)
 near(moved.y,stationary.y-walkSpeed*.625)
 near(moved.x,stationary.x);near(moved.z,stationary.z)
 assert.deepEqual(worker.position.toArray(),[0,0,0])
 let furthest=0,returned=false
 for(let i=0;i<=72;i++){
  posePerson(worker,i/8)
  const travel=-center(worker).y
  assert.ok(travel>-.6&&travel<3.6)
  furthest=Math.max(furthest,travel)
  if(furthest>2.65&&travel<.35)returned=true
 }
 assert.ok(returned,'No se completó el recorrido de ida y vuelta')
 // Simulate the editor restoring userData while retaining geometry references.
 worker.userData=snapshot
 posePerson(worker,0)
 near(shift(worker,initial),0)
 worker.position.set(1,2,3)
 worker.rotation.z=.87
 setPerson(worker,{speed:2,action:'wave'})
 posePerson(worker,.5)
 assert.deepEqual(worker.position.toArray(),[1,2,3]);near(worker.rotation.z,.87)
 const root=new Group()
 root.add(worker)
 const usda=generate({root,axis:'Z',unit:1,start:0,end:120,fps:24})
 assert.equal((usda.match(/def Mesh "/g)||[]).length,worker.children.length)
 assert.ok(!usda.includes('NaN')&&!usda.includes('Infinity'))
 const colors=new Set(usda.match(/color3f\[\] primvars:displayColor = .+/g))
 assert.ok(colors.size>3)
 assert.match(usda,/point3f\[\] points = /)
 assert.match(usda,/axis:author = "MakeHuman Community"/)
 assert.match(usda,/axis:license = "CC0-1.0"/)
 assert.doesNotMatch(usda,/points.timeSamples/)
 console.log(worker.name,'·',count,'vertices,',colors.size,'material colours · height, gait, units, duplication, undo and USD OK')
}
