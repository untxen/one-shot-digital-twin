import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {quickOrigin,startVisit} from '../../server/visits/visita.mjs'

// All requests, including those labelled with the proxy origin, stay on
// loopback. No tunnel is needed, started, or contacted by these tests.
const origin='https://twins.example.test'
let ms=0
const room=await startVisit({port:0,now:()=>ms})
const idA=randomUUID(),idB=randomUUID(),idC=randomUUID()
const {local}=room
const secret=new URLSearchParams(new URL(room.url).hash.slice(1)).get('visit')
assert.match(secret,/^[\w-]{43}$/)
const pose={id:idA,x:3,y:-8.92,yaw:277.2,pitch:1,wave:1}
function request(path,init={}){
 return fetch(local+path,{...init,signal:AbortSignal.timeout(6000)})
}
async function submit(input,status=200,headers={},path='/visit'){
 const r=await request(path,{method:'POST',
  headers:{Origin:local,Authorization:'Bearer '+secret,'Content-Type':'application/json',...headers},
  body:typeof input==='string'?input:JSON.stringify(input)})
 assert.equal(r.status,status)
 assert.equal(r.headers.get('cache-control'),'no-store')
 assert.equal(r.headers.get('access-control-allow-origin'),null)
 const body=await r.json()
 assert.ok(!JSON.stringify(body).includes(idA)&&!JSON.stringify(body).includes(idB))
 return body
}
try{
 for(const path of ['/','/?walk=1','/index.html?walk=1']){
  const res=await request(path)
  assert.equal(res.headers.get('cross-origin-opener-policy'),'same-origin')
  assert.equal(res.headers.get('cross-origin-embedder-policy'),'require-corp')
  assert.equal(res.headers.get('cache-control'),'no-store')
  assert.equal(res.headers.get('referrer-policy'),'no-referrer')
  assert.match(res.headers.get('permissions-policy'),/microphone=\(self\)/)
  assert.equal(res.headers.get('set-cookie'),null)
  const html=await res.text()
  assert.ok(html.includes('<head><meta name="easy-twin-visit" content="1">'))
  assert.ok(!html.includes(secret))
 }
 for(const path of ['/main.js','/start.js?v=1.0','/voice.js','/plant.bin','/style.css','/axis.svg']){
  assert.equal((await request(path,{method:'HEAD'})).status,200)
 }
 if(process.argv.includes('--people')){
  for(const path of ['/operario.glb','/operaria.glb']){
   const model=await request(path)
   assert.equal(model.status,200)
   assert.equal(model.headers.get('content-type'),'model/gltf-binary')
   const bytes=Buffer.from(await model.arrayBuffer())
   assert.equal(bytes.toString('ascii',0,4),'glTF')
   assert.equal(bytes.readUInt32LE(8),bytes.length)
  }
 }
 for(const path of ['/mcp','/api/telemetry','/api/access','/api/connect','/api/stream','/server/server.mjs','/src/editor/main.js','/visitante.glb']){
  assert.equal((await request(path)).status,404)
  await submit({},404,{},path)
 }
 assert.equal((await request('/visit')).status,405)
 await submit({id:idA,join:true},403,{Origin:origin})
 await submit({id:idA,join:true},403,{Authorization:'Bearer no'})
 await submit({id:idA,join:true},403,{Origin:'null'})
 assert.equal((await request('/visit',{method:'POST',headers:{Authorization:'Bearer '+secret}})).status,403)
 await submit('{',400)
 await submit(pose,415,{'Content-Type':'text/plain'})
 await submit('a'.repeat(12*1024+1),413)
 for(const bad of [{x:22},{y:-12},{wave:-1},{pitch:84},{yaw:361},{wave:true},{x:'1'},{id:'a'},{command:'action'},{join:true},
  {name:'m'.repeat(29)},{name:'Eva\nLuis'},{name:'Eva\u202eLuis'},{name:5},{name:null},
  {avatar:123},{avatar:'https://example.test/worker.glb'},{avatar:'male'},{avatar:'robot',height:175},{height:175},
  {avatar:'male',height:'175'},{avatar:'female',height:140.5},{avatar:'female',height:139},{avatar:'male',height:216},
  {voice:'true'},{audio:'AQI='},{voice:true,audio:'AQ=='},{voice:true,audio:'##!!'},{voice:true,audio:[]},
  {voice:true,audio:Buffer.alloc(8002).toString('base64')}]){
  await submit({...pose,...bad},400)
 }
 ms=500
 const a=await submit({id:idA,join:true,name:'  Ine\u0301s   del Mar '})
 assert.equal(a.slot,1);assert.equal(a.peer,null);assert.equal(a.frame,0);assert.equal(a.invite,null)
 assert.equal(a.remaining,7200)
 assert.equal(a.self.x,1.55)
 assert.equal(a.self.name,'Inés del Mar')
 assert.equal(a.self.avatar,'robot');assert.ok(!('height' in a.self))
 room.useProxy(origin)
 assert.throws(()=>room.useProxy('https://otro.example.test'))
 assert.ok(room.invite===origin+'/?walk=1#visit='+secret)
 const first=await submit({id:idA,join:true})
 assert.ok(first.invite===room.invite)
 await submit({...pose,avatar:'male',height:215})
 ms+=250
 const b=await submit({id:idB,join:true,avatar:'female',height:140},200,{Origin:origin})
 assert.equal(b.self.x,4.25);assert.equal(b.slot,2)
 assert.equal(b.self.name,'Visitante 2');assert.equal(b.peer.name,'Inés del Mar')
 assert.equal(b.peer.voice,false);assert.equal(b.peer.audio,'')
 assert.equal(b.peer.avatar,'male');assert.equal(b.peer.height,215)
 assert.equal(b.self.avatar,'female');assert.equal(b.self.height,140)
 assert.equal(b.peer.slot,1);assert.equal(b.peer.x,3);assert.equal(b.peer.wave,1)
 assert.equal(b.peer.age,.25);assert.equal(b.frame,2.7)
 await submit({id:idC,join:true},409)
 await submit({...pose,id:idB,x:4.19,yaw:-74,wave:9},200,{Origin:origin})
 const host=await submit(pose)
 assert.equal(host.frame,b.frame)
 assert.equal(host.peer.avatar,'female');assert.equal(host.peer.height,140)
 const again=await submit({id:idB,join:true})
 assert.equal(again.self.avatar,'female');assert.equal(again.self.height,140)
 await submit({...pose,avatar:'robot'})
 const back=await submit({id:idB,join:true})
 assert.equal(back.peer.avatar,'robot');assert.ok(!('height' in back.peer))
 assert.equal(host.peer.slot,2);assert.equal(host.peer.wave,9)
 assert.equal(host.peer.x,4.19);assert.equal(host.peer.yaw,-74)
 // Synthetic sample ramp. No audio devices or files are opened.
 const fake=Buffer.alloc(3200)
 for(let i=0;i<1600;i++)fake.writeInt16LE(i*40-32000,2*i)
 const chunk=fake.toString('base64')
 const talk=async(id,audio='',voice=true,extra={})=>{
  ms+=50
  const result=await submit({...pose,id,audio,voice,...extra})
  return result.peer
 }
 assert.equal((await talk(idA,chunk)).voice,false)
 assert.equal((await talk(idB,'',true,{name:'Leo'})).audio,'')
 assert.equal((await talk(idA,chunk)).name,'Leo')
 const heard=await talk(idB,chunk)
 assert.ok(heard.audio===chunk);assert.equal(heard.voice,true)
 assert.ok((await talk(idA)).audio===chunk)
 assert.equal((await talk(idB)).audio,'')
 await talk(idA,chunk)
 await talk(idA,chunk)
 assert.ok((await talk(idB)).audio===Buffer.concat([fake,fake]).toString('base64'))
 await talk(idA,chunk)
 ms+=501
 assert.equal((await talk(idB)).audio,'')
 await talk(idA,chunk)
 assert.equal((await talk(idB,'',false)).audio,'')
 assert.equal((await talk(idB)).audio,'')
 await talk(idA,chunk)
 await talk(idA,'',false,{name:''})
 const muted=await talk(idB)
 assert.equal(muted.audio,'');assert.equal(muted.voice,false);assert.equal(muted.name,'Visitante 1')
 const limit=Buffer.alloc(8000,1).toString('base64')
 await talk(idA,limit);await talk(idA,limit);await talk(idA,limit)
 assert.equal(Buffer.from((await talk(idB)).audio,'base64').length,16000)
 await talk(idA,chunk)
 await submit({id:idB,leave:true})
 const replacement=await submit({id:idC,join:true})
 assert.equal(replacement.self.avatar,'robot')
 assert.equal(replacement.peer.audio,'')
 assert.equal((await talk(idC)).audio,'')
 await submit({id:idC,leave:true})
 await submit({...pose,id:idB,x:4.19,yaw:-74,wave:9})
 ms+=5_000
 const resume=await submit({id:idB,join:true})
 assert.equal(resume.slot,2);assert.equal(resume.self.x,4.19)
 ms+=7_001
 const idle=await submit({id:idB,join:true})
 assert.equal(idle.peer,null)
 const c=await submit({id:idC,join:true})
 assert.equal(c.slot,1);assert.equal(c.peer.slot,2)
 assert.ok((await submit({id:idC,leave:true})).left)
 assert.equal((await submit({id:idB,join:true})).peer,null)
 ms=500+50_000
 assert.equal((await submit(pose)).frame,540)
 ms=500+111_250
 const wrapped=await submit(pose)
 assert.ok(Math.abs(wrapped.frame-1.5)<1e-8)
 for(let i=0;i<11;i++)await submit(pose)
 await submit(pose,429)
 ms+=100
 await submit(pose)
 // Text messages reuse pose requests. The two session numbers are opaque
 // public generations, not the identifiers used to claim a seat.
 ms+=1000
 const chat=(text,session,id=randomUUID())=>({id,text,session})
 const poll=async(id,extra={})=>{
  ms+=100
  return submit({...pose,id,since:0,...extra})
 }
 const alone=await poll(idA,{chat:chat('Hola',1)})
 assert.equal(alone.chatAck.status,'alone');assert.equal(alone.messages,undefined)
 const joinB=await submit({id:idB,join:true,name:'Luis',since:0})
 const sessionA=joinB.peer.session
 const viewA=await poll(idA,{name:'Mari\u0301a'})
 const sessionB=viewA.peer.session
 assert.ok(Number.isInteger(sessionA)&&Number.isInteger(sessionB)&&sessionA!==sessionB)
 assert.equal(viewA.messages,undefined);assert.equal(viewA.chatAck,undefined)
 for(const bad of [null,{},[],chat('  ',sessionB),chat('a\nb',sessionB),chat('Hola\u2066',sessionB),
  chat('😃'.repeat(281),sessionB),chat('OK',sessionB,'bad'),chat('OK',sessionB,idA),
  {...chat('OK',sessionB),command:'move'},chat(42,sessionB)]){
  const invalid=await poll(idA,{chat:bad})
  assert.equal(invalid.chatAck.status,'invalid')
  assert.equal(invalid.messages,undefined)
 }
 const greeting=chat('  ¿Ves la li\u0301nea?  ',sessionB)
 const sent=await poll(idA,{chat:greeting})
 assert.deepEqual(sent.chatAck,{id:greeting.id,status:'ok'})
 assert.deepEqual(sent.messages,[{seq:1,id:greeting.id,slot:1,name:'María',text:'¿Ves la línea?',age:0}])
 const repeat=await poll(idA,{name:'Eva',chat:greeting})
 assert.equal(repeat.chatAck.status,'ok');assert.equal(repeat.messages.length,1)
 const received=await poll(idB)
 assert.equal(received.peer.name,'Eva');assert.equal(received.messages[0].name,'María')
 assert.equal(received.messages[0].age,.2)
 const quiet=await poll(idB,{since:1})
 assert.equal(quiet.messages,undefined);assert.equal(quiet.chatAck,undefined)
 const plain=chat('<b>Texto</b> /scene.info',sessionA)
 const answer=await poll(idB,{chat:plain,since:1,voice:true})
 assert.equal(answer.messages.length,1)
 assert.equal(answer.messages[0].text,plain.text);assert.equal(answer.messages[0].name,'Luis')
 const long=chat('😃'.repeat(280),sessionB)
 const combined=await poll(idA,{chat:long,voice:true,audio:limit,session:sessionB})
 assert.equal(combined.chatAck.status,'ok')
 assert.equal(combined.messages.at(-1).text,long.text)
 const combinedB=await poll(idB,{since:2,voice:true,session:sessionA})
 assert.equal(combinedB.messages.length,1)
 assert.ok(combinedB.peer.audio===limit)
 // Let the token bucket refill before sending a burst.
 ms+=4500
 for(let i=0;i<4;i++)assert.equal((await poll(idA,{chat:chat('Grupo '+i,sessionB)})).chatAck.status,'ok')
 const delayed=chat('Tras limitar',sessionB)
 const denied=await poll(idA,{chat:delayed})
 assert.equal(denied.chatAck.status,'limited')
 assert.equal(denied.messages.at(-1).text,'Grupo 3')
 assert.equal((await poll(idA,{chat:greeting})).chatAck.status,'ok')
 ms+=1000
 assert.equal((await poll(idA,{chat:delayed})).chatAck.status,'ok')
 // A replacement may take the empty seat before A even notices B has left.
 const race=chat('Solo para Luis',sessionB)
 await poll(idB,{voice:true})
 await poll(idA,{voice:true,audio:chunk,session:sessionB})
 await submit({id:idB,leave:true})
 const next=await submit({id:idC,join:true,name:'Sara'})
 assert.notEqual(next.peer.session,sessionA)
 assert.equal(next.messages,undefined);assert.equal(next.peer.audio,'')
 await poll(idC,{voice:true})
 const late=await poll(idA,{voice:true,audio:chunk,session:sessionB,chat:race})
 assert.notEqual(late.peer.session,sessionB)
 assert.equal(late.chatAck.status,'alone');assert.equal(late.messages,undefined)
 const safe=await poll(idC,{voice:true})
 assert.equal(safe.peer.audio,'');assert.equal(safe.messages,undefined)
 // The most recent 40 messages can be fetched in pages of 12.
 const sessionC=late.peer.session
 for(let i=0;i<45;i++){
  ms+=1000
  const page=await poll(idA,{chat:chat('Texto '+i,sessionC),since:10000})
  assert.equal(page.chatAck.status,'ok')
  if(i%7===0)await poll(idC)
 }
 const transcript=[]
 for(let i=0;i<4;i++){
  const page=await poll(idC,{since:transcript.at(-1)?.seq??0})
  assert.equal(page.messages.length,i===3?4:12)
  transcript.push(...page.messages)
 }
 assert.equal(new Set(transcript.map(m=>m.seq)).size,40)
 assert.equal(transcript[0].text,'Texto 5')
 assert.equal(transcript.at(-1).text,'Texto 44')
 // Retain both participants for over five minutes without any new messages.
 for(let i=0;i<30;i++){
  ms+=10000
  await poll(idA,{since:transcript.at(-1).seq})
  await poll(idC,{since:transcript.at(-1).seq})
 }
 const expired=await poll(idA)
 assert.equal(expired.peer.session,sessionC);assert.equal(expired.messages,undefined)
 ms=7_200_001
 await submit({id:idA,join:true},410)
 assert.equal((await request('/')).status,410)
}finally{await room.close()}
for(const bad of ['http://twins.example.test','https://twins.example.test/demo','https://guest@twins.example.test']){
 await assert.rejects(startVisit({port:0,origin:bad}),/origen HTTPS/)
}
assert.equal(quickOrigin('|  https://blue-chair-door-wing.trycloudflare.com   |'),'https://blue-chair-door-wing.trycloudflare.com')
assert.equal(quickOrigin('https://api.trycloudflare.com'),undefined)
assert.equal(quickOrigin('https://fake-test.trycloudflare.com.example.test'),undefined)
console.log('Visits · two avatars, names, greetings, opt-in PCM, chat limits and privacy, clock, reconnection, expiry, capacity and bridge isolation OK')
