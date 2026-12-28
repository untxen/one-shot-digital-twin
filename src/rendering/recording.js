// Only the renderer canvas is streamed. No screen, microphone or network access.
const encoders={
 webm:['video/webm;codecs=vp8','video/webm;codecs=vp9','video/webm'],
 mp4:['video/mp4;codecs=avc1','video/mp4;codecs=avc1.42E01E','video/mp4']
}
const maxBytes=256*1024*1024,maxSeconds=30*60
const fileStem=name=>String(name||'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').trim()
 .replace(/\.(?:webm|mp4|usd[acz]?)$/i,'').replace(/[ .]+$/,'').slice(0,120)||
 'Easy-Twin-'+new Date().toISOString().slice(0,19).replaceAll(':','-')

// Chrome's live WebM header: unknown-length Segment, 25-byte Info with
// 1 ms ticks, then Tracks. No Duration, SeekHead or CRC in this prefix.
// Only this exact layout can be extended here without parsing the container.
const legacyWebM=Uint8Array.from((
 '1a45dfa39f4286810142f7810142f2810442f381084282847765626d4287810442858102'+
 '1853806701ffffffffffffff'+
 '1549a966992ad7b1830f42404d80864368726f6d655741864368726f6d65'+
 '1654ae6b'
).match(/../g),hex=>parseInt(hex,16))

async function webmDuration(blob,seconds){
 const ms=seconds*1000
 if(!Number.isFinite(ms)||ms<=0||blob.size<=legacyWebM.length)return blob
 try{
  const head=new Uint8Array(await blob.slice(0,legacyWebM.length).arrayBuffer())
  if(!legacyWebM.every((value,i)=>value===head[i]))return blob
  const duration=new Uint8Array(11)
  duration.set([0x44,0x89,0x88]) // Duration ID and an 8-byte EBML float
  new DataView(duration.buffer).setFloat64(3,ms,false)
  head[52]+=duration.length
  // Keep the entire encoded payload as a Blob range. This adds no seek index.
  return new Blob([head.subarray(0,78),duration,blob.slice(78)],{type:blob.type})
 }catch{return blob}
}

function release(source){
 if(!source)return
 for(const track of source.stream.getTracks())track.stop()
 if(source.ctx)source.ctx.canvas.width=source.ctx.canvas.height=0
}
function capture(canvas,format,fps){
 let output=canvas,ctx
 if(format==='mp4'){
  // H.264 decoders can lose reference frames when a canvas resize changes
  // the stream configuration. Keep a single even-sized surface for the clip.
  output=canvas.ownerDocument.createElement('canvas')
  output.width=canvas.width+(canvas.width%2)
  output.height=canvas.height+(canvas.height%2)
  ctx=output.getContext('2d',{alpha:false})
  if(!ctx)throw Error('No se pudo preparar el lienzo MP4. Prueba WebM.')
  // Replace the previous frame, including any transparent areas and bars.
  ctx.globalCompositeOperation='copy'
 }
 const stream=output.captureStream(fps),track=stream.getVideoTracks()[0]
 if(!track||track.readyState==='ended'){
  release({stream,ctx})
  throw Error('No hay una pista de vídeo activa en el visor.')
 }
 return {stream,track,ctx,format,width:output.width,height:output.height}
}

export function createRecording({canvas,download,invalidate,onChange,onError,now=()=>performance.now()}){
 const Recorder=globalThis.MediaRecorder
 const types=[]
 if(Recorder&&typeof canvas?.captureStream==='function'){
  for(const [format,list] of Object.entries(encoders))for(const mimeType of list){
   if(!Recorder.isTypeSupported||Recorder.isTypeSupported(mimeType))types.push({format,mimeType})
  }
 }
 const formats=[...new Set(types.map(t=>t.format))]
 const empty={state:'idle',format:'auto',mimeType:'',fps:30,seconds:0,bytes:0,filename:'',reason:'',error:''}
 let active=null,last=empty
 function elapsed(s){
  return s.info.seconds+(s.info.state==='recording'?(now()-s.started)/1000:0)
 }
 function status(){
  const info=active?.info||last
  return {supported:formats.length>0,formats:formats.slice(),width:canvas?.width,height:canvas?.height,
   ...info,seconds:active?elapsed(active):info.seconds}
 }
 function publish(){
  const snapshot=status()
  onChange?.(snapshot)
  return snapshot
 }
 function close(s){
  clearTimeout(s.timer)
  clearTimeout(s.redraw)
  const {media,track}=s
  media.ondataavailable=media.onerror=media.onstop=media.onstart=track.onended=null
  if(media.state!=='inactive')try{media.stop()}catch{}
  release(s)
 }
 function beginStop(s,reason){
  s.done=new Promise((resolve,reject)=>{s.resolve=resolve;s.reject=reject})
  s.info.seconds=elapsed(s)
  s.info.state='stopping';s.info.reason=reason
  clearTimeout(s.timer)
  clearTimeout(s.redraw)
 }
 async function finish(s,error){
  if(active!==s||s.finishing)return
  s.finishing=true
  // The recorder can stop on its own. Keep the session locked through the
  // asynchronous header read and share the same promise with any stop call.
  if(!s.done){beginStop(s,'ended');s.done.catch(()=>{})}
  const info=s.info
  close(s)
  try{
   if(error)throw error
   if(!info.bytes)throw Error('No se capturaron fotogramas. Espera a que se dibuje el visor antes de detener.')
   let blob=new Blob(s.chunks,{type:info.mimeType})
   if(info.format==='webm')blob=await webmDuration(blob,info.seconds)
   info.bytes=blob.size
   const saved=download(blob,info.filename)
   if(saved?.then)await saved
  }catch(e){error=e}
  s.chunks.length=0
  active=null
  last={...info,state:'idle',reason:error?'error':info.reason||'ended',error:error?.message||''}
  const snapshot=publish()
  if(error){s.reject?.(error);onError?.(error)}
  else s.resolve?.(snapshot)
 }
 function stop(reason='manual'){
  const s=active
  if(!s)return Promise.resolve(status())
  if(s.done)return s.done
  beginStop(s,reason)
  // An ended track may already have queued the final dataavailable and stop.
  s.timer=setTimeout(()=>finish(s,Error('El navegador no terminó de codificar el vídeo.')),15000)
  publish()
  try{if(s.media.state!=='inactive')s.media.stop()}catch(e){finish(s,e)}
  return s.done
 }
 function wake(s){
  // A paused or stationary viewport otherwise might not paint a first frame.
  if(!s.ctx)try{s.track.requestFrame?.()}catch{}
  invalidate?.()
 }
 // Call synchronously after a completed viewport draw, before WebGL discards
 // its drawing buffer. WebM streams the original canvas with no copying.
 function frame(){
  const s=active
  if(!s?.ctx||s.info.state!=='recording'||!canvas.width||!canvas.height)return false
  const t=now(),period=1000/s.info.fps
  if(t+.5<s.next){
   // If the camera stops moving between samples, paint the final pose once.
   s.redraw??=setTimeout(()=>{
    s.redraw=null
    if(active===s&&s.info.state==='recording')invalidate?.()
   },Math.ceil(s.next-t))
   return false
  }
  clearTimeout(s.redraw);s.redraw=null
  s.next=(t-s.next>period/2?t:s.next)+period
  const {width:w,height:h}=canvas
  const scale=w===s.initialWidth&&h===s.initialHeight?1:Math.min(s.width/w,s.height/h)
  const dw=Math.max(1,Math.round(w*scale)),dh=Math.max(1,Math.round(h*scale))
  try{s.track.requestFrame?.()}catch{}
  try{
   s.ctx.drawImage(canvas,Math.floor((s.width-dw)/2),Math.floor((s.height-dh)/2),dw,dh)
  }catch(e){finish(s,e);return false}
  return true
 }
 function arm(s){
  s.started=now()
  s.next=-Infinity
  s.timer=setTimeout(()=>stop('limit').catch(()=>{}),(maxSeconds-s.info.seconds)*1000)
  wake(s)
 }
 function start({format='auto',fps=30,name}={}){
  if(active)throw Error('Ya hay una grabación en curso.')
  if(!formats.length)throw Error('Este navegador no permite grabar el lienzo 3D.')
  if(![24,30,60].includes(fps))throw Error('Elige 24, 30 o 60 FPS.')
  if(format!=='auto'&&!formats.includes(format))throw Error('Formato de vídeo no disponible en este navegador.')
  const {width,height}=canvas
  if(!(width>0&&height>0))throw Error('Abre el visor 3D antes de grabar.')
  const videoBitsPerSecond=Math.round(Math.max(1500000,Math.min(16000000,width*height*fps*.12)))
  const stem=fileStem(name)
  let source
  try{
   let failure
   for(const type of types){
    if(format!=='auto'&&format!==type.format)continue
    if(source?.format!==type.format){
     release(source);source=null
     source=capture(canvas,type.format,fps)
    }
    const {stream,track}=source
    // Some browsers advertise a codec but reject it for the current resolution.
    let media
    try{
     media=new Recorder(stream,{mimeType:type.mimeType,videoBitsPerSecond})
     media.start(1000)
    }catch(e){failure=e;continue}
    const info={...empty,...type,state:'recording',width:source.width,height:source.height,fps,filename:stem+'.'+type.format}
    const s=active={...source,initialWidth:width,initialHeight:height,media,info,chunks:[]}
    media.onstart=()=>{if(info.state==='recording')wake(s)}
    media.ondataavailable=({data})=>{
     if(active!==s||s.finishing||!data?.size)return
     if(!s.chunks.length){
      const actual=data.type||media.mimeType
      const match=/^video\/(webm|mp4)\b/i.exec(actual)
      if(match){
       info.format=match[1].toLowerCase()
       info.mimeType=actual;info.filename=stem+'.'+info.format
      }
     }
     s.chunks.push(data);info.bytes+=data.size
     // Keep the final muxer fragment so the downloaded file remains playable.
     if(info.bytes>=maxBytes&&!s.done)stop('limit').catch(()=>{})
     else publish()
    }
    media.onerror=e=>finish(s,e.error||Error('El navegador no pudo codificar el vídeo.'))
    media.onstop=()=>finish(s)
    track.onended=()=>stop('ended').catch(()=>{})
    arm(s)
    return publish()
   }
   throw failure||Error('No se pudo iniciar el codificador de vídeo.')
  }catch(e){
   if(active){close(active);active=null}
   else release(source)
   if(e.name==='SecurityError')throw Error('El navegador bloqueó la captura por contenido externo sin permiso.')
   throw e
  }
 }
 function pause(){
  const s=active
  if(s?.info.state!=='recording')throw Error('No hay una grabación activa para pausar.')
  s.media.pause()
  clearTimeout(s.timer)
  clearTimeout(s.redraw);s.redraw=null
  s.info.seconds=elapsed(s)
  s.info.state='paused'
  return publish()
 }
 function resume(){
  const s=active
  if(s?.info.state!=='paused')throw Error('No hay una grabación en pausa.')
  s.media.resume()
  s.info.state='recording'
  arm(s)
  return publish()
 }
 return {status,start,pause,resume,stop:()=>stop(),frame}
}
