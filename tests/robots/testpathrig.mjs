import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Scene,Vector3 as V,CatmullRomCurve3,Quaternion} from 'three'
import {makeRobot} from '../../src/robots/kinematics.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {assembly,group} from '../../src/robots/robot.js'
import {makePathRig} from '../../src/robots/path-rig.js'
import {robotIndex} from '../../src/editor/scene-objects.js'
import {buildPlant} from '../../src/factory/factory.js'
import {applyAt} from '../../src/scene/animation.js'
import {mountStations} from '../../src/physical/station-panel.js'
import {mountPandas} from '../../src/physical/panda-panel.js'
import {createPandaCell} from '../../src/physical/cell.js'

function graph(doc){
 const map=new Map()
 doc.root.traverse(o=>map.set(o.uuid,o))
 return map
}
const robots=(doc,map)=>[...new Set(robotIndex(doc,map,o=>o.name).values())]
const poses=objects=>objects.map(o=>[...o.position,...o.quaternion,...o.scale])
const yaw=angle=>new Quaternion().setFromAxisAngle(new V(0,0,1),angle)
function oriented(rig,points,angles){
 const initial=rig.orientation()
 const turns=angles.map(a=>yaw(a*Math.PI/180).multiply(initial))
 const curve=new CatmullRomCurve3(points.map(p=>new V(...p)))
 for(let i=0;i<=100;i++){
  const j=Math.min(3,Math.floor(i/25)),q=turns[j].clone().slerp(turns[j+1],i/25-j)
  const goal=curve.getPoint(i/100)
  assert.ok(rig.move(goal,q)<.00051)
  assert.ok(rig.tcp().distanceTo(goal)<.00051)
  assert.ok(rig.orientation().angleTo(q)<.0001)
  assert.ok(rig.axes.every(a=>a.value>=a.min&&a.value<=a.max))
 }
}
function follow(rig,points){
 const spline=new CatmullRomCurve3(points.map(p=>new V(...p)))
 for(let i=0;i<=80;i++){
  const p=spline.getPointAt(i/80)
  const error=rig.move(p)
  assert.ok(error<.0005,'TCP residual '+error)
  assert.ok(Math.abs(error-rig.tcp().distanceTo(p))<1e-10)
  assert.ok(rig.axes.every(a=>a.value>=a.min&&a.value<=a.max))
 }
}

test('Demo arm · teach by joint angle, follow a spline, report misses and restore without drift',()=>{
 const doc=assembly(),map=graph(doc),[owner]=robots(doc,map)
 const nodes=[...map.values()],before=poses(nodes),rig=makePathRig(doc,map,owner)
 assert.equal(rig.axes.length,5)
 assert.deepEqual(rig.tcp().toArray(),[1.93,0,1.52])
 assert.ok(rig.scale>2)
 const home=rig.tcp(),next=rig.setAxis(0,40)
 assert.equal(rig.axes[0].value,40)
 assert.ok(next.distanceTo(home)>1)
 assert.ok(rig.tcp().equals(next))
 assert.ok(rig.reset().equals(home))
 assert.deepEqual(poses(nodes),before)
 follow(rig,[[1.93,0,1.52],[1.68,-.70,2.1],[1.12,-1.24,2.5],[.32,-1.57,1.98],[-.16,-1.82,1.25]])
 assert.ok(rig.move(new V(1000,3,-2))>900)
 const last=rig.tcp()
 assert.equal(rig.move(new V(NaN,0,0)),Infinity)
 assert.ok(last.equals(rig.tcp()))
 rig.stop()
 assert.deepEqual(poses(nodes),before)
 // Moving across the back of the base used to leave J1 at -110° and miss
 // the next reachable point by 2.46 m even after returning to the front.
 for(const p of [[-1.206,-1.059,1.65],[-.862,1.86,1.65],[1.603,.343,1.65],[-.862,1.86,1.65],
  [-.71,1.8,1.65],[-.71,1.8,2.1],[1.425,1.8,2.1],[1.425,-.72,2.1],[1.425,-.72,2.03]])
  assert.ok(rig.move(new V(...p))<.0005)
 rig.stop()
 // The same mesh can be added to another stage with a replacement tool.
 doc.demo=false
 assert.ok(makePathRig(doc,map,owner).tcp().equals(home))
 const tool=new V(1.93,0,1.33)
 const swapped=makePathRig(doc,map,owner,{tools:{pathTip:()=>tool.clone()}})
 assert.ok(swapped.tcp().distanceTo(tool)<1e-12)
 map.delete(owner.object.uuid)
 assert.equal(makePathRig(doc,map,owner),null)
})

test('Oriented five-axis path · snapshot a pose, recover it exactly and report unachievable tilt',()=>{
 const doc=assembly(),map=graph(doc),[owner]=robots(doc,map)
 const rig=makePathRig(doc,map,owner),home=rig.snapshot(),nodes=[...map.values()],before=poses(nodes)
 assert.equal(rig.links.length,5)
 assert.equal(rig.bodies.length,6)
 assert.equal(rig.wrist,owner.object.getObjectByName('Pinza'))
 oriented(rig,[[1.93,0,1.52],[1.68,-.70,2.1],[1.12,-1.24,2.5],[.32,-1.57,1.98],[-.16,-1.82,1.25]],[0,15,28,12,-7])
 const end=rig.snapshot(),after=poses(nodes)
 rig.restore(home)
 assert.deepEqual(poses(nodes),before)
 rig.restore(end)
 assert.deepEqual(poses(nodes),after)
 const target=rig.reset(),tilt=new Quaternion().setFromAxisAngle(new V(1,0,0),.7)
 assert.ok(rig.move(target,tilt)<.00051)
 assert.ok(rig.orientation().angleTo(tilt)>.5)
 assert.ok(rig.move(target,yaw(.6))<.00051)
 assert.ok(rig.orientation().angleTo(yaw(.6))<.0001)
 assert.equal(rig.move(target,new Quaternion(0,0,0,0)),Infinity)
 rig.stop()
 assert.deepEqual(poses(nodes),before)
})

test('Imported Cartesian stage · respect a wrist TCP above moving jaws and linear joint limits',()=>{
 const root=new Group(),doc={root,axis:'Y',unit:.01}
 const base=group('Bed',root),carriage=group('Carriage',root),jaw=group('Finger',root)
 group('TCP',carriage,[0,3,7]).rotation.z=.34
 for(const [a,b,x] of [[base,carriage,'X'],[carriage,jaw,'Y']]){
  group('Slide '+x,root).userData.joint={a:a.uuid,b:b.uuid,axis:x,type:'prismatic',enabled:true,min:-12,max:12}
 }
 const map=graph(doc),[owner]=robots(doc,map),rig=makePathRig(doc,map,owner)
 assert.equal(rig.axes.length,1)
 assert.ok(rig.axes[0].linear)
 assert.ok(rig.orientation().angleTo(yaw(.34))<1e-7)
 assert.ok(rig.move(new V(3,3,7),yaw(1.1))<.002)
 assert.ok(rig.orientation().angleTo(yaw(.34))<1e-7)
 assert.deepEqual(rig.setAxis(0,20).toArray(),[12,3,7])
 assert.equal(rig.axes[0].value,12)
 assert.ok(rig.move(new V(-4,3,7))<.002)
 assert.ok(Math.abs(jaw.position.x+4)<.002)
 assert.deepEqual(rig.reset().toArray(),[0,3,7])
 assert.equal(makePathRig(doc,map,{object:jaw}),null)
})

const plant=readFileSync(new URL('../../assets/plant/plant.bin',import.meta.url))
test('Nova Cola · independent robot poses, current animation frame and untouched production keys',()=>{
 const doc=buildPlant(plant),map=graph(doc),owners=robots(doc,map)
 assert.equal(owners.length,5)
 const all=[...map.values()],tracks=all.filter(o=>o.userData.keys?.length)
 for(const owner of owners){
  const before=poses(all),rig=makePathRig(doc,map,owner)
  const tip=owner.object.getObjectByName('TCP')
  assert.equal(rig.axes.length,6)
  assert.ok(rig.tcp().distanceTo(tip.getWorldPosition(new V()))<1e-10)
  const target=rig.tcp().add(new V(-.05,.08,.08))
  assert.ok(rig.move(target)<.0005)
  assert.ok(tip.getWorldPosition(new V()).distanceTo(target)<.0005)
  if(owner.kind==='r03'){
   rig.reset()
   follow(rig,[[11.76,0,1.348],[11.76,-.11,1.8],[11.52,-.65,2.12],[11.07,-1.12,2.03],[10.61,-1.61,1.47]])
   rig.reset()
   oriented(rig,[[11.76,0,1.348],[11.76,-.34,1.76],[11.52,-.84,1.94],[11.07,-1.12,2.03],[10.61,-1.61,1.47]],[0,0,20,40,55])
   assert.ok(rig.orientation().angleTo(tip.getWorldQuaternion(new Quaternion()))<1e-7)
  }
  const moving=new Set()
  owner.object.traverse(o=>moving.add(o))
  for(const [i,o] of all.entries())if(!moving.has(o))assert.deepEqual(poses([o])[0],before[i],o.name)
  rig.stop()
  assert.deepEqual(poses(all),before)
 }
 for(const node of tracks)applyAt(node,28)
 const before=poses(all),keys=tracks.map(o=>o.userData.keys)
 const rig=makePathRig(doc,map,owners.find(o=>o.kind==='r03'))
 assert.ok(rig.tcp().distanceTo(new V(11.76,-.34,1.914))<.001)
 rig.setAxis(1,17)
 rig.stop()
 assert.deepEqual(poses(all),before)
 tracks.forEach((o,i)=>assert.equal(o.userData.keys,keys[i]))
 // A manual session may already have jogged J6 through a complete turn.
 // Updating the saved path's axes must retain that reading and leave other
 // robots untouched, even when called more than once for the same pose.
 const manual=makeRobot(doc,map),owner=owners.find(o=>o.kind==='r03')
 const j6=manual.axes.find(e=>e.b===rig.wrist),other=manual.axes.filter(e=>e.b.parent!==owner.object)
 manual.set(j6,250)
 const prior=other.map(e=>e.value)
 const path=makePathRig(doc,map,owner)
 assert.ok(Math.abs(path.axes[5].value+110)<.001)
 const target=path.setAxis(5,-92),rotation=path.orientation()
 for(let i=0;i<2;i++){
  assert.ok(path.applyTo(manual))
  assert.ok(Math.abs(j6.value-268)<.001)
  assert.equal(manual.end.b,path.wrist)
  assert.deepEqual(other.map(e=>e.value),prior)
 }
 manual.forward()
 assert.ok(manual.worldTip().distanceTo(target)<1e-8)
 assert.ok(path.orientation().angleTo(rotation)<1e-7)
 manual.set(j6,350)
 const bound=makePathRig(doc,map,owner)
 assert.ok(bound.applyTo(manual))
 assert.ok(Math.abs(bound.axes[5].value-350)<1e-7)
 bound.setAxis(5,370)
 bound.applyTo(manual)
 assert.equal(j6.value,360)
 bound.stop();bound.applyTo(manual)
 assert.equal(j6.value,350)
 manual.stop()
 assert.deepEqual(poses(all),before)
})

test('Generated FANUC station · teach in world coordinates with Y up and centimetre units',async t=>{
 t.mock.method(globalThis,'fetch',async()=>new Response(plant))
 const doc={root:new Group(),axis:'Y',unit:.01},map=new Map()
 const view={scene:new Scene(),up:new V(0,1,0),orbit:{target:new V(100,50,5)},invalidate(){}}
 view.scene.add(doc.root)
 const station=mountStations({view,doc:()=>doc,objects:()=>map,blocked:()=>false,notice:assert.fail,
  selected:()=>marker,add(o){doc.root.add(o);map.set(o.uuid,o)}})
 t.after(()=>station.reset())
 const marker=await station.insert()
 const [owner]=robots(doc,map)
 assert.equal(owner.object,marker)
 assert.equal(makePathRig(doc,map,owner),null)
 const hose=view.aiRoot.getObjectByName('Manguera_protectora').geometry.attributes.position
 const initial=hose.array.slice()
 const rig=makePathRig(doc,map,owner,{station}),home=rig.tcp()
 assert.ok(home.distanceTo(marker.localToWorld(new V(-.16,1.62,1.348)))<.001)
 const target=home.clone().add(new V(-10,6,2))
 assert.ok(rig.move(target)<.05)
 assert.ok(rig.tcp().distanceTo(target)<.05)
 assert.notDeepEqual(hose.array,initial)
 assert.ok(rig.stop().equals(home))
 assert.deepEqual(hose.array,initial)
})

test('Generated Panda · keep jaw, wrist and command pose while previewing the actual GLB',async t=>{
 // Replace only asset transport and canvas paint. Use the real arm solver,
 // the production workcell and the transformed scene marker.
 t.mock.method(GLTFLoader.prototype,'loadAsync',function(path){
  const bytes=readFileSync(new URL('../../assets/nvidia/'+path,import.meta.url))
  return this.parseAsync(Uint8Array.from(bytes).buffer,'')
 })
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})}
 t.after(()=>{delete globalThis.document})
 const doc={root:new Group(),axis:'Y',unit:.01},marker=group('Panda',doc.root)
 marker.userData.pandaCell={mode:'color'}
 marker.rotation.x=-Math.PI/2;marker.scale.setScalar(100);marker.position.set(44,23,11)
 const map=graph(doc),view={scene:new Scene(),invalidate(){}}
 view.scene.add(doc.root)
 const cell=await createPandaCell(view,'color')
 const panda=mountPandas({view,objects:()=>map,notice:assert.fail,create:async()=>cell})
 t.after(()=>panda.reset())
 panda.refresh()
 await new Promise(resolve=>setImmediate(resolve))
 const [owner]=robots(doc,map)
 const rig=makePathRig(doc,map,owner,{panda}),home=rig.tcp(),before=cell.pose
 assert.deepEqual(rig.axes,[])
 const goal=marker.localToWorld(new V(.37,.04,.22))
 assert.ok(rig.move(goal)<.0001)
 assert.ok(rig.tcp().distanceTo(goal)<.0001)
 assert.equal(rig.move(new V(-3000,0,0)),Infinity)
 assert.ok(rig.tcp().distanceTo(goal)<.0001)
 assert.deepEqual(cell.pose,before)
 assert.ok(rig.stop().equals(home))
 assert.equal(rig.yawOnly,true)
 assert.equal(rig.readings.length,7)
 assert.equal(rig.links.at(-1).j.type,'fixed')
 const orientation=rig.orientation(),initial=rig.snapshot(),q=orientation.clone().multiply(yaw(.6))
 assert.ok(rig.move(goal,q)<.001)
 assert.ok(rig.orientation().angleTo(q)<1e-7)
 const end=rig.snapshot(),posture=rig.readings.map(e=>e.value)
 const tilt=q.clone().multiply(new Quaternion().setFromAxisAngle(new V(1,0,0),.4))
 assert.ok(rig.move(goal,tilt)<.001)
 assert.ok(rig.orientation().angleTo(tilt)>.39)
 const limited=orientation.clone().multiply(yaw(-2.7))
 assert.ok(rig.move(home,limited)<.001)
 assert.ok(rig.orientation().angleTo(limited)>.01)
 assert.ok(rig.restore(initial).equals(home))
 assert.deepEqual(cell.pose,before)
 assert.ok(rig.restore(end).distanceTo(goal)<.001)
 assert.deepEqual(rig.readings.map(e=>e.value),posture)
 assert.ok(rig.commit())
 assert.ok(rig.stop().distanceTo(goal)<.001)
 assert.ok(Math.abs(cell.pose[4]-.6)<1e-8)
 assert.ok(Math.abs(cell.pose[0]-.37)<1e-8)
 assert.equal(cell.pose[3],before[3])
})
