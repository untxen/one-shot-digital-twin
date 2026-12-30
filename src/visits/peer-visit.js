// An invitation lives in the URL fragment. Only a separate, random address is
// used for rendezvous. The host's editing tab never joins the data channel.
import {roomState,validResult} from './peer-state.js'

const publicBase='https://untxen.github.io/one-shot-digital-twin/'
const permit='axis.room.grant',saved='axis.visit.token'
const format=/^[a-f0-9]{32}\.[a-f0-9]{64}$/
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('')
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)))
const local=u=>u.hostname==='127.0.0.1'||u.hostname==='localhost'
const test=u=>local(u)&&u.searchParams.get('testpeer')==='1'
const root=u=>u.origin+u.pathname
const role=(host,loop,ticket)=>'p2p:'+(host?'host':'guest')+':'+(loop?'local':'web')+':'+ticket
// Keep an explicit language choice when opening a local tab. Invitations
// remain language-neutral so each browser can use its own preference.
function language(u){
 const lang=u.searchParams.get('lang')
 return lang==='en'||lang==='es'?'&lang='+lang:''
}
const address=(base,loop,ticket,lang='')=>base+'?walk=1'+(loop?'&testpeer=1':'')+lang+'#room='+ticket

// A link alone cannot authorize running a host. Only this user gesture sets a
// single-use grant in the new same-origin tab. The editor keeps its own state.
export function openHostRoom(win=window){
 if(win.navigator.userActivation?.isActive===false||win.top!==win.self)throw Error('Abre Easy Twin directamente y pulsa Compartir visita.')
 if(!win.isSecureContext||!win.RTCPeerConnection)throw Error('Este navegador no permite WebRTC. Abre el enlace HTTPS en Chrome, Edge o Firefox.')
 const source=new URL(win.location.href)
 const target=root(source)+'?walk=1&room=host'+(test(source)?'&testpeer=1':'')+language(source)
 const popup=win.open('about:blank','_blank')
 if(!popup)throw Error('Permite que Easy Twin abra una pestaña para la visita y vuelve a pulsar Compartir.')
 try{
  popup.opener=null
  popup.sessionStorage.setItem(permit,String(Date.now()))
  popup.location.replace(target)
 }catch{
  popup.close()
  throw Error('Permite el almacenamiento de sesión y las pestañas de Easy Twin para iniciar la visita.')
 }
}

// Pasting a link must never take the user to an arbitrary host. Reconstruct
// it on the current deployment, keeping the secret out of the request.
export function guestRoomURL(text,here=location.href){
 let u
 try{u=new URL(String(text).trim())}catch{}
 const own=new URL(here)
 const loop=u&&test(u)&&local(own)&&u.origin===own.origin
 const ticket=u?.hash.slice(6)
 if(!u||(!loop&&u.protocol!=='https:')||u.username||u.password||!u.hash.startsWith('#room=')||!format.test(ticket)||u.searchParams.get('walk')!=='1')
  throw Error('Pega la invitación completa de una sala creada desde Compartir visita.')
 return address(root(own),loop,ticket,language(own))
}

// null = normal editor, '' = a malformed/expired invitation (never open the
// editor in that case). Only the guest can resume a visit on page reload.
export function readPeerVisit(win=window){
 const u=new URL(win.location.href)
 const fragment=new URLSearchParams(u.hash.slice(1))
 const mode=u.searchParams.get('room'),loop=test(u)
 if(!mode&&!fragment.has('room'))return null
 const host=mode==='host'&&!fragment.has('room')
 const clean=u.pathname+'?walk=1&room='+(host?'host':'guest')+(loop?'&testpeer=1':'')+language(u)
 if(u.hash||u.pathname+u.search!==clean)win.history.replaceState(null,'',clean)
 if(u.searchParams.get('walk')!=='1')return ''
 if(host){
  let age
  try{
   age=Date.now()-Number(win.sessionStorage.getItem(permit))
   win.sessionStorage.removeItem(permit)
   win.sessionStorage.removeItem(saved)
  }catch{return ''}
  return age>=0&&age<90_000?role(true,loop,random(16)+'.'+random(32)):''
 }
 if(fragment.has('room')){
  try{win.sessionStorage.removeItem(saved)}catch{}
  const ticket=fragment.get('room')
  return format.test(ticket)?role(false,loop,ticket):''
 }
 if(mode==='guest'){
  try{
   const token=win.sessionStorage.getItem(saved)||''
   const prefix=role(false,loop,'')
   if(token.startsWith(prefix)&&format.test(token.slice(prefix.length)))return token
  }catch{}
 }
 return ''
}

const channelLabel='easy-twin-visit-v1'
const challengeOk=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s)
const bytes=s=>Uint8Array.from(s.match(/../g),pair=>parseInt(pair,16))
const utf8=new TextEncoder()
const keyOf=secret=>crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])
async function proof(key,text){
 return hex(new Uint8Array(await crypto.subtle.sign('HMAC',await key,utf8.encode(text))))
}
async function verified(key,text,signature){
 return typeof signature==='string'&&/^[a-f0-9]{64}$/.test(signature)&&
  crypto.subtle.verify('HMAC',await key,bytes(signature),utf8.encode(text))
}
function send(c,data){
 if(!c.open||c.dataChannel?.bufferedAmount>128*1024)throw Error('Canal no disponible.')
 c.send(JSON.stringify(data))
}
function parse(raw,limit){
 if(typeof raw!=='string'||raw.length>limit)return null
 const parsed=JSON.parse(raw)
 return parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:null
}
const respond=({status,data})=>({status,ok:status===200,json:async()=>data})
async function makePeer(id,{loop,room}){
 if(loop){
  const {LocalPeer}=await import('./peer-loopback.js')
  return new LocalPeer(id,room)
 }
 const library=await import('peerjs')
 const Peer=library.Peer||library.default.Peer
 return new Peer(id,{secure:true,debug:0})
}

// One ordered RTCDataChannel carries poses, text and optional short audio
// packets. Both ends prove possession of the invitation using fresh nonces
// before exchanging state. Neither the secret nor a scene is sent to PeerJS.
export function peerVisit(token,{createPeer=makePeer,now=()=>performance.now(),here=location.href}={}){
 const [,kind,network,ticket]=token.split(':')
 if(!['host','guest'].includes(kind)||!['local','web'].includes(network)||!format.test(ticket))throw Error('Invitación no válida.')
 const host=kind==='host',loop=network==='local',source=new URL(here)
 if(loop&&!test(source))throw Error('La prueba de red requiere localhost.')
 const [id,secret]=ticket.split('.'),room='et-'+id,key=keyOf(secret)
 const base=loop||source.hostname.endsWith('.github.io')?root(source):publicBase
 const invite=address(base,loop,ticket),state=host?roomState({now}):null
 const pending=new Set()
 let peer,connecting,link,ready=false,closed=false,seq=0,request,lastSeen=0,terminal=0,retryAt=0
 function settle(result){
  if(!request)return
  const task=request;request=null
  task.signal?.removeEventListener('abort',task.cancel)
  if(result)task.resolve(respond(result))
  else task.reject(Error('Canal interrumpido.'))
 }
 function unlink(c){
  if(!c)return
  if(link===c){
   if(host)state.exchange(2,{leave:true})
   link=null;ready=false
   if(!host)settle(terminal?{status:terminal}:null)
  }
  pending.delete(c)
  clearTimeout(c.roomTimeout)
  if(!c.roomClosed){c.roomClosed=true;c.close()}
 }
 function refuse(c,status){
  if(c.open)try{send(c,{type:'error',status})}catch{}
  setTimeout(()=>unlink(c),120)
 }
 function onHostChannel(c){
  if(closed||!host||c.label!==channelLabel||c.serialization!=='raw'||pending.size>=4){c.close();return}
  pending.add(c)
  c.roomTimeout=setTimeout(()=>unlink(c),18000)
  const nonce=random(16)
  let phase=0,sequence=0
  c.on('open',()=>{try{send(c,{type:'challenge',nonce})}catch{unlink(c)}})
  c.on('error',()=>unlink(c))
  c.on('close',()=>unlink(c))
  c.on('data',async raw=>{
   if(closed||c.roomClosed)return
   try{
    const msg=parse(raw,phase===2?14000:290)
    if(!msg)throw Error()
    if(phase===0){
     if(msg.type!=='join'||!challengeOk(msg.nonce))throw Error()
     phase=1
     const pair=nonce+'.'+msg.nonce
     if(!await verified(key,'guest.'+pair,msg.proof)){refuse(c,403);return}
     if(closed||c.roomClosed)return
     if(link){refuse(c,409);return}
     link=c;lastSeen=now()
     const value=await proof(key,'host.'+pair)
     if(closed||link!==c)return
     clearTimeout(c.roomTimeout)
     phase=2
     send(c,{type:'ready',proof:value})
     return
    }
    if(phase!==2||c!==link||msg.type!=='pose'||!Number.isSafeInteger(msg.n)||msg.n<=sequence)throw Error()
    sequence=msg.n;lastSeen=now()
    const result=state.exchange(2,msg.pose)
    if(result.status===400||result.status===410){refuse(c,result.status);return}
    if(result.data?.left){unlink(c);return}
    send(c,{type:'state',n:sequence,...result})
   }catch{unlink(c)}
  })
 }
 function flush(){
  if(!ready||!request||closed)return
  try{send(link,{type:'pose',n:request.n,pose:request.pose})}
  catch{unlink(link)}
 }
 function callHost(){
  if(host||link||!peer?.open||closed||terminal)return
  const c=link=peer.connect(room,{label:channelLabel,serialization:'raw',reliable:true})
  const nonce=random(16)
  let pair,phase=0
  c.on('error',()=>unlink(c))
  c.on('close',()=>unlink(c))
  c.on('data',async raw=>{
   if(closed||c!==link)return
   try{
    const msg=parse(raw,phase===3?44000:290)
    if(!msg)throw Error()
    if(msg.type==='error'&&[400,403,409,410].includes(msg.status)){
     terminal=msg.status;unlink(c);return
    }
    if(phase===0&&msg.type==='challenge'&&challengeOk(msg.nonce)){
     phase=1;pair=msg.nonce+'.'+nonce
     const value=await proof(key,'guest.'+pair)
     if(link!==c||closed)return
     phase=2;send(c,{type:'join',nonce,proof:value});return
    }
    if(phase===2&&msg.type==='ready'){
     if(!await verified(key,'host.'+pair,msg.proof)){terminal=403;unlink(c);return}
     if(link!==c||closed)return
     phase=3;ready=true;flush();return
    }
    if(phase!==3||!request||msg.type!=='state'||msg.n!==request.n)throw Error()
    if(msg.status===429){settle(msg);return}
    if(msg.status!==200||!validResult(msg.data)||msg.data.slot!==2)throw Error()
    settle(msg)
   }catch{unlink(c)}
  })
 }
 function onOpen(){
  if(closed||!request)return
  if(host)settle(state.exchange(1,request.pose))
  else callHost()
 }
 async function start(){
  if(closed||connecting)return
  if(peer?.open){onOpen();return}
  if(peer&&!peer.destroyed){
   if(peer.disconnected&&now()>=retryAt){retryAt=now()+1600;peer.reconnect()}
   return
  }
  const created=await createPeer(host?room:'et-'+random(16),{loop,room})
  if(closed){created.destroy();return}
  peer=created
  peer.on('connection',onHostChannel)
  peer.on('call',call=>call.close())
  peer.on('open',onOpen)
  peer.on('error',err=>{
   if(closed||created!==peer)return
   if(err.type==='peer-unavailable'||err.type==='webrtc'){
    if(!host&&!ready)unlink(link)
    return
   }
   if(!link||!host&&!ready)settle(null)
  })
  peer.on('disconnected',()=>{retryAt=now()+600})
  if(peer.open)onOpen()
 }
 function connect(){
  if(!connecting&&!closed)connecting=start().catch(()=>settle(null)).finally(()=>{connecting=null})
 }
 function exchange(pose,{signal}={}){
  if(closed||terminal)return Promise.resolve(respond({status:terminal||410}))
  if(request||signal?.aborted)return Promise.reject(Error('Consulta cancelada.'))
  if(host&&link&&now()-lastSeen>18000)unlink(link)
  if(host&&(peer?.open||link)){
   if(peer?.disconnected)connect()
   return Promise.resolve(respond(state.exchange(1,pose)))
  }
  return new Promise((resolve,reject)=>{
   function cancel(){
    if(request?.cancel!==cancel)return
    settle(null)
    if(!host)unlink(link)
   }
   request={n:++seq,pose,signal,resolve,reject,cancel}
   signal?.addEventListener('abort',cancel,{once:true})
   if(!host&&ready)flush()
   else connect()
  })
 }
 function close(){
  if(closed)return
  closed=true
  if(link?.open){
   try{send(link,host?{type:'error',status:410}:{type:'pose',n:++seq,pose:{leave:true}})}catch{}
  }
  settle({status:410})
  for(const c of pending)unlink(c)
  unlink(link)
  peer?.destroy()
  state?.close()
 }
 return {host,invite,loop,exchange,close}
}
