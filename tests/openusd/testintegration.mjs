import './node-usd.mjs'
import * as T from 'three'
import {writeFileSync as write} from 'node:fs'
import {search,fetchPackage} from '../../src/catalog/catalog.js'
const {processUSD}=await import('../../src/openusd/usd-worker.js')
import {assembly,group} from '../../src/robots/robot.js'
import {generate} from '../../src/openusd/write.js'
const {nativeScene,writeStage,filesFor}=await import('../../src/openusd/io.js')
import {makeRobot} from '../../src/robots/kinematics.js'
import {simulate} from '../../src/physics/physics.js'
import assert from 'node:assert/strict'
const doc=assembly(),s=new AbortController().signal
const hit=(await search('wooden pallet',0,s))[0],src=await fetchPackage(hit,()=>{},s)
const asset=nativeScene(await processUSD(src),src)
const prefix='SimReady/'+hit.rev+'/',path=prefix+src.path
const wrapper=group('Pallet',doc.root.children[0],[1.2,0,0])
wrapper.userData.catalog={path,license:src.license,url:hit.url}
doc.packages=new Map([[path,{prefix,source:src}]])
const r=asset.root.children.find(o=>o.name===asset.dp);wrapper.add(r);r.userData.ref={path,prim:r.userData.orig}
const map=new Map();doc.root.traverse(o=>map.set(o.uuid,o))
const robot=makeRobot(doc,map),sim=await simulate(doc,map,robot)
const target=new T.Vector3(1.63,.18,2.1)
assert.ok(robot.inverse(target)<.001)
for(let i=0;i<60;i++)sim.step(1/60)
console.log('ik',robot.worldTip().toArray(),'error',robot.worldTip().distanceTo(target))
assert.ok(robot.worldTip().distanceTo(target)<.001)
for(const e of robot.axes)e.j.target=e.value
sim.stop()
const pkg=await writeStage(doc,'usdz')
write('../integrated.usdz',pkg)
console.log('USDZ',pkg.length)
const model=await processUSD({files:{'integrated.usdz':pkg},path:'integrated.usdz'})
console.log('roundtrip',model.elements.length,model.materials.length,model.joints.length,model.joints[0].drive)
assert.equal(model.elements.length,37)
assert.equal(model.joints.length,5)
assert.ok(Math.abs(model.joints[0].drive.targetPosition-robot.axes[0].value)<1e-4)
const text=generate(doc),files={...filesFor(doc),'Axis.usda':text},source={files,path:'Axis.usda'}
const read=nativeScene(await processUSD(source),source);read.source=source
const arm=read.root.getObjectByName('Antebrazo')
arm.position.x=-1.52;arm.userData.transformed=true
const j=read.root.getObjectByName('Giro_base')
j.userData.joint.target=14;j.userData.jointEdit=true
files['Override.usda']=generate(read)
const update=await processUSD({files,path:'Override.usda'})
console.log('edit',update.joints[0].drive,update.view.prims.find(o=>o.name==='Antebrazo').localMatrix)
assert.equal(update.joints[0].drive.targetPosition,14)
console.log('ok')
process.exit(0)
