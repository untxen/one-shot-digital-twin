import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,check} from '../../../src/copilot/commands.js'
import {Flow,normalize} from '../../../src/automation/flows/flow-engine.js'
import {pathTemplate,robotCommands,robotExecutor,robotGraph} from '../../../src/automation/flows/robot-flows.js'
import {stepHistory} from '../../../src/automation/flows/flow-results.js'
import {translate} from '../../../src/editor/language.js'
import {writeObjectSettings,restoreObjectSettings} from '../../../src/openusd/object-settings.js'

const makeOwner=(kind='arm',uuid='owner')=>({kind,label:'Cell '+uuid,object:{uuid,userData:{
 robotPath:{points:[[0,0,1],[.5,.1,1.3],[1,0,1]],mode:'spline',speed:.25}
}}})
function hooks(owner,execute){
 const objects=new Map([[owner.object.uuid,owner.object]])
 let selected=owner.object
 return {execute,objects:()=>objects,robotFor:()=>owner,selected:()=>selected,select:o=>selected=o}
}
const result={robot:'Cell owner',mode:'spline',points:3,length:1.28,seconds:5.12,maxErrorMm:.07,maxAngleDeg:.02,checks:65,collisions:0}

test('Path palette · speed validation, named targets and translation',()=>{
 assert.equal(translate(catalog['robot.path'].title),'Follow robot path')
 for(const factor of [.1,1,4])check('robot.path',{id:'/World/Arm',factor})
 for(const factor of [.09,4.01,Infinity,NaN,null,'0.5','$speed',true])assert.throws(()=>check('robot.path',{factor}))
 check('robot.path',{factor:'$speed'},true)
 check('robot.path',{})
 assert.throws(()=>check('robot.path',{points:[[0,0,0]]}))
})

test('Path workflow · saved owner stays local after USD import or duplication',async()=>{
 for(const kind of ['arm','r03','panda']){
  const owner=makeOwner(kind)
  assert.ok(robotCommands(owner).includes('robot.path'))
  const graph=pathTemplate(owner)
  assert.equal(graph.nodes.length,1)
  assert.equal(graph.nodes[0].command,'robot.path')
  assert.deepEqual(graph.nodes[0].params,{factor:1})
  const attrs=[]
  writeObjectSettings({...owner.object.userData,robotFlow:graph},false,attrs)
  const settings=Object.fromEntries(attrs.map(line=>{
   const [,key,value]=line.match(/^custom string easyTwin:(\w+) = (.*)$/)
   return [key,JSON.parse(value)]
  }))
  const copy=makeOwner(kind,'duplicate')
  copy.object.userData={}
  restoreObjectSettings(copy.object,settings)
  const input=robotGraph(copy,copy.object.userData.robotFlow)
  assert.deepEqual(input,graph)
  const calls=[]
  const dispatch=robotExecutor(copy,hooks(copy,async(command,p,signal)=>{
   calls.push({command,p});assert.ok(!signal.aborted);return result
  }))
  const flow=new Flow(input,dispatch)
  await flow.step()
  assert.equal(flow.id,'')
  assert.equal(flow.vars.motion,result)
  assert.deepEqual(calls,[{command:'robot.path',p:{id:'duplicate',factor:1}}])
  assert.deepEqual(input.nodes[0].params,{factor:1})
  const history=stepHistory()
  history.record(input.nodes[0],flow.vars.motion,1,5260)
  assert.deepEqual(Object.fromEntries(history.records.get('path').rows),result)
 }
})

test('Path workflow · runtime target cannot be redirected, deleted or replaced between steps',async()=>{
 const owner=makeOwner(),template=pathTemplate(owner)
 template.nodes[0].params.id='another'
 normalize(template) // General workflows can target a path by name or UUID.
 assert.throws(()=>robotGraph(owner,template))
 const api=hooks(owner,()=>assert.fail('stale robot must not run'))
 const execute=robotExecutor(owner,api)
 const saved=owner.object.userData.robotPath
 delete owner.object.userData.robotPath
 assert.throws(()=>pathTemplate(owner))
 await assert.rejects(execute('robot.path',{}))
 owner.object.userData.robotPath=saved
 api.objects().set(owner.object.uuid,makeOwner().object)
 await assert.rejects(execute('robot.path',{}))
})

test('Path workflow · interruption aborts motion and does not advance to the next node',async()=>{
 const owner=makeOwner(),graph=pathTemplate(owner)
 graph.nodes[0].params.factor='$rate'
 graph.nodes[0].next='photo'
 graph.nodes.push({id:'photo',command:'camera.capture',params:{}})
 const calls=[]
 const workflow=new Flow(robotGraph(owner,graph),robotExecutor(owner,hooks(owner,(command,p,signal)=>{
  calls.push(command)
  assert.equal(p.factor,.5)
  return new Promise(resolve=>signal.addEventListener('abort',()=>resolve(result),{once:true}))
 })))
 workflow.vars.rate=.5
 const pending=workflow.step()
 workflow.stop()
 await assert.rejects(pending)
 assert.equal(workflow.id,'path')
 assert.equal(workflow.vars.motion,undefined)
 assert.deepEqual(calls,['robot.path'])
})

test('Path workflow · an unreachable path or collision stops before a succeeding capture',async()=>{
 const owner=makeOwner(),graph=pathTemplate(owner)
 graph.nodes[0].next='photo'
 graph.nodes.push({id:'photo',command:'camera.capture',params:{}})
 const workflow=new Flow(graph,robotExecutor(owner,hooks(owner,async command=>{
  assert.equal(command,'robot.path')
  throw Error('Collision at P02')
 })))
 await assert.rejects(workflow.step(),/Collision at P02/)
 assert.equal(workflow.id,'path')
 assert.equal(workflow.vars.motion,undefined)
})
