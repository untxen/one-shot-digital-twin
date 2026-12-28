// Local integration tests can exercise two real WebRTC channels without
// touching a public signalling server. Only loopback URLs may request this.
// The BroadcastChannel carries SDP, never poses, chat, voice or the secret.
class Events{
 listeners=new Map()
 on(type,fn){this.listeners.set(type,fn);return this}
 emit(type,arg){this.listeners.get(type)?.(arg)}
}
class LocalChannel extends Events{
 open=false
 closed=false
 serialization='raw'
 conn=new RTCPeerConnection({iceServers:[]})
 constructor(owner,peer,connectionId,label){
  super()
  this.owner=owner;this.peer=peer;this.connectionId=connectionId;this.label=label
  this.conn.onconnectionstatechange=()=>{
   if(['failed','closed'].includes(this.conn.connectionState))this.close()
  }
  this.conn.ondatachannel=e=>this.attach(e.channel)
  owner.channels.set(connectionId,this)
 }
 attach(dc){
  this.dataChannel=dc
  dc.onmessage=e=>this.emit('data',e.data)
  dc.onopen=()=>{
   if(this.closed||this.open)return
   this.open=true;this.emit('open')
  }
  if(dc.readyState==='open')queueMicrotask(dc.onopen)
  dc.onclose=()=>this.close()
  dc.onerror=()=>this.close()
 }
 send(raw){this.dataChannel.send(raw)}
 async describe(remote){
  try{
   if(remote)await this.conn.setRemoteDescription(remote)
   if(this.closed||remote?.type==='answer')return
   if(!remote)this.attach(this.conn.createDataChannel(this.label,{ordered:true}))
   await this.conn.setLocalDescription(await (remote?this.conn.createAnswer():this.conn.createOffer()))
   if(this.conn.iceGatheringState!=='complete'){
    await new Promise(resolve=>{
     const timer=setTimeout(resolve,3000)
     this.conn.onicegatheringstatechange=()=>{
      if(this.conn.iceGatheringState==='complete'){clearTimeout(timer);resolve()}
     }
    })
   }
   if(this.closed)return
   this.owner.wire.postMessage({id:this.connectionId,to:this.peer,from:this.owner.id,label:this.label,
     desc:this.conn.localDescription.toJSON()})
  }catch{this.close()}
 }
 close(){
  if(this.closed)return
  this.closed=true;this.open=false
  this.owner.channels.delete(this.connectionId)
  this.dataChannel?.close();this.conn.close();this.emit('close')
 }
}
export class LocalPeer extends Events{
 channels=new Map()
 open=true
 constructor(id,room){
  super()
  if(!['127.0.0.1','localhost'].includes(location.hostname))throw Error('Solo para una prueba en este equipo.')
  this.id=id
  this.wire=new BroadcastChannel('axis.rtc.'+room)
  this.wire.onmessage=({data})=>{
   if(!this.open||data?.to!==id||typeof data.desc?.sdp!=='string'||data.desc.sdp.length>10000)return
   if(data.desc.type==='answer'){
    const c=this.channels.get(data.id)
    if(c?.peer===data.from)c.describe(data.desc)
   }else if(data.desc.type==='offer'&&id===room&&!this.channels.has(data.id)&&this.channels.size<4){
    const c=new LocalChannel(this,data.from,data.id,data.label)
    this.emit('connection',c)
    if(!c.closed)c.describe(data.desc)
   }
  }
 }
 connect(peer,{label}){
  const c=new LocalChannel(this,peer,crypto.randomUUID(),label)
  c.describe(null)
  return c
 }
 destroy(){
  this.destroyed=true;this.open=false
  for(const c of this.channels.values())c.close()
  this.wire.close()
 }
}
