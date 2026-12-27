// This module doubles as the static AudioWorklet. The visit server only needs
// scripts from its own origin. Importing it in a window never starts audio.
const hz=16000,block=320,maxSend=4000,maxReceive=8000
const workletName='axis-visit-voice'

// Fractional integration preserves timing across input blocks even at 44.1 kHz.
// The capture graph applies an anti-aliasing low-pass before this decimator.
export function voiceResampler(rate,emit){
 if(!Number.isFinite(rate)||rate<8000)throw Error('Frecuencia de audio no compatible.')
 let remaining=rate,sum=0,bytes=new Uint8Array(block*2),i=0
 return samples=>{
  for(let n=0;n<samples.length;n++){
   let size=hz
   while(size>0){
    const w=Math.min(size,remaining)
    sum+=w*samples[n];remaining-=w;size-=w
    if(remaining>0)continue
    const a=Math.round(Math.max(-32768,Math.min(32767,32768*sum/rate)))
    bytes[i++]=a&255;bytes[i++]=(a>>8)&255
    if(i===bytes.length){emit(bytes);bytes=new Uint8Array(block*2);i=0}
    remaining=rate;sum=0
   }
  }
 }
}
if(typeof AudioWorkletProcessor!=='undefined'&&typeof registerProcessor==='function'){
 registerProcessor(workletName,class extends AudioWorkletProcessor{
  constructor(){
   super()
   this.active=true
   this.port.onmessage=event=>{if(event.data==='stop'){this.active=false;this.ingest=null;this.port.close()}}
   this.ingest=voiceResampler(sampleRate,bytes=>this.port.postMessage(bytes,[bytes.buffer]))
  }
  process(inputs,outputs){
   if(!this.active)return false
   if(inputs[0]?.[0])this.ingest(inputs[0][0])
   // A silent destination keeps the processor scheduled on engines that skip
   // input-only nodes. Stopping the mic sends an explicit shutdown message.
   outputs[0]?.[0]?.fill(0)
   return true
  }
 })
}
export function decodeVoice(data){
 if(typeof data!=='string'||!data.length||data.length>Math.ceil(2*maxReceive/3)*4||data.length%4)return null
 let pcm
 try{pcm=atob(data)}catch{return null}
 if(!pcm.length||pcm.length%2||pcm.length>2*maxReceive)return null
 const out=new Float32Array(pcm.length/2)
 for(let i=0;i<out.length;i++){
  const word=pcm.charCodeAt(2*i)|(pcm.charCodeAt(2*i+1)<<8)
  out[i]=(word<<16>>16)/32768
 }
 return out
}
// Convert the plant (+Z up, +Y forward) to ear-relative Web Audio coordinates.
// A floor on distance gain keeps speech intelligible across the entire hall.
export function voicePose(me,peer){
 const rad=Math.PI/180,u=me.yaw*rad,v=(me.pitch||0)*rad
 const dx=peer.x-me.x,dy=peer.y-me.y,dz=(peer.z??1.64)-(me.z??1.64)
 const forward=dx*Math.sin(u)+dy*Math.cos(u)
 const distance=Math.hypot(dx,dy,dz)
 return {x:dx*Math.cos(u)-dy*Math.sin(u),y:dz*Math.cos(v)-forward*Math.sin(v),
  z:-forward*Math.cos(v)-dz*Math.sin(v),gain:Math.max(.42,1/(1+.17*Math.max(0,distance-1.6)))}
}

export function createVoice({onState=()=>{},env=globalThis}={}){
 const Context=env.AudioContext||env.webkitAudioContext,media=env.navigator?.mediaDevices
 const state={available:!!Context,capturable:!!(Context&&media?.getUserMedia),
  mic:false,pending:false,listen:false,error:'',speaking:false}
 let closed=false,context,panner,volume,source,processor,filter,stream,worklet
 let at=0,peerUntil=0,revision=0,listenRevision=0,quiet,lastPosition
 const playing=new Set(),pending=[]
 const now=()=>env.performance.now()
 function update(data){
  if(closed)return
  if(Object.keys(data).every(k=>state[k]===data[k]))return
  Object.assign(state,data);onState({...state})
 }
 function silence(){
  clearTimeout(quiet)
  for(const node of playing){node.onended=null;node.stop();node.disconnect()}
  playing.clear();at=0;update({speaking:false})
 }
 function clearInput(){
  for(const part of pending)part.fill(0)
  pending.length=0
 }
 function release(s){for(const track of s?.getTracks()||[]){track.onended=null;track.stop()}}
 function stopMic(error=''){
  revision++
  release(stream);stream=null
  if(processor?.port){
   processor.onprocessorerror=null
   processor.port.onmessage=null;processor.port.postMessage('stop');processor.port.close()
  }
  else if(processor)processor.onaudioprocess=null
  source?.disconnect();filter?.disconnect();processor?.disconnect()
  source=processor=filter=null
  clearInput()
  update({mic:false,pending:false,error})
 }
 function disable(error=''){
  listenRevision++;peerUntil=0
  stopMic(error);silence()
  panner?.disconnect();volume?.disconnect()
  if(context&&context.state!=='closed')context.close().catch(()=>{})
  context=panner=volume=worklet=lastPosition=null
  update({listen:false})
 }
 async function listen(enabled){
  if(closed)return
  if(!enabled)return disable()
  if(!Context)return update({error:'Este navegador no dispone de audio espacial.'})
  const turn=++listenRevision
  try{
   if(!context){
    context=new Context({latencyHint:'interactive'})
    panner=context.createPanner()
    panner.panningModel='HRTF';panner.rolloffFactor=0
    volume=context.createGain()
    panner.connect(volume);volume.connect(context.destination)
   }
   await context.resume()
   if(turn===listenRevision)update({listen:true,error:''})
  }catch{if(turn===listenRevision)disable('No se pudo activar el sonido. Pulsa Escuchar para reintentarlo.')}
 }
 // Only mic(true) from the microphone button can enter this branch. Listening,
 // receiving a voice packet and opening an invitation never ask for permission.
 async function mic(enabled){
  if(closed)return
  if(!enabled)return stopMic()
  if(state.pending||state.mic)return
  if(!state.capturable)return update({error:'El micrófono requiere HTTPS o localhost y un navegador compatible.'})
  const turn=++revision
  update({pending:true,error:''})
  const awake=listen(true)
  try{
   const input=await media.getUserMedia({video:false,audio:{
    echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1
   }})
   if(turn!==revision||closed){release(input);return}
   stream=input
   const track=input.getAudioTracks()[0]
   if(!track||track.readyState==='ended')throw Error('No hay entrada de audio.')
   track.onended=()=>{if(turn===revision)stopMic('El micrófono se ha desconectado.')}
   await awake
   if(turn!==revision||closed)return
   const ctx=context
   const accept=bytes=>{
    if(turn!==revision||!state.mic||now()>=peerUntil){bytes.fill(0);return}
    // At most a quarter second awaiting the next pose packet.
    while(pending.length>=Math.floor(maxSend/block))pending.shift().fill(0)
    pending.push(bytes)
   }
   if(ctx.audioWorklet&&env.AudioWorkletNode){
    worklet??=ctx.audioWorklet.addModule('./voice.js').then(()=>true,()=>false)
    const loaded=await worklet
    if(turn!==revision||closed)return
    if(loaded){
     processor=new env.AudioWorkletNode(ctx,workletName,{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,channelCountMode:'explicit'})
     processor.port.onmessage=event=>accept(event.data)
     processor.onprocessorerror=()=>{if(turn===revision)stopMic('Error en el procesador de voz.')}
    }
   }
   if(!processor){
    // Legacy fallback. Its only output stays silent. The microphone is never
    // routed to the user's speakers, including when a peer first joins.
    processor=ctx.createScriptProcessor(1024,1,1)
    const ingest=voiceResampler(ctx.sampleRate,accept)
    processor.onaudioprocess=e=>{ingest(e.inputBuffer.getChannelData(0));e.outputBuffer.getChannelData(0).fill(0)}
   }
   source=ctx.createMediaStreamSource(stream)
   filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=6800
   source.connect(filter);filter.connect(processor);processor.connect(ctx.destination)
   update({mic:true,pending:false,error:''})
  }catch(e){
   if(turn===revision)stopMic(e?.name==='NotAllowedError'?'No hay permiso para usar el micrófono. Puedes seguir escuchando.':'No se pudo iniciar el micrófono. Comprueba el dispositivo.')
  }
 }
 function send(){
  const msg={voice:!closed&&state.listen}
  if(msg.voice&&state.mic&&now()<peerUntil&&pending.length){
   msg.audio=btoa(pending.map(chunk=>String.fromCharCode(...chunk)).join(''))
  }
  clearInput()
  return msg
 }
 function receive(result){
  if(closed||!state.listen)return
  const other=result?.peer
  if(!other?.voice||!(other.age<.5)){
   peerUntil=0;clearInput();silence()
   if(!other&&(state.mic||state.pending))stopMic()
   return
  }
  peerUntil=now()+500
  const audio=decodeVoice(other.audio)
  if(!audio||context.state!=='running')return
  const t=context.currentTime,duration=audio.length/hz
  // Keep contiguous blocks sample-aligned. Discard a stale queue after a
  // long stall rather than letting a conversation drift seconds behind.
  if(at-t+duration>.58)silence()
  if(at<t+.006)at=t+.085
  const buffer=context.createBuffer(1,audio.length,hz)
  buffer.getChannelData(0).set(audio)
  const node=context.createBufferSource()
  node.buffer=buffer;node.connect(panner);playing.add(node)
  node.onended=()=>{playing.delete(node);node.disconnect()}
  node.start(at);at+=duration
  let power=0
  for(const n of audio)power+=n*n
  if(power>audio.length*.00013){
   clearTimeout(quiet);update({speaking:true})
   quiet=setTimeout(()=>update({speaking:false}),(at-t)*1000+120)
  }
 }
 function position(me,peer){
  if(!state.listen||!peer||!me||!context)return
  const pos=voicePose(me,peer),t=context.currentTime
  const adjust=(param,key)=>{
   if(!Number.isFinite(pos[key])||pos[key]===lastPosition?.[key])return
   if(!lastPosition)param.value=pos[key]
   else param.setTargetAtTime(pos[key],t,.03)
  }
  if(panner.positionX){
   adjust(panner.positionX,'x');adjust(panner.positionY,'y');adjust(panner.positionZ,'z')
  }else if(Number.isFinite(pos.x+pos.y+pos.z))panner.setPosition(pos.x,pos.y,pos.z)
  adjust(volume.gain,'gain')
  lastPosition=pos
 }
 function close(){
  if(closed)return
  disable();closed=true
  env.removeEventListener?.('pagehide',close)
 }
 env.addEventListener?.('pagehide',close)
 return {get state(){return {...state}},mic,listen,position,send,receive,close}
}
