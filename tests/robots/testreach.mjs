import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {assembly,group} from '../../src/robots/robot.js'
import {buildPlant} from '../../src/factory/factory.js'
import {applyAt} from '../../src/scene/animation.js'
import {generate} from '../../src/openusd/write.js'
import {robotReaches,reachFor} from '../../src/robots/robot-reach.js'

const index=doc=>{
 const m=new Map()
 doc.root.traverse(o=>m.set(o.uuid,o))
 return m
}
const v=a=>new Vector3().fromArray(a)
function near(a,b,tolerance=1e-5){
 assert.ok(Math.abs(a-b)<tolerance,a+' ≠ '+b)
}
function checkFactory(doc){
 const map=index(doc)
 const snapshot=()=>[...map.values()].map(o=>[...o.position,...o.quaternion,...o.scale,...o.matrixWorld.elements])
 const before=snapshot()
 const list=robotReaches(doc,map)
 assert.deepEqual(snapshot(),before)
 assert.equal(list.length,5)
 assert.equal(list.filter(r=>r.name.includes('FANUC')).length,4)
 assert.equal(reachFor(null,list),null)
 assert.equal(reachFor(doc.root,list),null)
 for(const r of list){
  const fanuc=r.name.includes('FANUC'),root=map.get(r.id)
  assert.equal(r.axes,6)
  assert.equal(r.arm,r.nominal)
  near(r.arm,fanuc?2.05:1.30)
  near(r.tool,fanuc ? .383 : .19)
  near(r.reach,fanuc?2.433:1.49)
  near(r.center[2],fanuc ? .81 : 1.0965)
  near(r.mount[2],fanuc ? .245 : .815)
  assert.match(r.source,/^https:/)
  assert.equal(reachFor(root.getObjectByName('TCP'),list),r)
  assert.equal(reachFor(root.getObjectByProperty('isMesh',true),list),r)
  assert.equal(reachFor(r.members.map(id=>map.get(id)).find(o=>o.userData.joint),list),r)
  const base=map.get(r.base)
  near(base.localToWorld(v(r.localMount)).distanceTo(v(r.mount)),0)
  near(base.localToWorld(v(r.localCenter)).distanceTo(v(r.center)),0)
 }
 for(const frame of [0,30,150,240,480]){
  for(const o of map.values())if(o.userData.keys?.length)applyAt(o,frame)
  for(const r of robotReaches(doc,map)){
   const tcp=map.get(r.id).getObjectByName('TCP').getWorldPosition(new Vector3())
   near(r.reach,list.find(before=>before.id===r.id).reach)
   assert.ok(tcp.distanceTo(v(r.center))*doc.unit<=r.reach+.0001,r.name+' at frame '+frame)
  }
 }
 const first=list.find(r=>r.name.includes('FANUC'))
 map.get(first.id).scale.multiplyScalar(2)
 const scaled=robotReaches(doc,map).find(r=>r.id===first.id)
 assert.equal(scaled.nominal,null)
 near(scaled.tool,first.tool*2)
}
checkFactory(buildPlant(readFileSync('assets/plant/plant.bin')))

const demo=assembly(),demoMap=index(demo),records=robotReaches(demo,demoMap)
assert.equal(records.length,1)
const [arm]=records
assert.equal(arm.axes,5)
assert.equal(reachFor(demo.selected,records),arm)
near(v(arm.center).distanceTo(v([-.93,0,1.313])),0)
near(arm.arm,Math.hypot(.98,2.517)+Math.hypot(3.052,.4)+Math.hypot(.788,1.04))
near(arm.tool,.87)
const moving=demoMap.get(arm.id)
moving.position.set(1,2,3)
moving.rotation.z=Math.PI/3
const moved=robotReaches(demo,demoMap)[0]
near(moved.reach,arm.reach)
near(demoMap.get(moved.base).localToWorld(v(arm.localCenter)).distanceTo(v(moved.center)),0)

// Two bodies connected to a base. The joint prims are siblings of the robot.
function fixture(axis,unit){
 const root=group(''),world=group('World',root),robot=group('Robot_Celda',world,[2/unit,3/unit,4/unit])
 const base=group('Base',robot),a=group('A',robot,[0,0,.4/unit]),b=group('B',robot,[.85/unit,0,.4/unit])
 group('TCP',b,[.15/unit,0,0])
 if(axis==='Y')robot.rotation.x=-Math.PI/2
 function connect(name,a,b,pos0){
  group(name,world).userData={kind:'PhysicsRevoluteJoint',joint:{
   type:'revolute',a:a.uuid,b:b.uuid,axis:'Z',min:-90,max:90,enabled:true,pos0,pos1:[0,0,0]}}
 }
 connect('J1',base,a,[0,0,.4/unit])
 connect('J2',a,b,[.85/unit,0,0])
 return {root,axis,unit,start:0,end:240,fps:24}
}
function checkImport(doc,axis,unit){
 assert.equal(doc.axis,axis)
 near(doc.unit,unit)
 const map=index(doc),list=robotReaches(doc,map)
 assert.equal(list.length,1)
 const [r]=list
 near(r.tool,.15)
 near(r.reach,1)
 near(v(r.center).multiplyScalar(unit).distanceTo(v(axis==='Y'?[2,3.4,4]:[2,3,4.4])),0)
 assert.equal(reachFor(doc.root.getObjectByName('J1'),list),r)
 assert.equal(reachFor(doc.root.getObjectByName('TCP'),list),r)
}
{
 const doc=fixture('Z',.01),get=name=>doc.root.getObjectByName(name)
 const measure=()=>robotReaches(doc,index(doc))
 const j=get('J2').userData.joint
 j.type='prismatic';j.max=20;j.min=-5
 near(measure()[0].reach,1.20)
 j.type='fixed'
 near(measure()[0].reach,1)
 j.enabled=false
 assert.equal(measure().length,0)
 j.enabled=true;j.type='revolute'
 const {a,b,pos0,pos1}=j
 Object.assign(j,{a:b,b:a,pos0:pos1,pos1:pos0})
 get('Base').userData.body={mode:'fixed'}
 near(measure()[0].reach,1)
 group('Loop',doc.root).userData.joint={type:'fixed',enabled:true,a:get('B').uuid,b:get('Base').uuid}
 assert.equal(measure().length,0)
}
const factoryUSD=process.argv.includes('--factory-usdz')
const native=process.argv.includes('--usd')||factoryUSD
if(native)await import('../openusd/node-usd.mjs')
const {readStage,nativeScene}=await import('../../src/openusd/io.js')
const processUSD=native?(await import('../../src/openusd/usd-worker.js')).processUSD:null
if(factoryUSD){
 const {unzipSync}=await import('fflate')
 const files=unzipSync(readFileSync('examples/Nova_Cola_07.usdz'))
 const src={path:Object.keys(files)[0],files}
 const doc=nativeScene(await processUSD(src),src)
 checkFactory(doc)
 console.log('Robot reach OK · Nova_Cola_07.usdz')
 process.exit(0)
}
for(const axis of ['Y','Z'])for(const unit of [1,.01,.001]){
 const doc=fixture(axis,unit)
 checkImport(doc,axis,unit)
 const path='Brazo.usda',src={path,files:{[path]:new TextEncoder().encode(generate(doc))}}
 checkImport(await readStage(src),axis,unit)
 if(native)checkImport(nativeScene(await processUSD(src),src),axis,unit)
}
console.log('Robot reach OK · factory, demo, USDA Y/Z in m, cm and mm'+(native?' · native OpenUSD':''))
if(native)process.exit(0)
