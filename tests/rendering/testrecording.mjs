// Device-free recorder tests. No browser, camera, microphone or files are used.
import assert from 'node:assert/strict'
import {createRecording} from '../../src/rendering/recording.js'

const original=globalThis.MediaRecorder
const webmSample=Buffer.from(
 '1a45dfa39f4286810142f7810142f2810442f381084282847765626d4287810442858102'+
 '1853806701ffffffffffffff1549a966992ad7b1830f42404d80864368726f6d655741864368726f6d65'+
 '1654ae6bbeaebcd7810173c5878b427f4788b13d83810155ee81018685565f565038','hex')
function fixture({accept=()=>true,fail=()=>false,ended=false,empty=false,badSave=false,badFrame=false}={}){
 let time=0
 const log={frames:0,redraws:0,streams:[],events:[],saved:[],errors:[],attempts:[],copies:[]}
 const canvas={
  width:1920,height:1080,
  ownerDocument:{createElement(tag){
   assert.equal(tag,'canvas')
   const output={captureStream:canvas.captureStream,getContext(type,options){
    assert.equal(type,'2d');assert.equal(options.alpha,false)
    return {canvas:output,drawImage(source,...rect){
     if(badFrame)throw Error('Copiado de fotograma fallido')
     assert.equal(this.globalCompositeOperation,'copy')
     assert.equal(source,canvas)
     log.copies.push(rect)
    }}
   }}
   log.output=output
   return output
  }},
  captureStream(fps){
   const track={
    readyState:ended?'ended':'live',stops:0,
    requestFrame(){log.frames++},
    stop(){this.stops++;this.readyState='ended'}
   }
   const stream={source:this,fps,getTracks:()=>[track],getVideoTracks:()=>[track]}
   log.track=track;log.streams.push(stream)
   return stream
  }
 }
 globalThis.MediaRecorder=class Recorder{
  static isTypeSupported(type){return accept(type)}
  constructor(stream,options){
   this.stream=stream;this.state='inactive'
   Object.assign(this,options)
   log.attempts.push(this.mimeType)
   log.media=this
  }
  start(ms){
   if(fail(this.mimeType))throw Error('Codificador ocupado')
   this.state='recording';log.interval=ms
   queueMicrotask(()=>this.onstart?.())
  }
  pause(){this.state='paused'}
  resume(){this.state='recording'}
  chunk(text,type=this.mimeType){this.ondataavailable?.({data:new Blob([text],{type})})}
  stop(){
   assert.notEqual(this.state,'inactive')
   this.state='inactive'
   queueMicrotask(()=>{
    this.chunk(empty?'':'fin')
    this.onstop?.()
   })
  }
 }
 const rec=createRecording({
  canvas,now:()=>time,invalidate(){log.redraws++},
  download(blob,filename){
   if(badSave==='async')return Promise.reject(Error('Descarga bloqueada'))
   if(badSave)throw Error('Descarga bloqueada')
   log.saved.push({blob,filename})
  },
  onChange:s=>log.events.push(s),onError:e=>log.errors.push(e)
 })
 return {rec,canvas,log,wait:ms=>{time+=ms}}
}

try{
 delete globalThis.MediaRecorder
 const unsupported=createRecording({canvas:{captureStream(){assert.fail()}}})
 assert.equal(unsupported.status().supported,false)
 assert.throws(()=>unsupported.start(),/navegador/)
 {
  const {rec,log,wait}=fixture()
  assert.deepEqual(rec.status().formats,['webm','mp4'])
  assert.equal(createRecording({canvas:{}}).status().supported,false)
  assert.throws(()=>rec.start({fps:29}),/FPS/)
  assert.throws(()=>rec.start({format:'avi'}),/Formato/)
  assert.throws(()=>rec.pause(),/pausar/)
  assert.throws(()=>rec.resume(),/pausa/)
  assert.equal(log.streams.length,0)
  const first=rec.start({format:'webm',fps:60,name:'Línea 07.usda'})
  assert.equal(first.state,'recording')
  assert.equal(first.filename,'Línea 07.webm')
  assert.deepEqual([first.width,first.height],[1920,1080])
  assert.equal(log.media.stream,log.streams[0])
  assert.equal(log.media.stream.fps,60)
  assert.equal(rec.frame(),false)
  assert.equal(log.output,undefined)
  assert.equal(log.interval,1000)
  assert.ok(log.frames>0&&log.redraws>0)
  assert.throws(()=>rec.start(),/curso/)
  assert.equal(log.streams.length,1)
  await Promise.resolve()
  log.media.chunk('inicio');log.media.chunk('')
  wait(1500)
  assert.equal(rec.pause().state,'paused')
  assert.equal(log.media.state,'paused')
  wait(20000)
  assert.equal(rec.status().seconds,1.5)
  assert.equal(rec.status().bytes,6)
  const frames=log.frames
  assert.equal(rec.resume().state,'recording')
  assert.equal(log.media.state,'recording')
  assert.ok(log.frames>frames)
  wait(500)
  log.media.chunk('más')
  const saving=rec.stop()
  assert.equal(rec.stop(),saving)
  assert.equal(rec.status().state,'stopping')
  assert.throws(()=>rec.start(),/curso/)
  wait(200)
  const result=await saving
  assert.equal(result.state,'idle')
  assert.equal(result.seconds,2)
  assert.equal(result.reason,'manual')
  assert.equal(log.track.stops,1)
  assert.equal(log.saved.length,1)
  assert.equal(log.saved[0].filename,first.filename)
  assert.equal(await log.saved[0].blob.text(),'iniciomásfin')
  assert.equal(result.bytes,log.saved[0].blob.size)
  assert.match(log.saved[0].blob.type,/video\/webm/)
  assert.equal(log.events.at(-1).state,'idle')
  assert.equal(log.errors.length,0)
  await rec.stop()
  assert.equal(log.saved.length,1)
  const next=rec.start({format:'mp4',fps:24,name:'Demo:1.mp4'})
  assert.equal(next.filename,'Demo_1.mp4')
  assert.equal(next.bytes,0)
  assert.equal(next.seconds,0)
  assert.match(next.mimeType,/avc1/)
  assert.equal(log.media.stream.fps,24)
  rec.pause()
  await rec.stop()
  assert.equal(log.saved.length,2)
  assert.equal(log.track.stops,1)
 }
 {
  const {rec,canvas,log,wait}=fixture()
  canvas.width=955;canvas.height=675
  assert.equal(rec.frame(),false)
  const info=rec.start({format:'mp4',fps:30})
  const output=log.output
  assert.equal(log.media.stream.source,output)
  assert.notEqual(output,canvas)
  assert.deepEqual([info.width,info.height],[956,676])
  assert.equal(rec.frame(),true)
  assert.deepEqual(log.copies[0],[0,0,955,675])
  wait(8);canvas.width=640;canvas.height=360
  assert.equal(rec.frame(),false)
  wait(26);assert.equal(rec.frame(),true)
  assert.deepEqual(log.copies[1],[0,69,956,538])
  wait(34);canvas.width=0
  assert.equal(rec.frame(),false)
  canvas.width=360;canvas.height=640
  assert.equal(rec.frame(),true)
  assert.deepEqual(log.copies[2],[288,0,380,676])
  assert.deepEqual([output.width,output.height],[956,676])
  rec.pause()
  wait(900);assert.equal(rec.frame(),false)
  rec.resume()
  assert.equal(rec.frame(),true)
  assert.equal(log.copies.length,4)
  assert.equal(log.frames,4)
  const saved=rec.stop()
  assert.equal(rec.frame(),false)
  const final=await saved
  assert.deepEqual([final.width,final.height],[956,676])
  assert.deepEqual([output.width,output.height],[0,0])
  assert.deepEqual([canvas.width,canvas.height],[360,640])
  assert.equal(log.track.stops,1)
  assert.equal(rec.frame(),false)
 }
 {
  const {rec,log,wait}=fixture()
  rec.start({format:'mp4',fps:24})
  for(let i=0;i<120;i++){rec.frame();wait(1000/120)}
  assert.equal(log.copies.length,24)
  await rec.stop()
 }
 {
  const {rec,log}=fixture({badFrame:true})
  rec.start({format:'mp4'})
  assert.equal(rec.frame(),false)
  assert.equal(rec.status().state,'idle')
  assert.match(rec.status().error,/fotograma/)
  assert.equal(log.track.stops,1)
  assert.equal(log.output.width,0)
  assert.equal(log.saved.length,0)
 }
 {
  const {rec,log}=fixture({accept:t=>t.startsWith('video/mp4')})
  assert.deepEqual(rec.status().formats,['mp4'])
  assert.throws(()=>rec.start({format:'webm'}),/Formato/)
  assert.equal(rec.start().format,'mp4')
  assert.equal(log.media.stream.fps,30)
  log.media.chunk('video','video/mp4;codecs=avc1.42001f')
  // The browser may already have queued its last chunk before track.onended.
  log.media.stop()
  log.track.onended()
  const result=await rec.stop()
  assert.equal(result.reason,'ended')
  assert.equal(log.track.stops,1)
  assert.equal(log.saved[0].blob.type,'video/mp4;codecs=avc1.42001f')
 }
 {
  const {rec,log}=fixture({fail:t=>t.startsWith('video/webm')})
  assert.equal(rec.start().format,'mp4')
  assert.equal(log.streams.length,2)
  assert.equal(log.streams[0].getTracks()[0].stops,1)
  assert.equal(log.media.stream.source,log.output)
  log.track.onended()
  assert.equal((await rec.stop()).reason,'ended')
  assert.equal(log.track.stops,1)
 }
 {
  const {rec,log}=fixture({fail:()=>true})
  assert.throws(()=>rec.start(),/ocupado/)
  assert.equal(rec.status().state,'idle')
  assert.ok(log.streams.every(s=>s.getTracks()[0].stops===1))
  assert.equal(log.output.width,0)
 }
 {
  const {rec,log}=fixture({ended:true})
  assert.throws(()=>rec.start(),/pista/)
  assert.equal(log.track.stops,1)
 }
 {
  const {rec,log}=fixture()
  rec.start()
  log.media.onerror({error:Error('Error de vídeo')})
  assert.equal(rec.status().state,'idle')
  assert.equal(log.saved.length,0)
  assert.equal(log.track.stops,1)
  assert.equal(log.errors.length,1)
  assert.match(rec.status().error,/vídeo/)
  rec.start()
  const pending=rec.stop()
  log.media.onerror({error:Error('Error al cerrar')})
  await assert.rejects(pending,/cerrar/)
  assert.equal(log.track.stops,1)
  assert.equal(log.saved.length,0)
 }
 for(const options of [{empty:true},{badSave:true}]){
  const {rec,log}=fixture(options)
  rec.start()
  await assert.rejects(rec.stop(),options.empty?/fotogramas/:/Descarga/)
  assert.equal(rec.status().reason,'error')
  assert.equal(log.track.stops,1)
  assert.equal(log.errors.length,1)
 }
 {
  const {rec,log,wait}=fixture({empty:true})
  rec.start({format:'webm'})
  log.media.chunk(webmSample.subarray(0,20))
  wait(1500);rec.pause();wait(5000);rec.resume();wait(750)
  log.media.chunk(webmSample.subarray(20))
  const lateStop=log.media.onstop,lateError=log.media.onerror
  const pending=rec.stop()
  await Promise.resolve()
  assert.equal(rec.status().state,'stopping')
  assert.equal(log.track.stops,1)
  assert.throws(()=>rec.start(),/curso/)
  assert.equal(rec.stop(),pending)
  lateStop();lateError({error:Error('Notificación tardía')})
  const result=await pending
  assert.equal(log.saved.length,1)
  const data=Buffer.from(await log.saved[0].blob.arrayBuffer())
  assert.equal(result.bytes,webmSample.length+11)
  assert.equal(result.seconds,2.25)
  assert.deepEqual(data.subarray(0,52),webmSample.subarray(0,52))
  assert.equal(data[52],0xa4)
  assert.deepEqual(data.subarray(53,78),webmSample.subarray(53,78))
  assert.equal(data.subarray(78,81).toString('hex'),'448988')
  assert.equal(data.readDoubleBE(81),2250)
  assert.deepEqual(data.subarray(89),webmSample.subarray(78))
  // A second pass must leave an existing Duration untouched.
  rec.start({format:'webm'});log.media.chunk(data);wait(4000)
  await rec.stop()
  assert.deepEqual(Buffer.from(await log.saved[1].blob.arrayBuffer()),data)
 }
 for(const [format,offset,value] of [['webm',36,0],['webm',40,0x80],['webm',48,0x11],['webm',53,0xbf],
                                    ['webm',59,0],['webm',78,0x11],['mp4',0,webmSample[0]]]){
  const {rec,log,wait}=fixture({empty:true})
  const bytes=Buffer.from(webmSample);bytes[offset]=value
  rec.start({format});log.media.chunk(bytes);wait(1500)
  await rec.stop()
  assert.deepEqual(Buffer.from(await log.saved[0].blob.arrayBuffer()),bytes)
 }
 {
  const {rec,log,wait}=fixture({empty:true})
  const read=Blob.prototype.arrayBuffer,reads=[]
  try{
   Blob.prototype.arrayBuffer=async function(){reads.push(this.size);throw Error('No se pudo leer la cabecera')}
   rec.start({format:'webm'});log.media.chunk(webmSample);wait(1500)
   // A spontaneous stop must share its pending download with a manual stop.
   log.media.stop()
   await Promise.resolve()
   assert.equal((await rec.stop()).reason,'ended')
  }finally{Blob.prototype.arrayBuffer=read}
  assert.deepEqual(reads,[82])
  assert.equal(log.saved.length,1)
  assert.deepEqual(Buffer.from(await log.saved[0].blob.arrayBuffer()),webmSample)
 }
 {
  const {rec,log,wait}=fixture({empty:true,badSave:'async'})
  rec.start({format:'webm'});log.media.chunk(webmSample);wait(1500)
  await assert.rejects(rec.stop(),/Descarga/)
  assert.equal(rec.status().state,'idle')
  assert.equal(rec.status().reason,'error')
  assert.equal(log.errors.length,1)
  assert.equal(log.track.stops,1)
 }
 {
  const {rec,log}=fixture()
  rec.start()
  // Report the byte threshold without allocating a large Blob.
  log.media.ondataavailable({data:{size:256*1024*1024,type:'video/webm',toString:()=>'datos'}})
  assert.equal((await rec.stop()).reason,'limit')
  assert.equal(await log.saved[0].blob.text(),'datosfin')
  assert.equal(log.track.stops,1)
 }
 console.log('Recording OK · WebM duration, fixed-size MP4, timing, complete files, track lifecycle, errors and byte limit')
}finally{
 if(original===undefined)delete globalThis.MediaRecorder
 else globalThis.MediaRecorder=original
}
