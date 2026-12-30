import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Flow} from '../../src/automation/flows/flow-engine.js'
import {r03API} from '../../server/r03.mjs'
import {Readable} from 'node:stream'

const template=JSON.parse(readFileSync(new URL('../../examples/r03.axisflow.json',import.meta.url)))
for(const found of [false,true])test('R03 workflow · '+(found?'placement':'no detection'),async()=>{
 const calls=[]
 const flow=new Flow(template,async(name,p)=>{
  calls.push(name)
  if(name==='r03.analyze'){
   assert.equal(p.retry,true)
   return {found}
  }
  return {deposited:name==='r03.place'}
 })
 while(flow.id)await flow.step()
 assert.deepEqual(calls,['r03.prepare','r03.capture','r03.analyze',...(found?['r03.plan','r03.pick','r03.place']:[])])
 assert.equal(flow.vars.resultado,found?'R03 · OK · CV-03':'R03 · STOP · CV-03')
})

test('R03 API · reject requests outside the local editor or invalid data',async()=>{
 const port=4293
 async function post(url,data,headers={}){
  const req=Object.assign(Readable.from([Buffer.from(data)]),{method:'POST',url,headers:{
   origin:'http://127.0.0.1:4293','x-easytwin':'R03','content-type':'application/json',...headers}})
  let status
  await r03API(req,{writeHead(code){status=code},end(){}},port)
  return status
 }
 assert.equal(await post('/api/r03/plan','{}',{origin:'https://example.org'}),403)
 assert.equal(await post('/api/r03/status','{}',{'x-easytwin':''}),403)
 assert.equal(await post('/api/r03/vision','{"image":42}'),400)
 assert.equal(await post('/api/r03/plan',' '.repeat(65537)),413)
 assert.equal(await post('/api/r03/replan','{}',{origin:'https://example.org'}),403)
 assert.equal(await post('/api/r03/replan','{}'),400)
 assert.equal(await post('/api/r03/replan',' '.repeat(65537)),413)
 assert.equal(await post('/api/r03/run','{}'),404)
})
