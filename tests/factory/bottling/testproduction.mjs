import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Raycaster,Triangle,Vector3 as V} from 'three'
import {buildPlant,views} from '../../../src/factory/factory.js'
import {lineStatus} from '../../../src/factory/bottling/bottling.js'
import {handPoint,posePerson} from '../../../src/people/person.js'
import {productionOperator} from '../../../src/factory/bottling/operator-production.js'
import {walkSpace,stops} from '../../../src/visits/walk.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin')),root=doc.root
root.updateMatrixWorld(true)
const terminal=root.getObjectByName('Terminal_FILL')
const d=terminal.userData.instrument
const screen=(u,v)=>terminal.localToWorld(new V((u-.5)*d.width,d.front-.00245,d.cz+(.5-v)*d.height))
const {actor,update,camera,status}=await productionOperator(doc)
const {operator,person}=actor.userData
assert.equal(operator.role,'production')
assert.equal(person.sex,'female')
assert.ok(operator.auto)
assert.equal(actor.parent,terminal.parent.parent)
const hand=()=>handPoint(actor,'left','touch')

// Bound the entire movement by a clear rectangular prism in the real plant.
// The recess of the panel and even the emergency button must stay outside it.
const free=new Box3(new V(-2.885,-1.51,.003),new V(-1.90,-.806,1.82))
const box=new Box3(),tri=new Triangle()
root.traverseVisible(o=>{
 if(!o.isMesh||o.parent===actor)return
 const g=o.geometry,idx=g.index,vertices=g.attributes.position
 if(!box.setFromObject(o).intersectsBox(free))return
 const load=(v,i)=>v.fromBufferAttribute(vertices,idx?idx.getX(i):i).applyMatrix4(o.matrixWorld)
 for(let i=0;i<(idx?.count||vertices.count);i+=3){
  load(tri.a,i);load(tri.b,i+1);load(tri.c,i+2)
  assert.ok(!free.intersectsTriangle(tri),o.parent.name+' / '+o.name+' invade el puesto')
 }
})
// Floor expansion joints are 2 mm tall. Test the soles against the floor plane.
free.min.z=-.0002
const nav=walkSpace(root),point=new V(),previous=hand(),start=hand()
const paths=[...[1,15,24].map(i=>[views[i][1],new V(...views[i][2])]),
 [camera.position,screen(.5,.5)],[views[24][1],screen(.22,.31)]]
const rays=paths.map(([eye,aim])=>{
 const from=new V(...eye)
 return new Raycaster(from,aim.clone().sub(from).normalize(),0,from.distanceTo(aim))
})
let count=0,speed=0,clearance=Infinity,step=0
for(let f=0;f<=1200;f++){
 update(f)
 const s=status(),line=lineStatus(f),u=f%300
 assert.equal(s.cycle,line.cycle)
 assert.equal(s.phase,line.phase)
 assert.equal(s.bottles,line.bottles)
 assert.equal(s.speed,line.speed)
 assert.equal(s.fill,line.fill)
 const tip=hand()
 step=Math.max(step,tip.distanceTo(previous));previous.copy(tip)
 assert.ok(free.containsBox(box.setFromObject(actor,true)),'Interferencia en '+f)
 const pet=u>=42&&u<=52,moving=u>=206&&u<=214
 if(pet||moving){
  const display=screen(.82,pet?.55:.79)
  const goal=new V(...s.target)
  assert.ok(s.pointing&&!s.contact&&s.field===(pet?'PET':'CINTA'))
  assert.ok(tip.distanceTo(goal)<.001)
  assert.ok(Math.abs(display.y-tip.y-.014)<.001)
  let nearest=Infinity
  for(const m of actor.children){
   const p=m.geometry.attributes.position
   for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld)
    nearest=Math.min(nearest,point.distanceTo(goal))
    if(point.x< -2.57&&point.z>1.3)clearance=Math.min(clearance,display.y-point.y)
   }
  }
  assert.ok(nearest<.003,'La yema no coincide con la lectura visible')
  if(pet)count++
  else{assert.ok(line.speed>1);speed++}
 }
 if(f%8===0){
  for(const ray of rays)assert.equal(ray.intersectObject(actor,true).length,0,'Se tapa la cámara en '+f)
  nav.sync()
  assert.equal(nav.clear(actor.position.x,actor.position.y),false)
  for(const [,x,y] of stops)assert.ok(nav.clear(x,y))
 }
}
assert.equal(count,44);assert.equal(speed,36)
assert.ok(clearance>.008&&clearance<.018)
assert.ok(step<.09)
assert.ok(hand().distanceTo(start)<.00001)
update(45)
const at45=hand(),positions=actor.children[0].geometry.attributes.position
const version=positions.version
update(45.75)
assert.equal(positions.version,version)
posePerson(actor,45/24)
assert.ok(hand().distanceTo(at45)>.4)
update(45)
assert.ok(hand().distanceTo(at45)<.00001)
terminal.visible=false
update(45)
assert.ok(!status().available&&!status().pointing)
assert.ok(hand().distanceTo(at45)>.4)
terminal.visible=true
terminal.position.x+=1
update(45)
assert.ok(!status().available&&!status().pointing)
terminal.position.x-=1
update(45)
assert.ok(status().available&&status().pointing)
assert.ok(hand().distanceTo(at45)<.00001)
operator.auto=false
posePerson(actor,0)
const idle=hand()
update(210)
assert.equal(status().auto,false)
assert.ok(hand().distanceTo(idle)<.00001)
console.log('Producción · 1201 poses, 8 inspecciones de HMI, separación mínima en lectura',Math.round(clearance*1000),'mm · cámaras y paseo despejados')
