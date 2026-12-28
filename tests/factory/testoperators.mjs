import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildPlant,views} from '../../src/factory/factory.js'
import {operators,enableOperator,animatePerson} from '../../src/factory/operators.js'
import {applyAt} from '../../src/scene/animation.js'
import {normalize} from '../../src/automation/flows/flow-engine.js'
import {check} from '../../src/copilot/commands.js'
const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
const jobs=await operators(doc),moving=[]
assert.equal(views.length,33)
assert.deepEqual(jobs.map(j=>j.role),['production','cnc','warehouse','quality'])
doc.root.traverse(o=>{if(o.userData.keys?.length)moving.push(o)})
for(const f of [0,45,218,600,988,1100]){
 for(const o of moving)applyAt(o,f)
 for(const j of jobs){
  j.update(f)
  assert.ok(j.actor.parent)
  assert.ok(j.status().auto&&j.status().task)
  assert.equal(j.camera.position.length,3)
 }
 if(f===988)assert.ok(jobs[1].status().carrying)
}
for(const j of jobs){
 check('person.task',{role:j.role,auto:false})
 enableOperator(j,false);assert.equal(j.status().auto,false)
 enableOperator(j,true);j.update(j.frame);assert.ok(j.status().auto)
}
const g=normalize(JSON.parse(readFileSync('examples/operario.axisflow.json','utf8')))
assert.equal(g.nodes.length,6)
let clock=0,total=0
const j=jobs[0],a=j.actor
enableOperator(j,false)
a.position.set(1,-8.92,0);a.rotation.set(0,0,Math.PI/2)
const opts={now:()=>clock,next:()=>{clock+=20},onChange:()=>total++}
for(const step of g.nodes.filter(n=>n.command==='person.animate')){
 check(step.command,step.params)
 await animatePerson(a,step.params,opts)
}
assert.ok(total>120)
assert.ok(Math.abs(a.position.x-3)<1e-8&&Math.abs(a.position.y+8.92)<1e-8)
assert.equal(a.userData.person.action,'idle')
await assert.rejects(animatePerson(a,{action:'idle',seconds:1},{...opts,valid:()=>false}),/interrumpida/)
assert.throws(()=>animatePerson(a,{action:'wave',seconds:1,distance:1}),/avanzar/)
console.log('Operarios • 4 puestos automáticos y manuales, 6 pasos,',total,'posturas y parada OK')
