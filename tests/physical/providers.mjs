import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import http from 'node:http'
import {mock} from 'node:test'
import {physicalAPI} from '../../server/physical-api.mjs'
import {Codex} from '../../server/copilot/codex.mjs'
import {askVision} from '../../server/copilot/physical.mjs'

// Two loopback listeners and a stubbed CLI. No provider, account or stored key.
async function local(handler){
 const server=http.createServer(handler).listen(0,'127.0.0.1')
 await once(server,'listening')
 return {server,url:'http://127.0.0.1:'+server.address().port}
}
const image='data:image/jpeg;base64,'+readFileSync(new URL('../../assets/textures/pbr-coat-diff.jpg',import.meta.url)).toString('base64')
const prompt='Find the ring.',key='TEST_ONLY_012345'
const selection={answer:'The ring is on the left.',ids:[19]}
const wrapped='```json\n'+JSON.stringify(selection)+'\n```'
const seen=[]
let mode='',content=wrapped,waiting
const provider=await local(async(req,res)=>{
 let raw=''
 for await(const chunk of req)raw+=chunk
 seen.push({path:req.url,verb:req.method,auth:req.headers.authorization,raw})
 if(mode==='wait'){
  waiting.resolve()
  return
 }
 if(mode==='redirect'){
  res.writeHead(307,{Location:'/leaked'})
  return res.end()
 }
 if(mode==='reject'){
  res.writeHead(401)
  return res.end('Do not echo '+key+' '+image)
 }
 if(mode==='huge')return res.end(' '.repeat(270000))
 if(mode==='malformed')return res.end('not JSON')
 if(req.url.endsWith('/models'))return res.end(JSON.stringify({data:[
  {id:'nvidia/visual:v2'},{id:'second'},{id:'second'},{id:'<invalid>'},{id:req.headers.authorization?.slice(7)},null
 ]}))
 res.end(JSON.stringify({choices:[{message:{content}}]}))
})
const app=await local((req,res)=>physicalAPI(req,res,req.socket.localPort))
const fetchLoopback=globalThis.fetch
let outside=0
mock.method(globalThis,'fetch',(url,opts)=>{
 if(![app.url,provider.url].includes(new URL(url).origin)){
  outside++
  throw Error('Unexpected non-test destination')
 }
 return fetchLoopback(url,opts)
})
let starts=0,closes=0
const asks=[]
mock.method(Codex.prototype,'start',async function(){
 starts++
 assert.equal(this.safety,true)
 assert.deepEqual(this.tools,[])
 return [{id:'text',vision:false},{id:'a',vision:true,efforts:['low'],default:true},{id:'b',vision:true,efforts:[]}]
})
mock.method(Codex.prototype,'ask',async function(turn){
 asks.push(turn)
 if(mode==='cliError')throw Error('Do not echo '+key)
 this.emit({type:'delta',text:wrapped})
 this.emit({type:'done'})
})
mock.method(Codex.prototype,'close',()=>{closes++})
const headers={Origin:app.url,'Content-Type':'application/json','X-Easy-Twin':'physical'}
const profilePath='/api/physical/profiles',askPath='/api/physical'
async function post(path,body,status=200,extra={}){
 const res=await fetch(app.url+path,{method:'POST',headers:{...headers,...extra},body:JSON.stringify(body)})
 const raw=await res.text()
 assert.equal(res.status,status,raw)
 assert.ok(!raw.includes(key)&&!raw.includes('data:image/'))
 assert.equal(res.headers.get('cache-control'),'no-store')
 return JSON.parse(raw)
}
const profile=(body,...args)=>post(profilePath,body,...args)
const photo=(data={},status)=>post(askPath,{prompt,image,...data},status)
const base=provider.url+'/v1'
const defaults={profiles:{codex:{model:''}}}
const save={action:'save',engine:'nvidia',base,model:'nvidia/visual:v2'}
const models={action:'models',engine:'nvidia'}
const one={engine:'nvidia',language:'en'}
try{
 assert.deepEqual(await profile({action:'list'}),defaults)
 await profile({...save,apiKey:key},403,{Origin:'https://example.invalid'})
 await profile(save,403,{'X-Easy-Twin':'incorrect'})
 await profile(save,403,{'Content-Type':'text/plain'})
 assert.equal((await fetch(app.url+profilePath)).status,403)
 await profile({action:'models',engine:'other'},400)
 await profile({action:'invalid',engine:'codex'},400)
 await profile({...save,model:''},400)
 await profile({...save,model:'<invalid>'},400)
 await profile({...save,apiKey:key+'\n'},400)
 for(const bad of ['file:///tmp/test','http://example.invalid/v1','http://localhost.example.invalid','http://127.1:8000',
  'https://u:p@example.invalid/v1','https://@example.invalid','https://example.invalid/v1?x=y',
  'https://example.invalid/v1#','https://example.invalid\\path','http://localhost:90000']){
  await profile({...models,base:bad,apiKey:key},400)
 }
 assert.equal(seen.length,0)
 assert.equal(outside,0)
 await photo(one,409)
 const connected=await profile({...save,apiKey:key})
 assert.deepEqual(connected,{profiles:{codex:{model:''},nvidia:{base,model:save.model,hasKey:true}}})
 assert.deepEqual(await profile({action:'list'}),connected)
 assert.deepEqual(await profile(models),{models:['nvidia/visual:v2','second']})
 assert.deepEqual(seen.at(-1),{verb:'GET',path:'/v1/models',auth:'Bearer '+key,raw:''})
 await profile({...models,base:base+'/other'})
 assert.equal(seen.at(-1).auth,undefined)
 await profile({...models,apiKey:''})
 assert.equal(seen.at(-1).auth,undefined)
 assert.deepEqual(await profile(save),connected)
 assert.deepEqual(await photo(one),{...selection,model:save.model})
 const sent=seen.at(-1),payload=JSON.parse(sent.raw)
 assert.equal(sent.verb,'POST')
 assert.equal(sent.path,'/v1/chat/completions')
 assert.equal(sent.auth,'Bearer '+key)
 assert.equal(payload.model,save.model)
 assert.equal(payload.messages[0].role,'system')
 assert.match(payload.messages[0].content,/wrist camera/)
 assert.deepEqual(payload.messages[1],{role:'user',content:[{type:'image_url',image_url:{url:image}},{type:'text',text:prompt}]})
 assert.ok(!sent.raw.includes(key))
 content=JSON.stringify(selection)
 assert.deepEqual(await photo({engine:'nvidia',model:'second'}),{...selection,model:'second'})
 assert.match(JSON.parse(seen.at(-1).raw).messages[0].content,/cámara de muñeca/)
 assert.deepEqual(await profile({action:'list'}),connected)
 const beforeInvalid=seen.length
 for(const args of [{engine:'unknown'},{image:'file:///picture.jpg'},{image:'data:image/jpeg;base64,AAAA'},
  {prompt:' '},{prompt:'x'.repeat(1601)},{model:42},{base},{apiKey:key}])await photo({...one,...args},400)
 assert.equal(seen.length,beforeInvalid)
 for(content of ['Extra '+wrapped,wrapped+' extra',JSON.stringify({...selection,move:true}),JSON.stringify({...selection,answer:key}),
  JSON.stringify({...selection,ids:[1,1]}),JSON.stringify({...selection,ids:['1']}),JSON.stringify({...selection,ids:[0]})]){
  await photo(one,502)
 }
 content=wrapped
 for(mode of ['redirect','reject','huge','malformed'])await photo(one,502)
 mode=''
 assert.ok(!seen.some(r=>r.path==='/leaked'))
 assert.equal((await profile({...save,base:base+'/'})).profiles.nvidia.hasKey,false)
 await photo(one)
 assert.equal(seen.at(-1).auth,undefined)
 await profile({...save,apiKey:key})
 assert.equal((await profile({...save,apiKey:''})).profiles.nvidia.hasKey,false)
 await profile({...save,engine:'remote',model:'second'})
 assert.deepEqual(await photo({engine:'remote'}),{...selection,model:'second'})
 assert.equal(seen.at(-1).auth,undefined)

 mode='wait'
 waiting=Promise.withResolvers()
 const controller=new AbortController()
 const pending=askVision({...one,prompt,image,signal:controller.signal})
 await waiting.promise
 controller.abort()
 await assert.rejects(pending,{name:'AbortError'})
 mode=''
 const timeout=mock.method(AbortSignal,'timeout',()=>AbortSignal.abort())
 try{await assert.rejects(askVision({...one,prompt,image}),{status:504})}finally{timeout.mock.restore()}

 assert.deepEqual(await profile({action:'models',engine:'codex'}),{models:['a','b']})
 assert.equal(asks.length,0)
 await profile({action:'save',engine:'codex',model:'b'})
 assert.deepEqual(await photo(),{...selection,model:'b'})
 assert.equal(asks.at(-1).model,'b')
 assert.deepEqual(await photo({model:'a'}),{...selection,model:'a'})
 await photo({model:'text'},409)
 mode='cliError'
 await photo({},502)
 mode=''
 for(const engine of ['nvidia','remote','codex'])await profile({action:'delete',engine})
 assert.deepEqual(await profile({action:'list'}),defaults)
 assert.deepEqual(await photo(),{...selection,model:'a'})
 await photo(one,409)
 assert.equal(starts,closes)
 assert.equal(outside,0)
 console.log('Perfiles de visión · Codex simulado y dos proveedores HTTP locales verificados sin conexiones externas.')
}finally{
 mock.restoreAll()
 for(const {server} of [app,provider]){
  server.close()
  server.closeAllConnections()
 }
}
