import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:net'
const tmp=createServer().listen(0,'127.0.0.1')
await once(tmp,'listening')
const port=tmp.address().port
await new Promise(r=>tmp.close(r))
const base='http://127.0.0.1:'+port,site='https://example.test'
const child=spawn(process.execPath,['server/server.mjs'],{env:{...process.env,PORT:String(port),AXIS_SITE_ORIGIN:site},windowsHide:true})
const send=(path,json,token='',origin=base)=>fetch(base+path,{method:'POST',headers:{...(origin?{Origin:origin}:{}),'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+token},body:JSON.stringify(json),signal:AbortSignal.timeout(6000)})
try{
 await once(child.stdout,'data')
 assert.equal((await send('/api/connect',{},'','https://invalid.test')).status,403)
 assert.equal((await send('/api/connect',{code:'invalid'},'',site)).status,403)
 const {key}=await (await send('/api/connect',{})).json()
 assert.ok(key)
 assert.equal((await send('/api/models',{},key,site)).status,401)
 const stream=await send('/api/stream',{},key)
 const reader=stream.body.pipeThrough(new TextDecoderStream()).getReader()
 assert.equal(JSON.parse((await reader.read()).value).type,'ready')
 const {token}=await (await send('/api/access',{enable:true},key)).json()
 assert.ok(token&&token!==key)
 const mcp=(method,params={},k=token)=>send('/mcp',{jsonrpc:'2.0',id:10,method,params},k,'')
 assert.equal((await mcp('ping',{},key)).status,401)
 const init=await (await mcp('initialize',{protocolVersion:'2025-11-25'})).json()
 assert.equal(init.result.serverInfo.name,'axis-openusd')
 assert.equal((await send('/mcp',{jsonrpc:'2.0',method:'notifications/initialized'},token,'')).status,202)
 const list=await (await mcp('tools/list')).json()
 assert.equal(list.result.tools.length,3)
 const call=mcp('tools/call',{name:'axis_run',arguments:{command:'robot.axis',params:'{"index":1,"value":15}'}})
 const job=JSON.parse((await reader.read()).value)
 assert.equal(job.command,'robot.axis')
 assert.equal(job.params.value,15)
 await send('/api/result',{id:job.id,value:{value:15}},key)
 assert.equal((await (await call).json()).result.content[0].text,'{"value":15}')
 await send('/api/access',{enable:false},key)
 assert.equal((await mcp('tools/list')).status,401)
 await send('/api/disconnect',{},key)
 assert.equal((await send('/api/access',{enable:true},key)).status,401)
 console.log('HTTP MCP · origin, pairing, token scope, RPC, queue, revocation and disconnection OK')
}finally{child.kill()}
