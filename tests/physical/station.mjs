import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Matrix4,Scene,Vector3} from 'three'
import {createStation} from '../../src/physical/station.js'
import {mountStations} from '../../src/physical/station-panel.js'
import {createR03Rig} from '../../src/physical/r03-rig.js'

const near=(actual,expected,tol=.002)=>{
 assert.equal(actual.length,expected.length)
 actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<tol,v+' != '+expected[i]))
}

test('Station · isolated R03 assemblies retain CV-03, joints, poses and wrist depth',async t=>{
 const data=readFileSync(new URL('../../assets/plant/plant.bin',import.meta.url))
 t.mock.method(globalThis,'fetch',async path=>{
  assert.match(path,/^\.\/plant\.bin(?:\?|$)/)
  return new Response(data)
 })
 const station=await createStation(),other=await createStation()
 t.after(()=>{station.dispose();other.dispose()})
 const {root,cables}=station
 assert.ok(root.matrix.equals(new Matrix4()))
 const find=name=>root.getObjectByName(name)
 const robot='R03_Descarga_FANUC_M710iC_50E',carton='Paquete_R03_Descarga_1'
 assert.deepEqual(root.children.map(o=>o.name).sort(),[robot,carton,'Carga_R03','Cinta_paquetes'].sort())
 near(find(robot).position.toArray(),[11.92,-1.62,.245])
 near(find(carton).position.toArray(),[11.76,0,1.348])
 assert.equal(find('Carga_R03').children.filter(o=>o.name.startsWith('Columna_')).length,3)
 const belt=find('Cinta_paquetes')
 assert.deepEqual(belt.children.map(o=>o.name),['SimReady_A05_01_CV03'])
 near(belt.position.toArray(),[10.01+6.22/3,0,1.029])
 near(belt.userData.body.half,[6.22/6,.51,.128])
 const joints=find('Articulaciones').children
 assert.equal(joints.length,6)
 for(const {userData:{joint}} of joints){
  for(const id of [joint.a,joint.b]){
   assert.ok(find(robot).getObjectByProperty('uuid',id))
   assert.equal(other.root.getObjectByProperty('uuid',id),undefined)
  }
 }
 const parcel=find(carton),otherParcel=other.root.getObjectByName(carton)
 assert.notEqual(parcel.userData.keys,otherParcel.userData.keys)
 assert.notEqual(parcel.children[0].geometry,otherParcel.children[0].geometry)
 assert.notEqual(parcel.children[0].material,otherParcel.children[0].material)
 const view={scene:new Scene(),invalidate(){}},anchor=new Group()
 anchor.position.set(1.3,1.2,.3);anchor.rotation.z=.31
 root.position.set(-11.92,1.62,0)
 anchor.add(root);view.scene.add(anchor)
 view.scene.updateMatrixWorld(true)
 const doc={root,cables,station:true,axis:'Z',unit:1,factory:true}
 // Only RGB readback and the detection are fixtures. The depth rays,
 // metric conversions and request sent to the planner use the real assets.
 for(const yawDeg of [0,18,-20]){
  const rig=createR03Rig({doc,view,yawDeg,sensorFactory:()=>()=>({toDataURL:()=>'frame'})})
  try{
   assert.equal(rig.capture().image,'frame')
   const goal=rig.locate({found:true,bbox:[.188,.244,.809,.757],center:[.4985,.5005]})
   const request=rig.request(goal)
   near(request.q,[0,25.67567,59.20414,90,123.52847,0])
   near(request.pick,[1.62,.16,1.103])
   near(request.place,[.04,1.71,.223])
   near([request.yaw],[yawDeg],.25)
   near(request.obstacles[0].size,[1.02,6.22/3,.256])
   assert.equal(other.root.getObjectByName('Cinta_paquetes').userData.conveyor.enabled,true)
  }finally{rig.dispose()}
  assert.ok(parcel.quaternion.equals(otherParcel.quaternion))
 }
 let disposed=0
 parcel.children[0].geometry.addEventListener('dispose',()=>disposed++)
 station.dispose();station.dispose()
 assert.equal(disposed,1)
 assert.equal(anchor.children.length,0)
 assert.equal(other.root.children.length,4)
})

test('Station · the editor keeps the wrist pose in metres in Y-up and Z-up documents',async t=>{
 const data=readFileSync(new URL('../../assets/plant/plant.bin',import.meta.url))
 t.mock.method(globalThis,'fetch',async()=>new Response(data))
 for(const [axis,unit] of [['Z',1],['Y',1],['Y',.01]]){
  const root=new Group(),parent=new Group(),objects=new Map(),doc={root,axis,unit}
  const up=axis==='Y'?new Vector3(0,1,0):new Vector3(0,0,1)
  const view={up,scene:new Scene(),orbit:{target:new Vector3(2,-3,1)},invalidate(){}}
  view.scene.add(root);root.add(parent)
  parent.position.set(1,2,-1);parent.rotation.set(.5,.2,.3);parent.scale.setScalar(1.7)
  let selected
  const editor=mountStations({
   view,doc:()=>doc,objects:()=>objects,selected:()=>selected,blocked:()=>false,notice:assert.fail,
   add(o){parent.attach(o);selected=o;objects.set(o.uuid,o);editor.refresh()}
  })
  const marker=await editor.insert()
  const origin=view.orbit.target.clone().projectOnPlane(up)
  const session=editor.acquire()
  assert.equal(session.marker,marker)
  near(session.root.localToWorld(new Vector3(11.92,-1.62,0)).toArray(),origin.toArray())
  const rig=createR03Rig({doc:session.doc,view,yawDeg:18,sensorFactory:()=>()=>({toDataURL:()=>'frame'})})
  try{
   rig.capture()
   const target=rig.locate({found:true,bbox:[.188,.244,.809,.757],center:[.4985,.5005]})
   const request=rig.request(target)
   near(request.pick,[1.62,.16,1.103])
   near(request.place,[.04,1.71,.223])
   near([request.yaw],[18],.25)
  }finally{rig.dispose();session.release()}
  marker.scale.x*=2
  assert.throws(()=>editor.acquire(),/escala|scale/)
  editor.reset()
  assert.equal(view.aiRoot.children.length,0)
 }
})
