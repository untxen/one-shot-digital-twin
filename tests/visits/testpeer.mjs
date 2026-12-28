// No public rendezvous, real microphone, external commands or credentials.
// Exercise the same host clock, protocol, authentication and reconnection
// code as the browser with a deterministic ordered pair of in-memory links.
import {strict as assert} from 'node:assert'
import {EventEmitter} from 'node:events'
import {openHostRoom,readPeerVisit,guestRoomURL,peerVisit} from '../../src/visits/peer-visit.js'
import {roomState,validResult} from '../../src/visits/peer-state.js'

const local='http://127.0.0.1:4176/',live='https://untxen.github.io/one-shot-digital-twin/'
function mockWindow(url){
 const store=new Map()
 const w={navigator:{userActivation:{isActive:true}},isSecureContext:true,RTCPeerConnection:true,
  location:{href:url,replace(href){this.href=href}},
  history:{replaceState(a,b,path){w.location.href=new URL(path,w.location.href).href}},
  sessionStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}}
 w.self=w.top=w
 w.open=()=>w.tab=mockWindow('about:blank')
 return w
}
const main=mockWindow(local)
assert.equal(readPeerVisit(main),null)
main.navigator.userActivation.isActive=false
assert.throws(()=>openHostRoom(main))
main.navigator.userActivation.isActive=true
openHostRoom(main)
const h=readPeerVisit(main.tab)
assert.ok(h.startsWith('p2p:host:web:'))
assert.equal(readPeerVisit(main.tab),'')
assert.equal(readPeerVisit(mockWindow(local+'?walk=1&room=host')),'')
assert.equal(readPeerVisit(mockWindow(local+'?walk=1#room=bogus')),'')
assert.equal(readPeerVisit(mockWindow(local+'?walk=1#visit=a')) ,null)
assert.throws(()=>guestRoomURL('javascript:alert()',local))
assert.throws(()=>guestRoomURL('http://elsewhere.example/?walk=1#room='+h.split(':').at(-1),local))

class Link extends EventEmitter{
 constructor(options){
  super();Object.assign(this,options);this.open=false
 }
 send(raw){
  assert.ok(this.open)
  assert.ok(!raw.includes(h.split('.').at(-1)))
  queueMicrotask(()=>{if(this.to.open)this.to.emit('data',raw)})
 }
 close(){
  if(!this.open)return
  this.open=false;this.emit('close')
  this.to.close()
 }
}
const services=new Map()
class Broker extends EventEmitter{
 constructor(id){
  super()
  this.id=id;this.open=true
  services.set(id,this)
 }
 connect(target,options){
  const dest=services.get(target),a=new Link(options),b=new Link(options)
  assert.deepEqual(options,{label:'easy-twin-visit-v1',serialization:'raw',reliable:true})
  a.to=b;b.to=a
  this.last=a
  queueMicrotask(()=>{
   if(!dest)return this.emit('error',{type:'peer-unavailable'})
   dest.emit('connection',b)
   a.open=b.open=true
   a.emit('open');b.emit('open')
  })
  return a
 }
 destroy(){this.last?.close();this.open=false;this.destroyed=true;services.delete(this.id)}
}
let time=0
const now=()=>time
const createPeer=async(id,{loop,room})=>{
 assert.match(id,/^et-[a-f0-9]{32}$/)
 assert.match(room,/^et-[a-f0-9]{32}$/)
 assert.ok(!id.includes(h.split('.').at(-1)))
 return new Broker(id)
}
const opts={now,createPeer,here:local}
async function request(peer,pose,status=200){
 const result=await peer.exchange(pose,{signal:AbortSignal.timeout(2000)})
 assert.equal(result.status,status)
 assert.equal(result.ok,status===200)
 const data=await result.json()
 if(result.ok)assert.equal(validResult(data),true)
 return data
}
const host=peerVisit(h,opts),join={join:true}
const first=await request(host,join)
assert.equal(first.slot,1)
assert.ok(host.invite.startsWith(live+'?walk=1#room='))
assert.equal(guestRoomURL(host.invite,local),host.invite.replace(live,local))
const guestWin=mockWindow(host.invite),g=readPeerVisit(guestWin)
assert.ok(!guestWin.location.href.includes('#'))
assert.equal(g,'p2p:guest:web:'+h.split(':').at(-1))
guestWin.sessionStorage.setItem('axis.visit.token',g)
assert.equal(readPeerVisit(guestWin),g)
const wrong=peerVisit(g.slice(0,-1)+(g.endsWith('a')?'b':'a'),opts)
await request(wrong,join,403);wrong.close()
assert.equal((await request(host,join)).peer,null)
const guest=peerVisit(g,opts)
const second=await request(guest,join)
assert.equal(second.slot,2)
assert.equal(second.peer.slot,1)
const third=peerVisit(g,opts)
await request(third,join,409);third.close()
time=500
const pose={x:1,y:-3,yaw:110,pitch:-6,wave:1,avatar:'female',height:171,name:'Ana',voice:true}
const me=await request(host,pose)
assert.equal(me.peer.slot,2)
assert.equal(me.frame,5.4)
assert.equal(me.peer.age,.5)
const text={text:'¿Ves cómo se llena el agua?',id:crypto.randomUUID(),session:second.peer.session}
time=600
const sound=btoa('\x04\x03'.repeat(1600))
const response=await request(guest,{...pose,x:4,avatar:'male',name:'Pablo',height:184,session:text.session,audio:sound,chat:text})
assert.equal(response.peer.name,'Ana')
assert.equal(response.peer.height,171)
assert.equal(response.peer.avatar,'female')
assert.equal(response.chatAck.status,'ok')
assert.equal(response.messages[0].text,text.text)
const heard=await request(host,{...pose,session:me.peer.session,audio:sound})
assert.equal(heard.peer.audio,sound)
assert.equal(heard.peer.name,'Pablo')
assert.equal(heard.peer.wave,1)
assert.equal(heard.peer.x,4)
assert.equal(heard.messages[0].text,text.text)
assert.equal((await request(guest,{...pose,since:heard.messages.at(-1).seq})).peer.audio,sound)
assert.equal((await request(host,pose)).peer.audio,'')
const invitation=host.invite
assert.equal(validResult({...heard,invite:invitation}),false)
assert.equal(validResult({...heard,peer:{...heard.peer,avatar:'download'}}),false)
assert.equal(validResult({...heard,peer:{...heard.peer,height:420}}),false)
assert.equal(validResult({...heard,messages:[{...heard.messages[0],text:'\u202e'}]}),false)
assert.equal(validResult({...heard,peer:{...heard.peer,audio:'not audio'}}),false)
const app=roomState({now})
assert.equal(app.exchange(2,{join:true,command:'scene.new'}).status,400)
assert.equal(app.exchange(2,{...pose,name:'invalid\nname'}).status,400)
assert.equal(app.exchange(2,{...pose,x:Infinity}).status,400)
assert.equal(app.exchange(2,{...pose,avatar:'robot'}).status,400)
assert.equal(app.exchange(2,{...pose,audio:'x'}).status,400)
assert.equal(app.exchange(2,{...pose,audio:'A'.repeat(16000)}).status,400)
assert.equal(app.exchange(2,{...pose,height:99}).status,400)
app.close()

// Guest can reconnect without replaying another visitor's chat or speech.
const via=[...services.values()].find(c=>c.last?.open)
via.last.close()
assert.equal((await request(host,pose)).peer,null)
time=1100
const again=await request(guest,join)
assert.notEqual(again.peer.session,text.session)
assert.ok(!again.messages)
assert.equal(again.peer.audio,'')
assert.equal((await request(guest,{...pose,chat:text})).chatAck.status,'alone')
const overflow=await request(guest,{...pose,command:'axis_run'},400)
assert.equal(overflow,undefined)
guest.close()
assert.equal((await request(host,pose)).peer,null)
time=50_000
assert.equal((await request(host,pose)).frame,540)
time=111_250
const wrapped=await request(host,pose)
assert.ok(Math.abs(wrapped.frame-1.5)<1e-8)
assert.equal(wrapped.remaining,7089)
time=7200000
await request(host,pose,410)
host.close()
assert.equal(services.size,0)

const sandbox=mockWindow(local+'?share=1&testpeer=1')
openHostRoom(sandbox)
const t=readPeerVisit(sandbox.tab)
const localHost=peerVisit(t,{...opts,here:sandbox.tab.location.href})
assert.ok(localHost.invite.startsWith(local+'?walk=1&testpeer=1#room='))
assert.equal(guestRoomURL(localHost.invite,local),localHost.invite)
assert.throws(()=>guestRoomURL(localHost.invite,live))
assert.ok(readPeerVisit(mockWindow(localHost.invite)).startsWith('p2p:guest:local:'))
localHost.close()
console.log('Visita P2P · dos plazas, autorización, chat, voz, avatares, reloj, reconexión, enlace privado, validación y caducidad verificadas con transporte simulado')
