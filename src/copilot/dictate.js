import {voiceResampler} from '../visits/voice.js'
import {inEnglish} from '../visits/language.js'

// The voice control is local to the editor. It never uses the shared room or
// the browser provider's network speech API. Capture only follows a real click.
export function localDictation({env=globalThis,onDraft,onChange,onError,onBlock}){
 const Audio=env.AudioContext||env.webkitAudioContext,media=env.navigator?.mediaDevices
 const available=!!(Audio&&media?.getUserMedia&&env.fetch&&env.location?.hostname==='127.0.0.1'&&env.location.protocol==='http:')
 let current=null,lastEngine=''
 const release=stream=>{for(const t of stream?.getTracks()||[]){t.onended=null;t.stop()}}
 function detach(s){
  clearTimeout(s.timer)
  release(s.stream);s.stream=null
  if(s.node?.port){s.node.port.onmessage=null;s.node.port.postMessage('stop');s.node.port.close();s.node.onprocessorerror=null}
  else if(s.node)s.node.onaudioprocess=null
  for(const node of [s.source,s.filter,s.node])node?.disconnect()
  s.ctx?.close().catch(()=>{})
  s.ctx=s.source=s.filter=s.node=null
 }
 function cancel(message){
  if(!current)return
  const s=current;current=null
  s.abort.abort();detach(s);s.buffer.fill(0)
  onChange()
  if(message)onError(message)
 }
 async function finish(){
  const s=current
  if(!s)return
  if(s.state!=='recording')return cancel()
  detach(s)
  if(s.n<8000||s.heard<3)return cancel('No se detectó voz. Comprueba el micrófono seleccionado y habla más cerca.')
  s.state='transcribing';onChange()
  s.timer=setTimeout(()=>{if(s===current)cancel('El dictado local tardó demasiado. Prueba con una frase más corta.')},48000)
  try{
   const data=await transcribe(s.buffer.slice(0,s.n),s.abort.signal,env)
   if(s!==current)return
   if(data.error)return cancel(data.error)
   lastEngine=data.engine||'Dictado local'
   onDraft(data.text.trim().slice(0,1600))
   if(s===current)cancel()
  }catch{if(s===current)cancel('No se pudo acceder al editor local. Comprueba que Iniciar Axis.cmd sigue abierto.')}
 }
 async function start(){
  if(!available||current)return
  const s=current={state:'requesting',abort:new AbortController(),buffer:new Uint8Array(30*32000),n:0,heard:0,quiet:0,level:0}
  lastEngine='';onChange()
  try{
   s.ctx=new Audio({latencyHint:'interactive'})
   const resumed=s.ctx.resume().then(()=>true,()=>false)
   const stream=await media.getUserMedia({video:false,audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}})
   if(current!==s){release(stream);return}
   s.stream=stream
   const track=stream.getAudioTracks()[0]
   if(!track||track.readyState==='ended')throw Error('mic')
   track.onended=()=>{if(current===s)cancel('Se desconectó el micrófono.')}
   if(!await resumed)throw Error('audio')
   if(current!==s)return
   const ctx=s.ctx
   const ingest=bytes=>{
    if(current!==s||s.state!=='recording')return
    if(onBlock){onBlock(bytes);return}
    const n=Math.min(bytes.byteLength,s.buffer.length-s.n)
    s.buffer.set(bytes.subarray(0,n),s.n);s.n+=n
    const pcm=new Int16Array(bytes.buffer,bytes.byteOffset,n/2)
    let energy=0
    for(const a of pcm)energy+=a*a
    const rms=Math.sqrt(energy/pcm.length)/32768
    if(rms>.0055){s.heard++;s.quiet=0}else s.quiet++
    s.level=Math.min(1,Math.max(s.level*.78,rms*11))
    if(s.n===s.buffer.length||s.heard>=9&&s.quiet>=83){finish();return}
    if(s.n%3200===0)onChange()
   }
   if(ctx.audioWorklet&&env.AudioWorkletNode&&await ctx.audioWorklet.addModule('./voice.js').then(()=>true,()=>false)){
    if(current!==s)return
    s.node=new env.AudioWorkletNode(ctx,'axis-visit-voice',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1,channelCountMode:'explicit'})
    s.node.port.onmessage=e=>ingest(e.data)
    s.node.onprocessorerror=()=>{if(current===s)cancel('Falló la captura de voz. Vuelve a pulsar Hablar.')}
   }else{
    if(current!==s)return
    const convert=voiceResampler(ctx.sampleRate,ingest)
    s.node=ctx.createScriptProcessor(1024,1,1)
    s.node.onaudioprocess=e=>{convert(e.inputBuffer.getChannelData(0));e.outputBuffer.getChannelData(0).fill(0)}
   }
   s.source=ctx.createMediaStreamSource(stream)
   s.filter=ctx.createBiquadFilter();s.filter.type='lowpass';s.filter.frequency.value=6800
   s.source.connect(s.filter);s.filter.connect(s.node);s.node.connect(ctx.destination)
   s.state='recording';onChange()
   if(!onBlock)s.timer=setTimeout(()=>{if(s===current)finish()},31000)
  }catch(e){
   if(current!==s)return
   const reasons={NotAllowedError:'Permite el micrófono para 127.0.0.1 en el navegador y en Windows.',NotFoundError:'No se encontró un micrófono.',NotReadableError:'No se puede acceder al micrófono. Comprueba si otra aplicación lo está usando.'}
   cancel(reasons[e.name]||'No se pudo abrir la entrada de audio. Prueba el enlace local en Edge o Chrome.')
  }
 }
 return {available,start,finish,cancel:()=>cancel(),get active(){return !!current},get state(){return current?.state||'idle'},
  get engine(){return lastEngine},get label(){return current?.state==='recording'?'Finalizar':current?'Cancelar':'Hablar'},
  get status(){
   if(!current)return ''
   if(current.state==='requesting')return 'Esperando permiso de micrófono…'
   if(current.state==='transcribing')return 'Transcribiendo en tu PC…'
   return (inEnglish(env)?'Listening · ':'Escuchando · ')+Math.floor(current.n/32000)+' s / 30 s  '+ '▮'.repeat(Math.max(1,Math.round(current.level*9)))
  }}
}
export async function transcribe(bytes,signal,env=globalThis){
 const res=await env.fetch('/api/dictate',{method:'POST',headers:{'Content-Type':'application/octet-stream','Accept-Language':inEnglish(env)?'en':'es'},body:bytes,
  signal,cache:'no-store',credentials:'omit',mode:'same-origin',redirect:'error'})
 const data=await res.json().catch(()=>({}))
 if(!res.ok||!data.text?.trim())return {status:res.status,error:data.error||'Reinicia Iniciar Axis.cmd y recarga esta página para acceder al dictado local.'}
 return {text:data.text.trim().slice(0,1600),engine:data.engine||'Dictado local'}
}

