import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {request} from 'node:http'
import test from 'node:test'
import {createConnector} from '../../server/web-codex.mjs'

const origin='https://untxen.github.io'
const grant={scope:'r03',language:'en'}
const status={vision:{ok:true},planning:{available:true}}
const capture={
 image:'data:image/jpeg;base64,'+readFileSync(new URL('../copilot/fixtures/palletizer-vision.jpg',import.meta.url)).toString('base64'),
 prompt:'Locate the cardboard box on the rollers.'
}
const plan={
 q:[0,25.67,59.2,90,30,-90],pick:[1.62,.16,1.103],yaw:18,place:[.04,1.71,.223],placeYaw:0,
 obstacles:[{center:[1.6,0,.4],size:[.5,.4,.3],yaw:0}]
}
const replan={
 model:'arm',q:[-31,-9,-13,22,59],goalQ:[-51,-21,3,18,63],
 obstacles:[{center:[.85,-1.42,1.15],size:[.14,.14,2.3]}]
}

// Each test owns a loopback-only listener, a clock, consent and GPU doubles.
// No device, Codex sign-in, Python process or native confirmation is used.
async function fixture(t,overrides={}){
 let now=0
 const prompts=[],calls=[]
 const server=createConnector({
  now:()=>now,available:()=>false,gpuAvailable:()=>true,
  approve:async(scope,language)=>{prompts.push([scope,language]);return true},
  gpu:async(op,data)=>{calls.push([op,data]);return {ok:true,data:op==='status'?status:{},ms:123}},
  ...overrides
 })
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const port=server.address().port
 function send(path,data={},key,extra={},method='POST'){
  const headers={Origin:origin,'Content-Type':'application/json','X-Easy-Twin':'codex-web',...extra}
  if(key)headers.Authorization='Bearer '+key
  const body=method==='POST'?(typeof data==='string'?data:JSON.stringify(data)):''
  headers['Content-Length']=Buffer.byteLength(body)
  return new Promise((resolve,reject)=>{
   const req=request({host:'127.0.0.1',port,path:'/api/'+path,method,headers,signal:AbortSignal.timeout(5000)},res=>{
    let text=''
    res.setEncoding('utf8')
    res.on('data',chunk=>{text+=chunk})
    res.on('end',()=>resolve({code:res.statusCode,headers:res.headers,text}))
    res.on('error',reject)
   })
   req.on('error',reject)
   req.end(body)
  })
 }
 async function connect(scope='r03'){
  const response=await send('connect',{...grant,scope})
  assert.equal(response.code,200)
  const token=JSON.parse(response.text)
  assert.equal(token.scope,scope)
  assert.match(token.key,/^[A-Za-z0-9_-]{43}$/)
  return token.key
 }
 return {send,connect,calls,prompts,advance:ms=>{now+=ms}}
}

test('Web R03 · exact origin, host, CORS preflight and request marker',async t=>{
 const {send,prompts,calls}=await fixture(t)
 for(const headers of [{Origin:'null'},{Origin:'http://untxen.github.io'},{Origin:origin+'.example.org'},
  {Origin:'https://example.org'},{Host:'localhost:4296'}]){
  for(const method of ['POST','OPTIONS']){
   const res=await send('connect',grant,null,headers,method)
   assert.equal(res.code,403)
   assert.equal(res.headers['access-control-allow-origin'],undefined)
  }
 }
 for(const path of ['connect','r03/status','r03/vision','r03/plan','r03/replan','disconnect']){
  const {code,headers}=await send(path,{},null,{'X-Easy-Twin':'','Access-Control-Request-Method':'POST',
   'Access-Control-Request-Headers':'authorization,content-type,x-easy-twin'},'OPTIONS')
  assert.equal(code,204)
  assert.equal(headers['access-control-allow-origin'],origin)
  assert.equal(headers['access-control-allow-private-network'],'true')
  assert.equal(headers.vary,'Origin')
  assert.deepEqual(headers['access-control-allow-methods'].split(/, */).sort(),['OPTIONS','POST'])
  const allowed=headers['access-control-allow-headers'].toLowerCase().split(/, */)
  for(const name of ['authorization','content-type','x-easy-twin'])assert.ok(allowed.includes(name))
 }
 for(const headers of [{'X-Easy-Twin':''},{'Content-Type':'text/plain'}])
  assert.equal((await send('connect',grant,null,headers)).code,403)
 assert.equal((await send('connect',grant,null,{},'GET')).code,403)
 for(const data of [{...grant,model:'other'},{scope:['r03']},{scope:'toString'}])
  assert.equal((await send('connect',data)).code,400)
 assert.deepEqual(prompts,[])
 assert.deepEqual(calls,[])
})

test('Web R03 · availability and explicit desktop approval are independent of Codex',async t=>{
 const missing=await fixture(t,{available:()=>true,gpuAvailable:()=>false})
 const offline=await missing.send('connect',grant)
 assert.equal(offline.code,503)
 assert.deepEqual(JSON.parse(offline.text),{reason:'missing'})
 assert.deepEqual(missing.prompts,[])
 let approved=false
 const {send,connect,advance}=await fixture(t,{approve:async()=>approved})
 const denied=await send('connect',grant)
 assert.equal(denied.code,403)
 assert.deepEqual(JSON.parse(denied.text),{reason:'denied'})
 approved=true
 assert.equal((await send('connect',grant)).code,429)
 advance(6000)
 await connect()
})

test('Web R03 · one grant covers the four GPU operations and expires after inactivity',async t=>{
 const {send,connect,advance,prompts,calls}=await fixture(t)
 const key=await connect()
 assert.deepEqual(prompts,[['r03','en']])
 assert.equal((await send('r03/status')).code,401)
 assert.equal((await send('r03/status',{},'x'.repeat(43))).code,401)
 for(const path of ['r03/status','r03/vision','r03/plan','r03/replan','disconnect'])
  assert.equal((await send(path,{},key,{'X-Easy-Twin':'wrong'})).code,403)
 for(const [op,data] of [['status',{}],['vision',capture],['plan',plan],['replan',replan]]){
  advance(15*60000)
  const res=await send('r03/'+op,data,key)
  assert.equal(res.code,200)
  assert.equal(res.headers['cache-control'],'no-store')
  assert.equal(JSON.parse(res.text).ok,true)
 }
 assert.deepEqual(calls,[['status',{}],['vision',capture],['plan',plan],['replan',replan]])
 advance(31*60000)
 const expired=await send('r03/status',{},key)
 assert.equal(expired.code,401)
 assert.equal(JSON.parse(expired.text).error,'R03_SESSION_EXPIRED')
 assert.equal(calls.length,4)
})

test('Web R03 · editor, Codex vision and GPU sessions do not share privileges',async t=>{
 const {send,connect,calls}=await fixture(t,{available:()=>true})
 const key=await connect()
 for(const path of ['physical','models','ask','stream','result','reset','stop','r03/run','r03/plan?mode=other'])
  assert.equal((await send(path,{},key)).code,403,path)
 for(const scope of ['vision','editor']){
  const other=await connect(scope)
  assert.notEqual(key,other)
  for(const op of ['status','vision','plan','replan'])
   assert.equal((await send('r03/'+op,{},other)).code,403)
  assert.equal((await send('disconnect',{},other)).code,200)
 }
 assert.deepEqual(calls,[])
 assert.equal((await send('r03/status',{},key)).code,200)
 assert.equal((await send('disconnect',{},key)).code,200)
 assert.equal((await send('r03/status',{},key)).code,401)
})

test('Web R03 · malformed or oversized requests never reach the worker',async t=>{
 const {send,connect,calls}=await fixture(t)
 const key=await connect()
 const invalid={
  status:['{',null,[],{scope:'editor'}],
  replan:[{}, {...replan,model:'other'},{...replan,model:'r03'},{...replan,q:[0]},
   {...replan,goalQ:[0,0,0,0,111]},{...replan,obstacles:[]},{...replan,urdf:'arm.urdf'},
   {...replan,obstacles:[{...replan.obstacles[0],mesh:'external'}]}],
  vision:[{}, {...capture,prompt:' '},{...capture,prompt:'a'.repeat(501)},{...capture,prompt:'<|image_pad|>'},
   {...capture,image:'https://example.org/image.jpg'},{...capture,image:'data:image/jpeg;base64,%%'},
   {...capture,model:'other'}],
  plan:[{}, {...plan,q:[0]},{...plan,pick:[0,0,null]},{...plan,yaw:181},{...plan,placeYaw:'0'},
   {...plan,obstacles:[]},{...plan,obstacles:Array(65).fill(plan.obstacles[0])},
   {...plan,obstacles:[{center:[0,0,0],size:[1,0,1]}]}, {...plan,robot:'other'}]
 }
 for(const [op,bodies] of Object.entries(invalid))for(const data of bodies)
  assert.equal((await send('r03/'+op,data,key)).code,400,op)
 for(const [op,limit] of [['status',2048],['plan',65536],['replan',65536],['vision',4000000]])
  assert.equal((await send('r03/'+op,' '.repeat(limit+1),key)).code,413,op)
 assert.equal(calls.length,0)
})

test('Web R03 · reject concurrent work and discard a result after disconnect',async t=>{
 const entered=Promise.withResolvers(),release=Promise.withResolvers()
 const {send,connect}=await fixture(t,{gpu:async(op,data,signal)=>{
  entered.resolve(signal)
  await release.promise
  return {ok:true,data:status,ms:123}
 }})
 const key=await connect()
 const pending=send('r03/status',{},key)
 try{
  const signal=await Promise.race([entered.promise,pending.then(r=>assert.fail('Worker not called: '+r.code))])
  assert.equal(signal.aborted,false)
  assert.equal((await send('r03/plan',plan,key)).code,429)
  assert.equal((await send('disconnect',{},key)).code,200)
  assert.equal(signal.aborted,true)
 }finally{release.resolve()}
 const result=await pending
 assert.equal(result.code,401)
 assert.doesNotMatch(result.text,/planning/)
})

test('Web R03 · local worker diagnostics stay on the PC',async t=>{
 const secret='private GPU details'
 const {send,connect}=await fixture(t,{gpu:async op=>{
  if(op==='vision')throw Error(secret)
  if(op==='plan'||op==='replan')return {ok:false,error:secret}
  return {ok:true,ms:42,data:{
   vision:{ok:true,gpu:'NVIDIA RTX',loaded:false,model:'Cosmos-Reason2-2B',path:secret,backend:'C:/private/weights'},
   planning:{available:false,error:secret}
  }}
 }})
 const key=await connect()
 for(const [op,data] of [['plan',plan],['vision',capture],['replan',replan]]){
  const res=await send('r03/'+op,data,key)
  assert.equal(res.code,503)
  assert.deepEqual(JSON.parse(res.text),{ok:false,error:'R03_'+op.toUpperCase()+'_FAILED'})
 }
 const probe=await send('r03/status',{},key)
 assert.equal(probe.code,200)
 assert.deepEqual(JSON.parse(probe.text),{ok:true,ms:42,data:{
  vision:{ok:true,gpu:'NVIDIA RTX',loaded:false,model:'Cosmos-Reason2-2B'},
  planning:{available:false,error:'R03_PLAN_FAILED'}
 }})
})
