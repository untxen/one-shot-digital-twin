import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import test from 'node:test'
import {readR03} from '../../server/r03.mjs'

// This layer checks transport and schema. Pillow checks the decoded frame in the worker.
const capture={image:'data:image/jpeg;base64,/9j/2Q==',prompt:'¿Qué ves?'}
function validate(body){
 const req=Readable.from([Buffer.from(JSON.stringify(body))])
 req.headers={}
 return readR03(req,'vision')
}

test('Vision accepts detection by default and description only on explicit request',async()=>{
 for(const data of [capture,{...capture,task:'describe'}]){
  assert.deepEqual(await validate(data),{data})
 }
 for(const task of ['detect','describe ','Describe','',null,false,1,{},['describe']]){
  assert.deepEqual(await validate({...capture,task}),{status:400})
 }
})

test('Description uses the same camera payload limits as detection',async()=>{
 const data={...capture,task:'describe'}
 for(const bad of [{model:'other'},{prompt:' '},{prompt:'x'.repeat(501)},{prompt:'<|image_pad|>'},
  {image:'file:///test.jpg'},{image:'data:image/jpeg;base64,%%%='}]){
  assert.deepEqual(await validate({...data,...bad}),{status:400})
 }
 assert.deepEqual(await validate({...data,image:'data:image/jpeg;base64,'+'A'.repeat(4000000)}),{status:413})
})
