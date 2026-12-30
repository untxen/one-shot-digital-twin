import {once} from 'node:events'
import assert from 'node:assert/strict'
import {createConnector} from '../../server/web-codex.mjs'

let time=0,count=0,accepted=false
const server=createConnector({
 now:()=>time,available:()=>true,
 approve:async()=>{count++;return accepted},
 vision:async({engine,prompt})=>({model:engine,answer:prompt,ids:[1]})
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin='https://untxen.github.io'
const base='http://127.0.0.1:'+server.address().port+'/api/'
const request=(path,data={},key,site=origin,method='POST')=>fetch(base+path,{
 method,headers:{Origin:site,'Content-Type':'application/json','X-Easy-Twin':'codex-web',...(key?{Authorization:'Bearer '+key}:{})},
 body:method==='POST'?JSON.stringify(data):undefined
})
try{
 for(const site of ['null',origin+'.example.com','http://untxen.github.io','https://example.com']){
  const denied=await request('connect',{scope:'vision'},null,site)
  assert.equal(denied.status,403)
  assert.equal(denied.headers.get('access-control-allow-origin'),null)
 }
 const preflight=await request('connect',{},null,origin,'OPTIONS')
 assert.equal(preflight.status,204)
 assert.equal(preflight.headers.get('access-control-allow-origin'),origin)
 assert.equal((await request('connect',{scope:'vision',base:'invalid'})).status,400)
 assert.equal(count,0)
 assert.equal((await request('connect',{scope:'vision'})).status,403)
 assert.equal(count,1)
 accepted=true
 assert.equal((await request('connect',{scope:'vision'})).status,429)
 time+=6000
 const {key}=await (await request('connect',{scope:'vision'})).json()
 assert.equal(key.length,43)
 assert.equal((await request('physical',{engine:'codex'})).status,401)
 assert.equal((await request('physical',{engine:'nvidia'},key)).status,400)
 assert.equal((await request('physical',{engine:'codex',base:'invalid'},key)).status,400)
 assert.deepEqual(await (await request('physical',{engine:'codex',prompt:'Find the blue frame'},key)).json(),{model:'codex',answer:'Find the blue frame',ids:[1]})
 for(const path of ['ask','access','stream','physical/profiles','result','reset','pair'])
  assert.equal((await request(path,{},key)).status,403)
 const editor=await (await request('connect',{scope:'editor'})).json()
 assert.notEqual(key,editor.key)
 for(const path of ['physical','access','pair','physical/profiles'])assert.equal((await request(path,{},editor.key)).status,403)
 assert.equal((await request('disconnect',{},editor.key)).status,200)
 assert.equal((await request('ask',{},editor.key)).status,401)
 time+=31*60000
 assert.equal((await request('physical',{engine:'codex'},key)).status,401)
 console.log('Web Codex · origin, consent, expiry, editor and vision isolation OK')
}finally{server.close()}
