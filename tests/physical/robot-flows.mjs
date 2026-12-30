import test from 'node:test'
import assert from 'node:assert/strict'
import {Flow} from '../../src/automation/flows/flow-engine.js'
import {robotCommands,robotExecutor,robotGraph,robotTemplate} from '../../src/automation/flows/robot-flows.js'

const arm=index=>({kind:'arm',label:'Arm '+index,object:{uuid:'arm'+index,userData:{}},
 axes:[{index,name:'Rotation',min:-20,max:20,value:19,linear:false}]})
const panda=id=>({kind:'panda',label:id,object:{uuid:id,userData:{pandaCell:{mode:'mezcla'}}}})
function harness(initial){
 let live=initial,selected=live.object
 const log=[]
 const hooks={
  objects:()=>new Map([[live.object.uuid,live.object]]),selected:()=>selected,select:o=>{selected=o},
  robotFor:(o=selected)=>o===live.object?live:o?.userData.pandaCell?{object:o,kind:'panda'}:undefined,
  async execute(name,p){
   log.push({name,p})
   if(name==='robot.axis')return {axes:[{index:1},{index:live.axes[0].index,value:p.value}]}
   if(name==='camera.capture')return {handle:'snapshot'}
   if(name==='r03.analyze')return {found:false}
   return {}
  }
 }
 return {log,hooks,replace:target=>{live=target},select:hooks.select}
}
test('Robot workflows · duplicate arm uses its own live global axes and camera result',async()=>{
 const origin=arm(1),copy=arm(7)
 const original=robotTemplate(origin)
 copy.object.userData.robotFlow=robotGraph(copy,original)
 const {log,hooks}=harness(copy)
 const run=new Flow(copy.object.userData.robotFlow,robotExecutor(copy,hooks))
 await run.step()
 assert.deepEqual(log[0].p,{manual:true,free:false})
 copy.axes[0].index=8
 const motion=await run.step()
 assert.equal(log[1].p.index,8)
 assert.ok(log[1].p.value>=-20&&log[1].p.value<=20)
 assert.deepEqual(motion.axes,[{index:1,value:log[1].p.value}])
 while(run.id)await run.step()
 assert.equal(log[3].p.handle,'snapshot')
 assert.equal(log.at(-1).name,'simulation.stop')
 assert.equal(copy.object.userData.robotFlow.nodes[1].params.index,1)
 copy.object.userData.robotFlow.nodes[1].params.index=4
 assert.equal(original.nodes[1].params.index,1)
})

test('Robot workflows · stale owner, missing axis and unsafe commands stop before dispatch',async()=>{
 const owner=arm(3),{hooks,replace,log}=harness(owner)
 const dispatch=robotExecutor(owner,hooks)
 await assert.rejects(dispatch('robot.axis',{index:2,value:0}))
 await assert.rejects(dispatch('robot.axis',{index:1,value:100}))
 await assert.rejects(dispatch('panda.pick',{}))
 assert.throws(()=>robotGraph(owner,robotTemplate(panda('P1'))))
 assert.throws(()=>robotGraph(owner,{version:1,name:'unsafe',nodes:[{id:'a',command:'scene.new'}]}))
 replace(arm(3))
 await assert.rejects(dispatch('robot.axis',{index:1,value:0}))
 assert.equal(log.length,0)
})

test('Robot workflows · scene camera analysis cannot consume an image from another run',async()=>{
 const owner=arm(1),{hooks,log}=harness(owner)
 const first=robotExecutor(owner,hooks),second=robotExecutor(owner,hooks)
 await first('camera.capture',{})
 await assert.rejects(second('camera.analyze',{prompt:'What is visible?'}))
 await assert.rejects(first('camera.analyze',{prompt:'What is visible?',handle:'unrelated'}))
 await first('camera.analyze',{prompt:'What is visible?'})
 assert.equal(log.length,2)
 assert.equal(log[1].p.handle,'snapshot')
})

test('Robot workflows · Panda selections survive loss of focus and reject a different robot',async()=>{
 const a=panda('Panda A'),b=panda('Panda B'),{hooks,select,log}=harness(a)
 const flow=new Flow(robotTemplate(a),robotExecutor(a,hooks))
 await flow.step()
 select(null)
 await flow.step()
 assert.equal(hooks.selected(),a.object)
 select(b.object)
 await assert.rejects(flow.step())
 assert.deepEqual(log.map(c=>c.name),['panda.observe','panda.capture'])
 assert.ok(robotCommands(a).includes('panda.plan'))
 assert.ok(!robotCommands(a).includes('robot.axis'))
})

test('Robot workflows · an R03 with no detection never plans or picks',async()=>{
 const station={object:{uuid:'station',userData:{}},kind:'r03',label:'CV-03'}
 const {log,hooks}=harness(station)
 const graph=robotGraph(station,robotTemplate(station))
 const run=new Flow(graph,robotExecutor(station,hooks))
 while(run.id)await run.step()
 assert.deepEqual(log.map(c=>c.name),['r03.prepare','r03.capture','r03.analyze'])
 assert.match(run.vars.resultado,/STOP/)
})
