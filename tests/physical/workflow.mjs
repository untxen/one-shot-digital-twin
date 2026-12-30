import assert from 'node:assert/strict'
import {initial,checkSequence,graph,imported} from '../../src/physical/workflow.js'

const flow=initial()
flow[2].params.engine='nvidia'
flow[2].params.model='nvidia/cosmos-reason2-8b'
flow[3].params.item=2
const saved=graph(flow)
assert.deepEqual(imported(JSON.parse(JSON.stringify(saved))),flow)
assert.throws(()=>imported({...saved,demo:'mezcla'}),/Mezcla 50/)
checkSequence(flow)
checkSequence([...flow,...initial(),...initial()])
for(const missing of ['camera.capture','copilot.vision','motion.plan','gripper.pick'])
 assert.throws(()=>checkSequence(flow.filter(n=>n.command!==missing)))
const beforePick=flow.slice(0,4)
for(const invalidate of flow.slice(0,3))
 assert.throws(()=>checkSequence([...beforePick,invalidate,flow[4]]),/Calcular agarre/)
for(const invalid of [{item:0},{item:1.5},{item:6},{selection:'$foto'},{approach:0.25}]){
 const nodes=initial()
 Object.assign(nodes[3].params,invalid)
 assert.throws(()=>graph(nodes))
}
for(const invalid of [{model:' a b'},{apiKey:'example'},{base:'https://example.test/'}]){
 const nodes=initial()
 Object.assign(nodes[2].params,invalid)
 assert.throws(()=>graph(nodes))
}
console.log('Workflow · provider round trip, planning, invalidation and configuration checks OK')
