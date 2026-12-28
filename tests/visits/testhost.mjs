// Only loopback sockets. No connector binary is run and no public hostname is
// resolved. The deliberately fake URL exercises just the invitation format.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {once,EventEmitter} from 'node:events'
import {PassThrough} from 'node:stream'
import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {mkdtemp,writeFile,unlink,rmdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {connectorFile,createVisitHost,guard} from '../../server/visits/host-visit.mjs'

const fake='https://unit-test-only.trycloudflare.com'
const owner=randomBytes(32).toString('hex'),other=randomBytes(32).toString('hex')
const start={action:'start',owner},status={action:'status',owner},stop={action:'stop',owner}
const endpoint='/api/visits'
const base='http://127.0.0.1:'
const request=(origin,data,opts={})=>fetch(origin+endpoint,{
 method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},
 body:typeof data==='string'?data:JSON.stringify(data),signal:AbortSignal.timeout(6000),
 ...opts
})
async function until(test){
 const until=performance.now()+3500
 while(!test()){
  assert.ok(performance.now()<until,'No se completó el cambio de estado.')
  await delay(10)
 }
}
async function fixture(test,settings={}){
 const children=[]
 const host=createVisitHost({...settings,launch(local,ready,fail){
  assert.match(local,/^http:\/\/127\.0\.0\.1:\d+$/)
  const c={local,ready,fail,stopped:0,close(){this.stopped++}}
  children.push(c)
  return c
 }})
 const server=createServer((req,res)=>host.handle(req,res,req.socket.localPort))
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const origin=base+server.address().port
 async function post(data,code=200,options={}){
  const r=await request(origin,data,options)
  assert.equal(r.status,code)
  assert.equal(r.headers.get('cache-control'),'no-store')
  assert.equal(r.headers.get('access-control-allow-origin'),null)
  const body=await r.json()
  assert.ok(!JSON.stringify(body).includes(owner))
  if(code!==200)assert.deepEqual(Object.keys(body),['error'])
  return body
 }
 try{await test({host,origin,post,children})}
 finally{
  await host.shutdown()
  await new Promise(resolve=>{server.close(resolve);server.closeAllConnections()})
  for(const child of children)assert.equal(child.stopped,1)
 }
}

await fixture(async({children,post,origin})=>{
 const json={'Content-Type':'application/json'}
 for(const headers of [json,{...json,Origin:fake},{...json,Origin:'null'},{...json,Origin:origin,'Sec-Fetch-Site':'cross-site'}])
  await post(start,403,{headers})
 await post(start,405,{method:'GET',body:undefined})
 await post(start,415,{headers:{Origin:origin,'Content-Type':'text/plain'}})
 await post(start,415,{headers:{...json,Origin:origin,'Content-Encoding':'gzip'}})
 await post('a'.repeat(257),413)
 for(const input of [null,'{',{},[],{action:'start'}, {...start,owner:'not-a-secret'},
  {...start,owner:'g'.repeat(64)}, {...start,url:fake},{...start,program:'unused'}, {...start,action:'other'}])
  await post(input,400)
 assert.deepEqual(await post(status),{active:false})
 assert.deepEqual(await post(stop),{active:false})
 assert.equal(children.length,0)
 const creating=post(start)
 await until(()=>children.length)
 const c=children[0]
 assert.notEqual(c.local,origin)
 assert.deepEqual(await post(status),{active:false,starting:true})
 await post({...start,owner:other},409)
 c.ready(fake)
 const live=await creating
 assert.equal(live.active,true)
 assert.ok(live.remaining>7190&&live.remaining<=7200)
 assert.match(live.url,/^http:\/\/127\.0\.0\.1:\d+\/\?walk=1#visit=[\w-]{43}$/)
 assert.ok(live.invite===live.url.replace(c.local,fake))
 assert.ok((await post(start)).invite===live.invite)
 assert.ok((await post(status)).url===live.url)
 assert.equal(children.length,1)
 await post({...status,owner:other},409)
 await post({...stop,owner:other},409)
 // This port only serves the isolated visit, without host controls or MCP.
 assert.equal((await request(c.local,stop)).status,404)
 assert.equal((await fetch(c.local+'/mcp')).status,404)
 const auth='Bearer '+new URL(live.url).hash.slice(7)
 const join=await fetch(c.local+'/visit',{method:'POST',
  headers:{...json,Origin:fake,Authorization:auth},
  body:JSON.stringify({id:randomBytes(20).toString('hex'),join:true})})
 assert.ok((await join.json()).invite===live.invite)
 assert.deepEqual(await post(stop),{active:false})
 assert.equal(c.stopped,1)
 await assert.rejects(fetch(c.local,{signal:AbortSignal.timeout(1200)}))
 assert.deepEqual(await post(status),{active:false})
 // A cancelled creation cannot later resurrect the room.
 const cancelled=post(start,409)
 await until(()=>children.length===2)
 await post(stop)
 children[1].ready(fake)
 await cancelled
 assert.deepEqual(await post(status),{active:false})
})

await fixture(async({children,post,host})=>{
 for(const error of ['failed','mismatch','missing']){
  const index=children.length,opening=post(start,503)
  await until(()=>children.length>index)
  children[index].fail(error)
  await opening
  await until(()=>children[index].stopped)
 }
 const invalid=post(start,503)
 await until(()=>children.length===4)
 children[3].ready(fake+'.example.test')
 await invalid
 await until(()=>children[3].stopped)
 const active=post(start)
 await until(()=>children.length===5)
 children[4].ready(fake);await active
 children[4].fail('failed')
 await until(()=>children[4].stopped)
 assert.deepEqual(await post(status),{active:false})
 const closing=post(start)
 await until(()=>children.length===6)
 children[5].ready(fake);await closing
 await host.shutdown()
 assert.equal(children[5].stopped,1)
 await post(start,503)
})
await fixture(async({children,post})=>{
 await post(start,504)
 await until(()=>children[0]?.stopped)
},{timeout:200})
await fixture(async({children,post,origin})=>{
 const creating=post(start)
 await until(()=>children.length)
 children[0].ready(fake)
 await creating
 await until(()=>children[0].stopped)
 assert.deepEqual(await post(status),{active:false})
 const cancel=new AbortController()
 const attempt=request(origin,start,{signal:cancel.signal})
 await until(()=>children.length>1)
 cancel.abort()
 await assert.rejects(attempt)
 await until(()=>children[1].stopped)
},{lifetime:300})

// Verify the IPC owner process never forwards invitation tokens or raw log
// output. Its disconnect handler must also handle abrupt editor termination.
{
 const channel=new EventEmitter(),child=new EventEmitter(),sent=[]
 channel.connected=true
 channel.send=value=>sent.push(value)
 channel.disconnect=()=>{channel.connected=false;channel.emit('disconnect')}
 Object.assign(child,{pid:1,stdout:new PassThrough(),stderr:new PassThrough(),exitCode:null,signalCode:null})
 child.kill=signal=>{child.signalCode=signal;child.emit('exit')}
 const local=base+'42123'
 await guard(local,channel,async()=>'/fake/cloudflared',(file,args,opts)=>{
  assert.equal(file,'/fake/cloudflared')
  assert.deepEqual(args,['tunnel','--no-autoupdate','--url',local])
  assert.equal(opts.shell,false)
  assert.equal(opts.windowsHide,true)
  return child
 })
 child.stdout.write('Ignored diagnostic\n')
 child.stderr.write('|  '+fake+'   |\n')
 child.stderr.write(fake+'\n')
 assert.deepEqual(sent,[{origin:fake}])
 channel.disconnect()
 assert.equal(child.signalCode,'SIGKILL')
 child.stdout.end();child.stderr.end()
}
{
 const folder=await mkdtemp(join(tmpdir(),'easy-twin-visit-'))
 const bad=join(folder,'cloudflared.exe')
 try{
  await assert.rejects(connectorFile({folder,path:'',platform:'win32'}),/missing/)
  await writeFile(bad,'file for integrity check only')
  await assert.rejects(connectorFile({folder,path:'',platform:'win32'}),/mismatch/)
 }finally{
  await unlink(bad).catch(()=>{})
  await rmdir(folder)
 }
}
// The actual editor endpoint is checked read-only on a randomly assigned port.
{
 const server=spawn(process.execPath,['server/server.mjs'],{windowsHide:true,env:{...process.env,PORT:'0',AXIS_SITE_ORIGIN:''}})
 try{
  const [chunk]=await once(server.stdout,'data')
  const origin=chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0]
  assert.deepEqual(await (await request(origin,status)).json(),{active:false})
  assert.equal((await request(origin,status,{headers:{Origin:fake,'Content-Type':'application/json'}})).status,403)
 }finally{server.kill()}
}
console.log('Visitas desde el editor · propietario, aislamiento, conexión simulada, cancelación, caducidad y cierre verificados')
