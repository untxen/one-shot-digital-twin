import test from 'node:test'
import assert from 'node:assert/strict'
import {stExample,testInputs,validatedNode} from '../../../src/automation/flows/st-lab.js'
import {highlight} from '../../../src/automation/flows/st-editor.js'
import {completions} from '../../../src/automation/flows/st-completion.js'
import {monitorRows} from '../../../src/automation/flows/st-monitor.js'
import {lintST,createST,stBlockExample,stTypes} from '../../../src/automation/flows/structured-text.js'
import {Flow} from '../../../src/automation/flows/flow-engine.js'

const demo=stBlockExample(true)
const {symbols}=lintST(demo.code,demo.inputs)
const suggest=(code,options={})=>completions({code,at:code.length,types:stTypes,...options})
const names=rows=>rows.map(row=>row.name)

test('Named signal bindings keep BOOL mocks and invalid constants cannot be applied',()=>{
 const params={...demo,inputs:{startA:'$sensor.Bool',startB:true},dtMs:100}
 const {values,bindings}=testInputs(params)
 assert.deepEqual(values,{startA:false,startB:true})
 assert.deepEqual(validatedNode(params.code,values,bindings,100),params)
 assert.throws(()=>validatedNode(params.code,{...values,startB:4},bindings,100))
})

test('Monitor resolves nested timer members before the first scan and reports scan changes',()=>{
 const vm=createST(demo.code),initial=vm.read()
 const before=monitorRows({symbols,...initial,inputs:demo.inputs})
 assert.equal(before.find(r=>r.name==='first.delay.ET').type,'TIME')
 assert.equal(before.find(r=>r.name==='second.request').type,'BOOL')
 assert.ok(before.every(r=>!r.changed))
 vm.scan(demo.inputs,100)
 const active=monitorRows({symbols,...vm.read(),before:initial.values})
 assert.deepEqual(active.find(r=>r.name==='first.delay.ET'),{name:'first.delay.ET',type:'TIME',value:100,prior:0,changed:true})
 assert.ok(!active.find(r=>r.name==='second.delay.ET').changed)
})

test('Highlighted source is lossless, including ST comments with markup',()=>{
 const code='// <b>ST</b>\n(*<svg onload="bad()">*)\n'+demo.code
 const tokens=highlight(code)
 assert.equal(tokens.map(([,text])=>text).join(''),code)
 assert.ok(tokens.some(([kind,text])=>kind==='keyword'&&text==='FUNCTION_BLOCK'))
 assert.ok(tokens.some(([kind,text])=>kind==='literal'&&text==='T#300ms'))
 assert.deepEqual(suggest('(* do not complete PR'),[])
 assert.deepEqual(suggest('// do not complete PR'),[])
})
test('Declarations, IEC types, snippets, FB arguments and members use context and scope',()=>{
 for(const name of ['FUNCTION_BLOCK','PROGRAM','VAR','VAR_INPUT','VAR_OUTPUT']){
  const snippet=suggest(name.slice(0,3)).find(row=>row.name===name)
  assert.ok(snippet?.value.includes('END_'))
 }
 const partial=demo.code.split('first(request')[0]
 for(const type of [...stTypes,'Feeder','TON','TOF','CTU','F_TRIG','R_TRIG'])assert.ok(names(suggest(partial+'speed : ')).includes(type))
 for(const list of [symbols,[]]){
  assert.deepEqual(names(suggest(partial+'first.',{symbols:list})),['request','running'])
  assert.deepEqual(names(suggest(partial+'first(',{symbols:list})),['request'])
  assert.deepEqual(names(suggest(partial+'first(request := TRUE, ',{symbols:list})),[])
  assert.deepEqual(names(suggest(partial+'first.ru',{symbols:list})),['running'])
  assert.deepEqual(names(suggest(partial+'star',{symbols:list})),['startA','startB'])
  assert.ok(!names(suggest(partial+'del',{symbols:list})).includes('delay'))
 }
 assert.deepEqual(names(suggest('VAR\n timer : TON;\nEND_VAR\ntimer.')),['IN','PT','Q','ET'])
 assert.deepEqual(names(suggest('VAR\n timer : TON;\nEND_VAR\ntimer(IN := TRUE, ')),['PT'])
 assert.ok(names(suggest('level := tar',{inputs:{target:10}})).includes('target'))
})
test('Both examples run locally and an inserted ST node uses the configured scan period',async()=>{
 const simple=stExample(),vm=createST(simple.code)
 assert.deepEqual(vm.scan(simple.inputs),{gap:25,fill:true})
 assert.deepEqual(vm.scan({...simple.inputs,level:75}),{gap:-15,fill:false})
 const run=new Flow({version:1,name:'ST',nodes:[{id:'one',command:'flow.st',params:{...demo,dtMs:150},next:'one'}]},()=>assert.fail())
 assert.equal((await run.step()).motorA,false)
 assert.equal((await run.step()).motorA,true)
 const block=createST(demo.code)
 for(let i=0;i<3;i++)block.scan(demo.inputs,100)
 assert.equal(block.read().cycle,3)
 assert.equal(block.read().timeMs,300)
 assert.equal(block.read().outputs.motorA,true)
 assert.ok('first.delay.ET' in block.read().values)
 block.reset()
 assert.equal(block.read().cycle,0)
 assert.equal(block.scan(demo.inputs,100).motorA,false)
 const error=lintST('// motor\nx := ;').diagnostics[0]
 assert.equal(error.line,2);assert.equal(error.column,6)
})
