import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {buildPlant} from '../../src/factory/factory.js'
import {applyVacuum,previewVacuum} from '../../src/physical/vacuum-head.js'
import {createR03Rig} from '../../src/physical/r03-rig.js'
import {mountStations} from '../../src/physical/station-panel.js'

const plant=readFileSync(new URL('../../assets/plant/plant.bin',import.meta.url))
const robotName='R03_Descarga_FANUC_M710iC_50E'
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' != '+y)
function expectHead(robot,id){
 const wrist=robot.getObjectByName('J6_link')
 const heads=wrist.children.filter(o=>/^Pad[46]$/.test(o.name))
 assert.equal(heads.length,2)
 assert.deepEqual(heads.filter(o=>o.visible).map(o=>o.name.toLowerCase()),[id])
 const tcp=wrist.getObjectByName('TCP')
 assert.equal(tcp.parent,wrist)
 assert.deepEqual(tcp.position.toArray(),[.383,0,0])
 assert.deepEqual(tcp.quaternion.toArray(),[0,0,0,1])
 return heads.find(o=>o.visible)
}

test('Vacuum catalog · independent metric previews with four or six contacts at z=0',()=>{
 for(const id of ['pad4','pad6']){
  const tool=previewVacuum(id),copy=previewVacuum(id)
  assert.ok(tool.isGroup)
  const bounds=new T.Box3().setFromObject(tool)
  near(bounds.min.z,0);near(bounds.max.z,.213)
  near(bounds.min.x,-.127);near(bounds.max.x,.127)
  near(bounds.min.y,-.16);near(bounds.max.y,.16)
  for(const x of [-.087,.087])for(const y of [-.12,0,.12]){
   const ray=new T.Raycaster(new T.Vector3(x,y,-.02),new T.Vector3(0,0,1))
   const hit=ray.intersectObject(tool)[0]
   near(hit.point.z,id==='pad4'&&y===0?.085:0)
  }
  for(const o of tool.children){
   const other=copy.getObjectByName(o.name)
   assert.notEqual(o.geometry,other.geometry)
   assert.notEqual(o.material,other.material)
   o.geometry.dispose();o.material.dispose()
   other.geometry.dispose();other.material.dispose()
  }
 }
 assert.throws(()=>previewVacuum('unknown'),RangeError)
})

// RGB and detector outputs are fixtures. The projection, depth rays, carton
// localization, joints and planner request use the installed station assets.
function checkWrist(doc,view,swap,yawDeg){
 const rig=createR03Rig({doc,view,yawDeg,sensorFactory:()=>()=>({toDataURL:()=>'frame'})})
 try{
  const wrist=rig.robot.getObjectByName('J6_link'),tcp=wrist.getObjectByName('TCP')
  const saved=tcp.matrixWorld.clone()
  let first
  for(const id of ['pad4','pad6','pad4']){
   swap(id)
   const frame=rig.capture(),head=expectHead(rig.robot,id)
   assert.ok(tcp.matrixWorld.equals(saved))
   const goal=rig.locate({found:true,bbox:[.188,.244,.809,.757],center:[.4985,.5005]})
   const request=rig.request(goal)
   const result={world:frame.world,projection:frame.projection,request}
   if(first)assert.deepEqual(result,first)
   first??=result
   const p=new T.Vector3()
   head.traverseVisible(mesh=>{
    if(!mesh.isMesh)return
    const points=mesh.geometry.attributes.position
    for(let i=0;i<points.count;i++){
     p.fromBufferAttribute(points,i).applyMatrix4(mesh.matrixWorld).project(rig.camera)
     assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))>1,'Head obstructs the wrist camera')
    }
   })
  }
 }finally{rig.dispose()}
}

test('Factory · interchangeable heads share the wrist frame, depth and TCP',()=>{
 const doc=buildPlant(plant),view={scene:new T.Scene(),invalidate(){}}
 view.scene.add(doc.root)
 const arms=[]
 doc.root.traverse(o=>{if(/^R\d\d_.*FANUC_M710iC_50E$/.test(o.name))arms.push(o)})
 assert.equal(arms.length,4)
 for(const robot of arms){
  const original=expectHead(robot,'pad4')
  assert.ok(applyVacuum(robot,'pad6'))
  const replacement=expectHead(robot,'pad6')
  assert.equal(applyVacuum(robot,'invalid'),false)
  assert.ok(applyVacuum(robot,'pad6'))
  assert.equal(expectHead(robot,'pad6'),replacement)
  assert.ok(applyVacuum(robot))
  assert.equal(expectHead(robot,'pad4'),original)
 }
 const robot=doc.root.getObjectByName(robotName)
 for(const yaw of [-18,0,18])checkWrist(doc,view,id=>applyVacuum(robot,id),yaw)
})

test('Inserted FANUC · restore, refresh and undo a head change without rebuilding the station',async t=>{
 t.mock.method(globalThis,'fetch',async path=>{
  assert.match(path,/^\.\/plant\.bin(?:\?|$)/)
  return new Response(plant)
 })
 const view={scene:new T.Scene(),invalidate(){}},root=new T.Group(),marker=new T.Group()
 root.add(marker);view.scene.add(root)
 marker.position.set(1,-2,.1);marker.rotation.z=.38
 marker.userData={aiStation:{version:1},endTool:'pad6'}
 const objects=new Map([[marker.uuid,marker]])
 const editor=mountStations({view,doc:()=>({root,axis:'Z',unit:1}),objects:()=>objects,
  selected:()=>marker,notice:assert.fail,blocked:()=>false})
 editor.refresh()
 await editor.ready()
 const session=editor.acquire()
 try{
  const robot=session.root.getObjectByName(robotName)
  expectHead(robot,'pad6')
  checkWrist(session.doc,view,id=>{
   if(id==='pad4')delete marker.userData.endTool
   else marker.userData.endTool=id
   editor.refresh()
  },18)
  assert.equal(session.root.getObjectByName(robotName),robot)
  expectHead(robot,'pad4')
 }finally{session.release();editor.reset()}
})
