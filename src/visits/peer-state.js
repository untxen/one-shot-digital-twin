import {chatText} from './visit-chat.js'

// Shared by the HTTP and browser hosts and by the client interpolator.
// Only the factory timeline runs at 0.45×. The visit itself uses real time.
export const factoryPeriod=1200,factoryRate=24*.45/1000
export const factoryFrame=elapsedMs=>elapsedMs*factoryRate%factoryPeriod

// Two seats, assigned by the authenticated transport. A wire message never
// selects a seat or a peer's session, and no editor objects enter this module.
const ttl=2*60*60*1000,maxPcm=8000,voiceExpiry=500
const chatLifetime=5*60_000,chatLimit=40,chatPage=12
const starts=[{x:1.55,y:-8.92,yaw:70,pitch:-9},{x:4.25,y:-8.92,yaw:-70,pitch:-9}]
const seat=n=>n===1||n===2
const positive=n=>Number.isSafeInteger(n)&&n>0
const id=s=>typeof s==='string'&&/^[\w-]{20,72}$/.test(s)
const plain=v=>v!==null&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype
const only=(v,allowed)=>plain(v)&&Object.keys(v).every(k=>allowed.includes(k))
function cleanName(value){
 if(typeof value!=='string'||value.length>96||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(value))return null
 const text=value.normalize('NFC').trim().replace(/ +/g,' ')
 if([...text].length>28)return null
 return /^\p{Cf}*$/u.test(text)?'':text
}
function appearance(v){
 if(v.avatar==='robot')return !('height' in v)
 return (v.avatar==='male'||v.avatar==='female')&&Number.isInteger(v.height)&&v.height>=140&&v.height<=215
}
function spatial({x,y,yaw,pitch,wave}){
 return [x,y,yaw,pitch].every(Number.isFinite)&&x>=-14.765&&x<=19.765&&Math.abs(y)<=9.765&&
  Math.abs(yaw)<=360&&Math.abs(pitch)<=83&&Number.isInteger(wave)&&wave>=0&&wave<=0xffffffff
}
function pcmOK(voice,audio,max){
 if(typeof voice!=='boolean'||typeof audio!=='string')return false
 if(!audio)return true
 if(!voice||audio.length>4*Math.ceil(max/3)||audio.length%4||!/^[a-zA-Z\d+/]+={0,2}$/.test(audio))return false
 const bytes=audio.length/4*3-(audio.endsWith('==')?2:audio.endsWith('=')?1:0)
 return bytes>0&&bytes<=max&&bytes%2===0
}
const profile=['name','avatar','height']
const pose=[...profile,'x','y','yaw','pitch','wave']
const incoming=[...pose,'voice','audio','session','since','chat']
const outgoing=[...pose,'slot','session','voice','audio','age']
function validRequest(v){
 if(!plain(v))return false
 if(v.leave===true)return only(v,['leave'])
 if('name' in v&&cleanName(v.name)===null)return false
 if(('avatar' in v||'height' in v)&&!appearance(v))return false
 if('since' in v&&(!Number.isSafeInteger(v.since)||v.since<0))return false
 if(v.join===true)return only(v,[...profile,'join','since'])
 if('session' in v&&!positive(v.session))return false
 if(!only(v,incoming)||!spatial({wave:0,...v}))return false
 return pcmOK('voice' in v?v.voice:false,'audio' in v?v.audio:'',maxPcm)
}
function validPose(p,keys){
 return only(p,keys)&&spatial(p)&&appearance(p)&&!!cleanName(p.name)
}
const legalAcks=['invalid','alone','limited','ok']
// Guests validate the full response, including the message page and voice
// bounds. Invitations are derived from local state, never accepted over RTC.
export function validResult(data){
 if(!only(data,['slot','frame','remaining','peer','self','messages','chatAck']))return false
 const {slot,frame,remaining,peer,messages,chatAck}=data
 if(!seat(slot)||!positive(remaining)||remaining>ttl/1000||
  !Number.isFinite(frame)||frame<0||frame>=factoryPeriod)return false
 if('self' in data&&!validPose(data.self,pose))return false
 if(peer!==null&&(!validPose(peer,outgoing)||peer.slot!==3-slot||!positive(peer.session)||
  !Number.isFinite(peer.age)||peer.age<0||peer.age>ttl/1000||!pcmOK(peer.voice,peer.audio,maxPcm*2)))return false
 if('chatAck' in data&&(!only(chatAck,['id','status'])||!legalAcks.includes(chatAck.status)||
   !(id(chatAck.id)||chatAck.status==='invalid'&&chatAck.id==='')))return false
 if('messages' in data){
  if(!peer||!Array.isArray(messages)||messages.length>chatPage)return false
  let seq=0
  for(const entry of messages){
   if(!only(entry,['id','slot','seq','name','text','age'])||!positive(entry.seq)||entry.seq<=seq||
    !seat(entry.slot)||!id(entry.id)||!cleanName(entry.name)||typeof entry.text!=='string'||
    entry.text.length>560||!chatText(entry.text)||!Number.isFinite(entry.age)||entry.age<0||entry.age>=chatLifetime/1000)return false
   seq=entry.seq
  }
 }
 return true
}
function bucket(time,perSecond,burst){
 let tokens=burst,last=time
 return t=>{
  tokens=Math.min(burst,tokens+(t-last)*perSecond/1000);last=t
  if(tokens<1)return false
  tokens--
  return true
 }
}
function dropAudio(p,until=Infinity){
 if(!p)return
 while(p.queue.length&&p.queue[0].until<=until){
  const {pcm,timer}=p.queue.shift()
  p.bytes-=pcm.length
  clearTimeout(timer)
  pcm.fill(0)
 }
}
function enqueue(p,b64,now){
 const pcm=Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
 while(p.queue.length&&(p.bytes+pcm.length>2*maxPcm||p.queue.length>=12))dropAudio(p,p.queue[0].until)
 const until=now+voiceExpiry
 const timer=setTimeout(()=>dropAudio(p,until),voiceExpiry)
 p.queue.push({pcm,until,timer})
 p.bytes+=pcm.length
}
function drain(p){
 if(!p.bytes)return ''
 const audio=btoa(p.queue.map(q=>String.fromCharCode(...q.pcm)).join(''))
 dropAudio(p)
 return audio
}
export function roomState({now=()=>performance.now()}={}){
 const expires=now()+ttl,occupants=new Map(),messages=[]
 let epoch,session=0,sequence=0,closed=false
 function clearShared(){
  messages.length=0
  for(const p of occupants.values()){
   dropAudio(p);p.voice=false;p.sent.clear();p.session=++session
  }
 }
 function close(){
  clearShared()
  occupants.clear()
  closed=true
 }
 function prune(time){
  while(messages.length&&time-messages[0].at>=chatLifetime)messages.shift()
  for(const p of occupants.values()){
   for(const [mid,at] of p.sent){
    if(time-at<chatLifetime)break
    p.sent.delete(mid)
   }
   if(time-p.at>=voiceExpiry)p.voice=false
   dropAudio(p,time)
  }
 }
 function sendChat(self,peer,chat,time){
  const mid=id(chat?.id)?chat.id:''
  const ack=status=>({id:mid,status})
  if(!mid||!only(chat,['id','text','session'])||!positive(chat.session))return ack('invalid')
  if(!peer||chat.session!==peer.session)return ack('alone')
  if(self.sent.has(mid))return ack('ok')
  if(typeof chat.text!=='string'||chat.text.length>560)return ack('invalid')
  const text=chatText(chat.text)
  if(!text)return ack('invalid')
  if(!self.allowChat(time))return ack('limited')
  self.sent.set(mid,time)
  messages.push({seq:++sequence,id:mid,slot:self.slot,name:self.name,text,at:time})
  if(messages.length>chatLimit)messages.shift()
  return ack('ok')
 }
 function exchange(slot,msg){
  const time=now()
  if(closed||time>=expires){close();return {status:410}}
  if(!seat(slot)||!validRequest(msg))return {status:400}
  if(msg.leave){
   if(slot===1)close()
   else if(occupants.has(slot)){clearShared();occupants.delete(slot)}
   return {status:200,data:{left:true}}
  }
  prune(time)
  let self=occupants.get(slot)
  const peer=occupants.get(3-slot)
  if(!self){
   self={slot,session:++session,sent:new Map(),allowChat:bucket(time,1,4),
    pose:{...starts[slot-1],wave:0},name:'Visitante '+slot,appearance:{avatar:'robot'},
    rate:bucket(time,18,12),voice:false,bytes:0,queue:[]}
   occupants.set(slot,self)
   epoch??=time
  }
  if(!self.rate(time))return {status:429}
  if('name' in msg)self.name=cleanName(msg.name)||'Visitante '+slot
  if('avatar' in msg)self.appearance=msg.avatar==='robot'?{avatar:'robot'}:{avatar:msg.avatar,height:msg.height}
  if(!msg.join){
   const {x,y,yaw,pitch,wave=self.pose.wave}=msg
   self.pose={x,y,yaw,pitch,wave}
  }
  self.at=time
  self.voice=msg.voice===true&&(msg.session===undefined||msg.session===peer?.session)
  const connected=self.voice&&peer?.voice
  if(!connected){dropAudio(self);dropAudio(peer)}
  else if(msg.audio)enqueue(self,msg.audio,time)
  const data={slot,frame:factoryFrame(time-epoch),
   remaining:Math.ceil((expires-time)/1000),
   peer:peer?{slot:peer.slot,session:peer.session,...peer.pose,...peer.appearance,name:peer.name,voice:peer.voice,
    audio:connected?drain(peer):'',age:(time-peer.at)/1000}:null}
  if('chat' in msg)data.chatAck=sendChat(self,peer,msg.chat,time)
  const since=msg.since??0
  if(peer&&messages.length&&messages.at(-1).seq>since){
   data.messages=[]
   for(const {at,...entry} of messages){
    if(entry.seq<=since)continue
    data.messages.push({...entry,age:(time-at)/1000})
    if(data.messages.length===chatPage)break
   }
  }
  if(msg.join)data.self={...self.pose,...self.appearance,name:self.name}
  return {status:200,data}
 }
 return {exchange,close}
}
