import './node-effector.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {cloneUSDTool,loadUSDTool} from '../../src/physical/usd-effector.js'
import {nativeGrip} from '../../src/physical/native-grip.js'
import {lensAngle} from '../../src/physical/cell.js'
import {makeArm} from '../../src/physical/arm.js'

async function load(file){
 const bytes=await readFile(new URL('../../assets/nvidia/'+file,import.meta.url))
 return (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')).scene
}
const ids=['hand-e','2f-85','2f-140']
const create=(id,spec)=>nativeGrip(id,spec,cloneUSDTool(id))
const cells={
 color:{mount:.1034,open:.08,grip:.054,height:.054},
 formas:{mount:.1034,open:.056,grip:.036,height:.032},
 mezcla:{mount:.1384,open:.027,grip:.017,height:.018}
}

for(const id of ids)for(const [mode,spec] of Object.entries(cells))test(id+' · USD jaw travel, part clearance and D405 field · '+mode,async()=>{
 await loadUSDTool(id)
 const tool=create(id,spec)
 const {root,update,dispose,opening}=tool
 if(id==='hand-e'&&mode==='color'){
  assert.equal(tool.canPick,false)
  assert.match(tool.toolWarning,/54 mm.*50 mm/)
  update(.054)
  assert.ok(Math.abs(tool.aperture-.05)<1e-8)
  dispose()
  return
 }
 assert.equal(tool.canPick,true)
 assert.ok(opening>spec.grip)
 const halfLength=mode==='color'?.027:.018
 const partTop=spec.height/2+.0004
 const tan=Math.tan(lensAngle*Math.PI/360)
 const p=new T.Vector3(),ray=new T.Raycaster()
 let lidClearance=Infinity,cameraClearance=Infinity
 for(let i=0;i<=10;i++){
  const gap=T.MathUtils.lerp(opening,spec.grip,i/10)
  update(gap)
  const limit=id==='hand-e'?.025:T.MathUtils.degToRad(id==='2f-85'?47:45)
  assert.ok(tool.position>=0&&tool.position<=limit+1e-8)
  root.updateMatrixWorld(true)
  for(const sign of [-1,1]){
   ray.set(new T.Vector3(),new T.Vector3(0,sign,0))
   const hit=ray.intersectObject(root,true)[0]
   assert.ok(hit&&Math.abs(hit.distance-gap/2)<.00001,'Each pad meets its commanded plane at the TCP')
  }
  root.traverse(o=>{
   if(!o.isMesh)return
   const vertices=o.geometry.attributes.position
   for(let j=0;j<vertices.count;j++){
    p.fromBufferAttribute(vertices,j).applyMatrix4(o.matrixWorld)
    // The D405 is 85 mm in +X and 73 mm in +Z from the TCP. Its vertical
    // image axis is parallel to X. Every vertex must stay behind this plane.
    cameraClearance=Math.min(cameraClearance,.085+(p.z-.073)*tan-p.x)
    // Include the underside of both moving carriages and their fasteners.
    // Skip only the 0.1 mm contact tolerance along each gripping face.
    if(Math.abs(p.x)<halfLength&&Math.abs(p.y)<spec.grip/2-.0001)
     lidClearance=Math.min(lidClearance,p.z-partTop)
   }
  })
 }
 assert.ok(cameraClearance>.015,'The tool clears the D405 field by at least 15 mm')
 assert.ok(lidClearance>.0005,'The tool clears the part top by at least 0.5 mm')
 const bounds=new T.Box3().setFromObject(root,true)
 // The 2F mounting screws protrude 3.356 mm through the flange.
 assert.ok(Math.abs(bounds.max.z-tool.mount)<.0034,'Wrist flange')
 assert.ok(bounds.min.z+spec.height/2>0,'Fingertips clear the floor')
 const block=new T.Mesh(new T.BoxGeometry(halfLength*2,spec.grip,spec.height),new T.MeshStandardMaterial())
 block.position.z=.0004
 assert.equal(tool.confirm(block),true)
 block.position.y=.007
 assert.equal(tool.confirm(block),false)
 dispose()
})

test('Hand-E · two Panda wrists move independently with a shared USD template',async()=>{
 await loadUSDTool('hand-e')
 const parts=await Promise.all([load('panda.glb'),load('panda.glb')])
 const [a,b]=parts.map(p=>makeArm(p,true))
 for(const arm of [a,b])arm.setEffector('hand-e',spec=>create('hand-e',spec))
 const mount=arm=>arm.tcp.getObjectByName('hand-e')
 const slide=arm=>mount(arm).getObjectByName('left_gripper')
 const initial=slide(b).position.z
 assert.ok(a.pose(.42,-.08,.009,.017,1.04)<1e-6)
 assert.notEqual(slide(a).position.z,initial)
 assert.equal(slide(b).position.z,initial)
 const mesh=arm=>slide(arm).getObjectByProperty('isMesh',true)
 assert.equal(mesh(a).geometry,mesh(b).geometry)
 a.setEffector('parallel')
 assert.equal(mount(a),undefined)
 assert.ok(b.pose(.33,.04,.16,.017,-.73)<1e-6)
 assert.notEqual(slide(b).position.z,initial)
 b.setEffector('parallel')
})

test('Panda · solve the real flange distance at observation, pickup and delivery',async()=>{
 const arm=makeArm(await load('panda.glb'),true)
 for(const id of ids){
  await loadUSDTool(id)
  arm.setEffector(id,spec=>create(id,spec))
  assert.ok(arm.pose(.345,0,.32,arm.opening)<1e-6)
  for(const x of [.311,.55])for(const y of [-.22,.13]){
   for(const z of [.009,.17])assert.ok(arm.pose(x,y,z,.017,-.5)<1e-6)
  }
  assert.ok(arm.pose(.54,.26,.017,.017,0)<1e-6)
 }
 arm.dispose()
})

test('Generic USD · authored flange and approach are mounted rigidly, with picking disabled',()=>{
 for(const axis of ['+X','-X','+Y','-Y','+Z','-Z']){
  const model=new T.Group()
  model.add(new T.Mesh(new T.BoxGeometry(.04,.06,.12)))
  model.userData={approach:axis,roll:23,flange:[0,0,0]}
  const tool=nativeGrip('simready:fixture',cells.mezcla,model)
  assert.equal(tool.canPick,false)
  assert.ok(tool.toolWarning)
  const point=model.localToWorld(new T.Vector3())
  const forward=new T.Vector3().setComponent('XYZ'.indexOf(axis[1]),axis[0]==='+'?1:-1)
  assert.ok(point.distanceTo(new T.Vector3(0,0,tool.mount))<1e-8)
  assert.ok(forward.transformDirection(model.matrixWorld).distanceTo(new T.Vector3(0,0,-1))<1e-8)
  assert.ok(Math.abs(model.matrixWorld.determinant()-1)<1e-8)
  tool.dispose()
 }
})

test('A long visual attachment leaves the current wrist pose intact',async()=>{
 const arm=makeArm(await load('panda.glb'),true)
 assert.ok(arm.pose(.319,-.048,.307,.027)<1e-6)
 arm.hand.updateWorldMatrix(true,false)
 const original=arm.hand.matrixWorld.clone()
 const model=new T.Group()
 model.add(new T.Mesh(new T.BoxGeometry(.04,.04,1.2)))
 arm.setEffector('simready:long',options=>nativeGrip('simready:long',options,model))
 arm.hand.updateWorldMatrix(true,false)
 assert.ok(arm.hand.matrixWorld.equals(original))
 assert.equal(arm.canPick,false)
 assert.ok(arm.toolWarning)
 const flange=model.localToWorld(new T.Vector3(0,0,-.6))
 assert.ok(flange.distanceTo(new T.Vector3().setFromMatrixPosition(original))<1e-6)
 arm.dispose()
})

// Two carriages with separately authored, fixed pads. The initial USD pose
// is midway through travel, and the arbitrary prim names carry no semantics.
function opposedFixture(){
 const model=new T.Group(),base=new T.Group()
 base.userData.path='/x';model.add(base)
 base.add(new T.Mesh(new T.BoxGeometry(.04,.1,.04)))
 const axes=[],pads=[]
 for(const sign of [1,-1]){
  const link=new T.Group(),pad=new T.Mesh(new T.BoxGeometry(.018,.008,.04))
  const axis=new T.Group(),fixed=new T.Group(),rotation=sign===1?[1,0,0,0]:[0,0,0,1]
  link.userData.path='/a'+sign
  link.position.set(0,sign*.02,.06)
  link.add(new T.Mesh(new T.BoxGeometry(.015,.006,.003)))
  link.quaternion.set(rotation[1],rotation[2],rotation[3],rotation[0])
  pad.position.set(0,sign*.024,.08);pad.userData.path='/b'+sign
  axis.userData.joint={type:'prismatic',body0:'/x',body1:link.userData.path,
   axis:'Y',localPos0:[0,0,.06],localRot0:rotation,localPos1:[0,0,0],localRot1:[1,0,0,0],
   lowerLimit:.01,upperLimit:.04,enabled:true}
  fixed.userData.joint={type:'fixed',body0:link.userData.path,body1:pad.userData.path}
  axes.push(axis.userData.joint);pads.push(pad)
  model.add(link,pad,axis,fixed)
 }
 return {model,axes,pads}
}

test('Unlisted USD · two opposite slides follow their real travel and require bilateral mesh contact',()=>{
 const {model,pads,axes}=opposedFixture()
 const metadata=JSON.stringify(axes)
 const tool=nativeGrip('simready:unknown',cells.formas,model)
 assert.equal(tool.controller,'opposed-slides')
 assert.equal(tool.canPick,true)
 const block=new T.Mesh(new T.BoxGeometry(.036,.036,.032))
 assert.equal(tool.confirm(block),false)
 for(const gap of [0,.15,.051,.036]){
  tool.update(gap)
  for(const pad of pads){
   assert.ok(Math.abs(Math.abs(pad.position.y)-.004-T.MathUtils.clamp(gap/2,.01,.04))<1e-8)
  }
 }
 const world=new T.Group()
 world.position.set(5,-3,1);world.rotation.set(.11,.45,-.82);world.scale.setScalar(1000)
 world.add(tool.root,block)
 assert.equal(tool.confirm(block),true)
 block.position.y=.004
 assert.equal(tool.confirm(block),false)
 block.position.y=0;pads[0].position.x=.04
 assert.equal(tool.confirm(block),false)
 assert.equal(JSON.stringify(axes),metadata)
 tool.dispose()
})

test('Unlisted USD · insufficient jaw stroke prevents picking even on a recognized mechanism',()=>{
 const {model}=opposedFixture()
 const tool=nativeGrip('simready:unknown',cells.mezcla,model)
 assert.equal(tool.controller,'opposed-slides')
 assert.equal(tool.canPick,false)
 assert.match(tool.toolWarning,/17 mm.*20–80 mm/)
 tool.dispose()
})

test('Unlisted USD · a mechanism beyond the Panda workspace gets a visual mount',async()=>{
 const arm=makeArm(await load('panda.glb'),false,cells.formas)
 assert.ok(arm.pose(.319,-.048,.307,.056)<1e-6)
 const original=arm.hand.getWorldPosition(new T.Vector3())
 const {model,pads}=opposedFixture()
 for(const pad of pads)pad.position.z+=1
 arm.setEffector('simready:unknown',spec=>{
  const tool=nativeGrip('simready:unknown',spec,model)
  assert.equal(tool.controller,'opposed-slides')
  return tool
 })
 assert.equal(arm.gripController,'visual')
 assert.equal(arm.canPick,false)
 assert.ok(arm.toolWarning)
 assert.ok(arm.hand.getWorldPosition(new T.Vector3()).distanceTo(original)<1e-8)
 arm.dispose()
})

test('Unlisted USD · unsupported links, invalid limits and missing contact pads stay visual',()=>{
 for(const change of [
  ({axes})=>{axes[0].type='revolute'},
  ({axes})=>{axes[0].upperLimit=Infinity},
  ({axes})=>{axes[0].upperLimit=.005},
  ({axes})=>{axes[0].axis='X'},
  ({axes})=>{axes[0].localRot1=[0,1,0,0]},
  ({axes})=>{axes[1].localRot0=[1,0,0,0]},
  ({axes})=>{axes[0].enabled=false},
  ({pads})=>{pads[0].position.x=.06},
  ({model})=>{
   const obstruction=new T.Mesh(new T.BoxGeometry(.012,.012,.09))
   obstruction.position.z=.045;model.add(obstruction)
  },
  ({model})=>{model.userData.roll=90},
  ({model})=>{model.userData.metersPerUnit=.001}
 ]){
  const fixture=opposedFixture()
  change(fixture)
  const initial=fixture.pads.map(p=>p.position.clone())
  const tool=nativeGrip('simready:unknown',cells.formas,fixture.model)
  assert.equal(tool.controller,'visual')
  assert.equal(tool.canPick,false)
  assert.deepEqual(fixture.pads.map(p=>p.position),initial)
  tool.dispose()
 }
})
