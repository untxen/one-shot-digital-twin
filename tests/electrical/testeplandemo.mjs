// Nova Cola is a fictional harness, tied to the metre / Z-up factory.
// This verifies the geometry and the example data, not electrical design.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {buildPlant} from '../../src/factory/factory.js'
import {applyAt} from '../../src/scene/animation.js'
import {operators} from '../../src/factory/operators.js'
import {parseEplan,writeEplan} from '../../src/electrical/eplan-import.js'
import {makeWiring} from '../../src/electrical/eplan-layer.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin')),root=doc.root
root.updateMatrixWorld(true)
assert.equal(doc.axis,'Z')
assert.equal(doc.unit,1)
const map=new Map(),meshes=[]
root.traverse(o=>map.set(o.uuid,o))
root.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
const csv=readFileSync('examples/Nova_Cola_07_EPLAN.csv','utf8')
const {rows,warnings}=parseEplan(csv)
assert.deepEqual(warnings,[])
assert.deepEqual(parseEplan(writeEplan(rows)).rows,rows)
assert.equal(rows.length,147)
assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)

const view={scene:new T.Scene(),camera:new T.PerspectiveCamera(),invalidate(){}}
view.scene.add(root)
const wiring=makeWiring({doc,map,view})
const linked=wiring.load(rows).rows
assert.ok(linked.every(r=>r.connected&&r.visible))
assert.equal(new Set(linked.flatMap(r=>[r.sourceId,r.targetId])).size,41)
const cables=new Map(),pins=new Set()
for(const r of linked){
 assert.match(r.id,/^NC07-[A-Z0-9]+-\d\d-\d$/)
 assert.ok(r.description&&r.color&&r.potential&&r.section&&r.length)
 assert.ok(r.route?.length>=3)
 for(const side of ['source','target']){
  const name=r[side],terminal=r[side+'Terminal'],pin=name+':'+terminal
  assert.match(terminal,/^X\d+:\d+$/)
  assert.ok(!pins.has(pin),'Repeated terminal '+pin)
  pins.add(pin)
  const o=map.get(r[side+'Id'])
  assert.equal(o.name,name)
  const end=new T.Vector3(...r.route.at(side==='source'?0:-1))
  assert.ok(o.localToWorld(new T.Vector3(...r[side+'Offset'])).distanceTo(end)<1e-6,pin)
 }
 const prev=cables.get(r.cable)
 if(!prev)cables.set(r.cable,r)
 else for(const key of ['source','target','route','length'])assert.deepEqual(r[key],prev[key],r.id)
}
assert.equal(cables.size,40)

// A bounding box can span three separate PLC cabinets. Test the actual
// triangles for every landing point, ignoring any moving tool or door.
function clearance(obj,position){
 const t=new T.Triangle(),p=new T.Vector3()
 let gap=Infinity
 obj.traverseVisible(mesh=>{
  if(!mesh.isMesh)return
  for(let o=mesh;o;o=o.parent)if(o.userData.keys?.length)return
  const g=mesh.geometry,idx=g.index,attr=g.attributes.position
  if(!g.boundingBox)g.computeBoundingBox()
  if(g.boundingBox.clone().applyMatrix4(mesh.matrixWorld).distanceToPoint(position)>gap)return
  for(let i=0;i<(idx?.count||attr.count);i+=3){
   t.a.fromBufferAttribute(attr,idx?idx.getX(i):i).applyMatrix4(mesh.matrixWorld)
   t.b.fromBufferAttribute(attr,idx?idx.getX(i+1):i+1).applyMatrix4(mesh.matrixWorld)
   t.c.fromBufferAttribute(attr,idx?idx.getX(i+2):i+2).applyMatrix4(mesh.matrixWorld)
   t.closestPointToPoint(position,p)
   gap=Math.min(gap,p.distanceTo(position))
   if(gap<1e-6)break
  }
 })
 return gap
}
function station(obj){
 while(obj.parent?.parent&&obj.parent.parent.name!=='World')obj=obj.parent
 return obj
}
const ray=new T.Raycaster(),segments=[]
let maximum=0
for(const r of cables.values()){
 const path=r.route.map(x=>new T.Vector3(...x))
 const a=map.get(r.sourceId),b=map.get(r.targetId)
 const gap=Math.max(clearance(a,path[0]),clearance(b,path.at(-1)))
 maximum=Math.max(maximum,gap)
 assert.ok(gap<.001,r.cable+' disconnected by '+gap+' m')
 // A point on the tank shell alone would pass the generic clearance check.
 // Land the agitator status cables on the motor terminal boxes, and the
 // level signals on the instrument heads. Approach from the service side.
 if(b.userData.vessel){
  const h=b.userData.vessel.shoulder
  const local=b.worldToLocal(path.at(-1).clone())
  const terminal=/^Tanque_T0[12]$/.test(b.name)
   ?new T.Vector3(.268,.337,h+.825)
   :new T.Vector3(.752,.286,h+.438)
  assert.ok(local.distanceTo(terminal)<.001,r.cable+' not on instrument terminal')
  assert.ok(b.worldToLocal(path.at(-2).clone()).x>terminal.x,r.cable+' wrong approach')
 }
 let length=0
 // Internal runs through a device casing are intentional. Check that the
 // centre line avoids other stations at the starting pose of the plant.
 const exclude=new Set([station(a),station(b)])
 for(let i=1;i<path.length;i++){
  const u=path[i-1],v=path[i],span=u.distanceTo(v)
  assert.ok(span>.001)
  length+=span
  ray.near=.00001
  ray.far=span-.00001
  ray.set(u,v.clone().sub(u).normalize())
  segments.push({cable:r.cable,box:new T.Box3().setFromPoints([u,v]),
   cast:new T.Raycaster(u,v.clone().sub(u).normalize(),0,span)})
  for(const hit of ray.intersectObjects(meshes,false))
   assert.ok(exclude.has(station(hit.object)),r.cable+' crosses '+hit.object.parent.name)
 }
 assert.ok(Math.abs(length-parseFloat(r.length.replace(',','.')))<.00051,r.cable+' length')
}
const only=wiring.filter({mode:'only',cable:'W-FILL-01'})
assert.equal(only.rows.filter(x=>x.visible).length,4)
const single=wiring.filter({id:'NC07-FILL-01-1'})
assert.deepEqual(single.rows.filter(x=>x.visible).map(x=>x.target),['Terminal_FILL'])
const saved=JSON.parse(JSON.stringify(wiring.save()))
wiring.load([])
assert.equal(wiring.restore(saved).rows.filter(r=>r.connected).length,147)
wiring.dispose()
assert.equal(view.wiringOnly,false)
console.log('Nova Cola EPLAN',rows.length,'conductors,',cables.size,'cables,',pins.size,'terminals. Max mesh gap',(1000*maximum).toFixed(3),'mm')

// Check the PET transfer on each run. --motion also sweeps the entire cycle
// against animated machinery and the three operator rigs. These are centre
// lines at discrete poses, not physical collision volumes for the harness.
const sweep=process.argv.includes('--motion')
const jobs=sweep?await operators(doc):[]
const animated=[],nodes=[]
root.traverse(o=>{if(o.userData.keys?.length)nodes.push(o)})
root.traverseVisible(mesh=>{
 if(!mesh.isMesh)return
 for(let o=mesh;o;o=o.parent){
  if(!o.userData.keys?.length&&!o.userData.person)continue
  animated.push({mesh,box:new T.Box3()})
  break
 }
})
const frames=sweep?Array.from({length:1201},(_,i)=>i):[68,72,76,216,222,228]
for(const frame of frames){
 for(const o of nodes)applyAt(o,frame)
 for(const j of jobs)j.update(frame)
 root.updateMatrixWorld(true)
 for(const {mesh,box} of animated){
  if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox()
  box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld)
 }
 for(const segment of segments)for(const {mesh,box} of animated){
  if(!box.intersectsBox(segment.box))continue
  assert.equal(segment.cast.intersectObject(mesh,false).length,0,
   segment.cable+' intersects '+mesh.parent.name+'/'+mesh.name+' at frame '+frame)
 }
}
console.log('Motion check',segments.length,'segments,',animated.length,'meshes,',frames.length,'frames')
