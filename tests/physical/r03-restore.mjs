import './node-effector.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {Group,Scene} from 'three'
import {factory} from '../../src/factory/factory.js'
import {writeStage,readStage} from '../../src/openusd/io.js'
import {isR03Candidate} from '../../src/physical/r03-compat.js'
import {createR03Rig} from '../../src/physical/r03-rig.js'
import program from '../../examples/r03.axisflow.json' with {type:'json'}

test('R03 · reimport real Line 07 assets and reject calibration changes',async t=>{
 const data=readFileSync(new URL('../../assets/plant/plant.bin',import.meta.url))
 t.mock.method(globalThis,'fetch',async()=>new Response(data))
 const plant=await factory(),root=new Group(),world=new Group()
 const name='R03_Descarga_FANUC_M710iC_50E'
 world.name='World';root.add(world)
 // Limit the fixture to all geometry relevant to R03 and the planner.
 for(const n of [name,'Paquete_R03_Descarga_1','Carga_R03','Cinta_paquetes',
  'Puerta_vertical_R03','Resguardo_6','Resguardo_7','Resguardo_4'])world.attach(plant.root.getObjectByName(n))
 world.getObjectByName(name).userData.robotFlow=program
 const text=await writeStage({root,axis:'Z',unit:1,start:0,end:1200,fps:24},'usda')
 const doc=await readStage({path:'test.usda',files:{'test.usda':new TextEncoder().encode(text)}})
 const robot=doc.root.getObjectByName(name),view={scene:new Scene(),invalidate(){}}
 assert.equal(robot.userData.robotFlow.name,program.name)
 assert.ok(!doc.factory)
 assert.ok(isR03Candidate(doc,robot))
 view.scene.add(doc.root)
 const create=()=>createR03Rig({doc,view,sensorFactory:()=>()=>({toDataURL:()=>'frame'})})
 const wrist=robot.getObjectByName('J6_link'),initial=wrist.position.clone()
 const rig=create()
 try{
  rig.capture()
  const pick=rig.locate({found:true,bbox:[.188,.244,.809,.757],center:[.4985,.5005]})
  const request=rig.request(pick)
  for(const [values,expected] of [[request.q,[0,25.67567,59.20414,90,123.52847,0]],
   [request.pick,[1.62,.16,1.103]],[request.place,[.04,1.71,.223]]])
   values.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<.002))
 }finally{rig.dispose()}
 assert.ok(wrist.position.equals(initial))
 assert.ok(!doc.factory)
 const tcp=wrist.getObjectByName('TCP')
 tcp.position.x+=.005
 assert.throws(create,/calibración/)
 tcp.position.x-=.005
 doc.root.getObjectByName('Resguardo_6').removeFromParent()
 assert.ok(isR03Candidate(doc,robot))
 assert.throws(create,/calibración/)
 assert.ok(wrist.position.equals(initial))
})
