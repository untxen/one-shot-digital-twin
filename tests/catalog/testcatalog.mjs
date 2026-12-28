import '../openusd/node-usd.mjs'
import {search,fetchPackage} from '../../src/catalog/catalog.js'
const {processUSD}=await import('../../src/openusd/usd-worker.js')
const s=new AbortController().signal
const hits=await search(process.argv[2]||'palet',0,s)
console.log(hits.length,hits.slice(0,5).map(x=>[x.name,x.dataset,!!x.image]))
const hit=hits[Number(process.argv[3]||0)]
const source=await fetchPackage(hit,()=>{},s)
console.log('package',hit.url,source.license,Object.keys(source.files).length)
const d=await processUSD(source)
console.log('stage',d.stage,d.unit,d.elements.length,d.layers.length,d.missing.slice(0,3),'bodies',d.physics.rigidBodies.map(o=>o.path).slice(0,4),d.joints.length,d.physics.articulationRoots.length)
console.log(d.joints.slice(0,3).map(j=>[j.typeName,j.body0,j.body1,j.axis,j.lowerLimit,j.upperLimit,j.localRot0,j.localRot1]))
console.log(d.view.prims.filter(x=>x.typeName==='Mesh').slice(0,2).map(p=>p.path))
if(d.joints.length){
 const {nativeScene}=await import('../../src/openusd/io.js')
 const {makeRobot}=await import('../../src/robots/kinematics.js')
 const {simulate}=await import('../../src/physics/physics.js')
 const doc=nativeScene(d,source);doc.source=source
 const map=new Map();doc.root.traverse(o=>map.set(o.uuid,o))
 const robot=makeRobot(doc,map)
 if(!robot)throw Error('No chain')
 console.log('axes',robot.axes.map(e=>[e.o.name,e.value]),'tip',robot.end.b.name,robot.worldTip().toArray())
 const sim=await simulate(doc,map,robot)
 robot.set(robot.axes[0],robot.axes[0].home+9)
 if(robot.axes[1])robot.set(robot.axes[1],robot.axes[1].home+5)
 const target=robot.worldTip().clone();robot.reset()
 console.log('goal',target.toArray(),'solved error',robot.inverse(target))
 for(let i=0;i<60;i++)sim.step(1/60)
 console.log('after 1 s',robot.worldTip().distanceTo(target),robot.axes.map(e=>e.value))
 if(robot.worldTip().distanceTo(target)*doc.unit>.002)throw Error('IK residual')
 sim.stop()
 const {generate}=await import('../../src/openusd/write.js')
 for(const e of robot.links){
  e.b.userData.transformed=true
  if(e.j.type!=='fixed'){e.j.drive=true;e.j.target=e.value;e.o.userData.jointEdit=true}
 }
 const update=await processUSD({files:{...source.files,'EDIT.usda':generate(doc)},path:'EDIT.usda'})
 const reread=nativeScene(update,source);const idx=new Map();reread.root.traverse(o=>idx.set(o.uuid,o))
 const rebuilt=makeRobot(reread,idx)
 console.log('reread',rebuilt.axes.map(e=>e.value),'error',rebuilt.worldTip().distanceTo(target))
}
process.exit(0)


