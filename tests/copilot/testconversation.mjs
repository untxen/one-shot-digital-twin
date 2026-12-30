import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {win32} from 'node:path'
import {setImmediate as settle} from 'node:timers/promises'
import {voiceLoop} from '../../src/copilot/conversation.js'
import {walkSpeech} from '../../src/copilot/walk-pilot.js'

// Use the real gate, recorder, resampler, transcribe and speech controllers.
// Audio I/O, permission and Codex are always simulated. No live microphone,
// audio destination, credentials, network requests or real AI sessions.
const one='¿Cómo funciona el robot?',two='¿Cuánto pesa el palé?'
const stop='Copilot, ¡deja de escuchar!'
const wave=Float32Array.from({length:320},(_,i)=>.24*Math.sin(2*Math.PI*200*i/16000))
const silence=new Float32Array(320)
const pcm=samples=>{
 const bytes=new Uint8Array(samples.length*2),view=new DataView(bytes.buffer)
 samples.forEach((v,i)=>view.setInt16(2*i,Math.round(v*32767),true))
 return bytes
}
function fixture({texts=[],worklet=false,decode,ask,permission,muted=false,request}={}){
 const calls=[],errors=[],changes=[],meters=[],questions=[],answers=[],tracks=[],contexts=[]
 let node,requests=0,cancels=0
 class Filter{
  frequency={}
  connect(){}
  disconnect(){this.detached=true}
 }
 class Audio{
  sampleRate=16000
  constructor(){
   contexts.push(this)
   if(worklet)this.audioWorklet={addModule:async path=>assert.equal(path,'./voice.js')}
  }
  async resume(){}
  async close(){this.closed=true}
  createScriptProcessor(){return node=new Filter()}
  createBiquadFilter(){return new Filter()}
  createMediaStreamSource(){return new Filter()}
 }
 class Worklet extends Filter{
  constructor(ctx,name){
   super()
   assert.equal(ctx,contexts.at(-1))
   assert.equal(name,'axis-visit-voice')
   this.port={postMessage:s=>assert.equal(s,'stop'),close(){this.closed=true}}
   node=this
  }
 }
 const env={
  AudioContext:Audio,AudioWorkletNode:Worklet,location:{hostname:'127.0.0.1',protocol:'http:'},
  navigator:{mediaDevices:{async getUserMedia(options){
   requests++
   assert.equal(options.video,false)
   assert.equal(options.audio.channelCount,1)
   assert.equal(options.audio.echoCancellation,true)
   if(permission)await permission()
   const track={readyState:'live',stops:0,stop(){this.readyState='ended';this.stops++}}
   tracks.push(track)
   return {getTracks:()=>[track],getAudioTracks:()=>[track]}
  }}},
  fetch:async(path,options)=>{
   assert.equal(path,'/api/dictate')
   assert.equal(options.method,'POST')
   assert.equal(options.headers['Content-Type'],'application/octet-stream')
   assert.equal(options.mode,'same-origin')
   assert.equal(options.credentials,'omit')
   assert.equal(options.cache,'no-store')
   assert.equal(options.redirect,'error')
   const {body,signal}=options
   assert.ok(body instanceof Uint8Array&&body.length>=8000&&body.length<=960000)
   assert.equal(body.length%640,0)
   assert.ok(body.some(Boolean))
   calls.push({body,signal})
   if(request)return request(body,signal)
   assert.ok(texts.length,'Transcripción imprevista')
   const item=texts.shift()
   if(typeof item==='string')return Response.json({text:item,engine:'simulado'})
   return Response.json({error:item.error},{status:item.status})
  },
  SpeechSynthesisUtterance:class{constructor(text){this.text=text}},
  speechSynthesis:{
   getVoices:()=>[{lang:'es-ES',localService:true}],
   speak(utterance){answers.push(utterance)},
   cancel(){cancels++}
  }
 }
 const speaker=walkSpeech({env,onDraft:assert.fail,onChange(){},onError:e=>errors.push(e)})
 let captured=0
 const loop=voiceLoop({env,speaker,muted:()=>muted,decode,capture:()=>({frame:++captured}),
  ask:async(text,signal,snapshot)=>{
   questions.push({text,signal,snapshot})
   return ask?ask(text,signal):'La máquina está en marcha. Respuesta '+questions.length
  },
  onChange:state=>changes.push(state),onError:e=>errors.push(e),onLevel:v=>meters.push(v)
 })
 function send(input){
  if(worklet)node.port.onmessage({data:input})
  else{
   const output=new Float32Array(input.length).fill(1)
   node.onaudioprocess({inputBuffer:{getChannelData:()=>input},outputBuffer:{getChannelData:()=>output}})
   assert.ok(output.every(v=>v===0),'La captura debe ser inaudible')
  }
 }
 function feed(count,samples=silence){
  const block=worklet?pcm(samples):samples
  for(let i=0;i<count;i++)send(block)
 }
 function phrase(){feed(20,wave);feed(36)}
 function done(){answers.at(-1)?.onend?.()}
 function checkStopped(){
  assert.ok(!loop.active&&!loop.recording&&!speaker.speaking)
  assert.equal(loop.state,'Apagado')
  for(const track of tracks)assert.equal(track.stops,1)
  for(const context of contexts)assert.ok(context.closed)
  if(node)assert.ok(node.detached)
  if(node?.port)assert.ok(node.port.closed)
 }
 return {loop,errors,questions,answers,calls,tracks,changes,meters,feed,send,phrase,done,checkStopped,
  get requests(){return requests},get cancels(){return cancels},get node(){return node}}
}

// Two questions, long silence and a verbal stop, all on the same live track.
for(const worklet of [false,true]){
 const f=fixture({worklet,texts:[one,two,stop]})
 try{
  assert.equal(f.requests,0)
  await Promise.all([f.loop.start(),f.loop.start()])
  assert.equal(f.loop.state,'Escuchando')
  f.feed(1650)
  assert.equal(f.calls.length,0)
  for(const question of [one,two]){
   f.phrase();await settle()
   assert.equal(f.questions.at(-1)?.text,question)
   assert.equal(f.loop.state,'Respondiendo…')
   assert.equal(f.tracks[0].stops,0)
   assert.ok(f.loop.active&&f.loop.recording)
   f.done()
   assert.equal(f.loop.state,'Escuchando')
  }
  assert.equal(f.requests,1)
  assert.equal(f.tracks.length,1)
  f.phrase();await settle()
  f.checkStopped()
  assert.equal(f.calls.length,3)
  assert.deepEqual(f.questions.map(q=>q.snapshot.frame),[1,2])
  assert.equal(f.questions.length,2)
  assert.equal(f.answers.length,2)
  assert.ok(f.calls.every(({body})=>body.every(v=>v===0)))
  assert.ok(f.meters.some(v=>v>.1)&&f.meters.every(v=>v>=0&&v<=1))
  for(const state of ['Te escucho','Transcribiendo…','Consultando al Copilot…','Apagado'])assert.ok(f.changes.includes(state))
  assert.deepEqual(f.errors,[])
 }finally{f.loop.stop()}
}

// English voice commands stop capture locally without asking the assistant.
for(const command of ['Copilot, stop listening.', 'Turn off the microphone.', 'End conversation.']){
 const f=fixture({texts:[command]})
 try{
  await f.loop.start()
  f.phrase();await settle()
  f.checkStopped()
  assert.equal(f.questions.length,0)
  assert.deepEqual(f.errors,[])
 }finally{f.loop.stop()}
}

// Ignore quiet playback leakage. A louder interruption stops reading before
// the second transcription. A late speech callback cannot stop the new reply.
{
 const f=fixture({texts:[one,two]})
 try{
  await f.loop.start()
  f.phrase();await settle()
  const end=f.answers[0].onend
  f.feed(50,wave.map(v=>v*.1));f.feed(36)
  assert.equal(f.calls.length,1)
  f.feed(10,wave)
  assert.equal(f.cancels,1)
  assert.equal(f.loop.state,'Te escucho')
  f.feed(12,wave);f.feed(36);await settle()
  assert.equal(f.answers.length,2)
  end()
  assert.equal(f.loop.state,'Respondiendo…')
  f.done();f.feed(45)
  f.loop.stop();f.loop.stop()
  f.checkStopped()
  assert.equal(f.calls.length,2)
  assert.deepEqual(f.errors,[])
 }finally{f.loop.stop()}
}

// A late Codex response from the interrupted turn must never be spoken.
{
 const late=Promise.withResolvers()
 const f=fixture({texts:[one,two],ask:text=>text===one?late.promise:'Solo la respuesta actual'})
 try{
  await f.loop.start()
  f.phrase();await settle()
  assert.equal(f.loop.state,'Consultando al Copilot…')
  f.feed(10,wave)
  assert.ok(f.questions[0].signal.aborted)
  f.feed(36);await settle()
  late.resolve('Respuesta antigua');await settle()
  assert.deepEqual(f.questions.map(q=>q.text),[one,two])
  assert.deepEqual(f.answers.map(a=>a.text),['Solo la respuesta actual'])
  assert.deepEqual(f.errors,[])
 }finally{late.resolve('');f.loop.stop()}
 f.checkStopped()
}

// Stop while awaiting permission. A stream granted afterwards is released.
{
 const grant=Promise.withResolvers()
 const f=fixture({permission:()=>grant.promise})
 const pending=f.loop.start()
 f.loop.stop();grant.resolve();await pending
 f.checkStopped()
 assert.equal(f.tracks.length,1)
 assert.equal(f.calls.length,0)
 const denied=fixture({permission:async()=>{throw new DOMException('Denegado','NotAllowedError')}})
 await denied.loop.start()
 denied.checkStopped()
 assert.match(denied.errors[0],/Permite el micrófono/)
}

// Stop during a partial utterance, restart, then disconnect a device.
{
 const f=fixture({worklet:true})
 await f.loop.start()
 const late=f.node.port.onmessage
 f.feed(18,wave);f.loop.stop();f.checkStopped()
 await f.loop.start()
 for(let i=0;i<60;i++)late({data:pcm(i<20?wave:silence)})
 f.feed(55)
 assert.equal(f.calls.length,0)
 f.tracks.at(-1).onended()
 f.checkStopped()
 assert.match(f.errors[0],/desconectó el micrófono/)
}

// An old decoder and an old AI request both resolve after a restart.
{
 const old=Promise.withResolvers(),reply=Promise.withResolvers()
 let n=0,stale
 const f=fixture({decode:(bytes,signal)=>{
  if(!n++){stale={bytes,signal};return old.promise}
  return {text:n===2?one:two}
 },ask:text=>text===one?reply.promise:'Vigente'})
 try{
  await f.loop.start()
  f.phrase();f.loop.stop()
  assert.ok(stale.signal.aborted)
  await f.loop.start()
  f.phrase();await settle()
  f.loop.stop()
  assert.ok(f.questions[0].signal.aborted)
  await f.loop.start()
  f.phrase();await settle()
  old.resolve({text:'deja de escuchar'});reply.resolve('Caducada');await settle()
  assert.ok(stale.bytes.every(v=>v===0))
  assert.ok(f.loop.active)
  assert.deepEqual(f.answers.map(a=>a.text),['Vigente'])
  assert.deepEqual(f.errors,[])
 }finally{old.resolve({text:''});reply.resolve('');f.loop.stop()}
 f.checkStopped()
}

// Exactly one active decode and at most three queued phrases. Preserve order
// when the decoder catches up. Reject a fifth phrase without submitting any.
for(const overflow of [false,true]){
 const first=Promise.withResolvers(),jobs=[]
 const f=fixture({decode:(block,signal)=>{
  jobs.push({block,signal})
  return jobs.length===1?first.promise:{text:'parte '+jobs.length}
 }})
 try{
  await f.loop.start()
  for(let i=0;i<(overflow?5:4);i++)f.phrase()
  assert.equal(jobs.length,1)
  assert.equal(f.questions.length,0)
  assert.equal(jobs[0].signal.aborted,overflow)
  first.resolve({text:'parte 1'});await settle()
  assert.ok(jobs.every(j=>j.block.every(v=>v===0)))
  if(overflow){
   f.checkStopped()
   assert.equal(f.questions.length,0)
   assert.match(f.errors[0],/frases pendientes/)
  }else{
   assert.equal(jobs.length,4)
   assert.deepEqual(f.questions.map(q=>q.text),['parte 1 parte 2 parte 3 parte 4'])
   assert.deepEqual(f.errors,[])
  }
 }finally{first.resolve({text:''});f.loop.stop()}
}

// Unintelligible input is recoverable. Echo and common speech-decoder noise
// tokens are ignored. A failed local engine ends capture and reports why.
{
 const f=fixture({texts:[{status:422,error:'Sin voz'},'[Música]',one,'La máquina está en marcha.',{status:503,error:'Motor no disponible'}]})
 try{
  await f.loop.start()
  for(let i=0;i<5;i++){f.phrase();await settle();f.done()}
  f.checkStopped()
  assert.deepEqual(f.questions.map(q=>q.text),[one])
  assert.deepEqual(f.errors,['Motor no disponible'])
 }finally{f.loop.stop()}
}
{
 const f=fixture({muted:true,texts:[one]})
 await f.loop.start()
 f.phrase();await settle()
 assert.equal(f.questions.length,1)
 assert.equal(f.answers.length,0)
 assert.equal(f.loop.state,'Escuchando')
 f.loop.stop();f.checkStopped()
}
console.log('Conversación · dos turnos, una captura, interrupciones, orden de apagado, silencio, permisos, respuestas tardías y cola acotada.')

// Optional Windows integration. Generate each turn in a separate memory
// stream. The simulated audio worklet receives real 20 ms frames, and the
// fetch stub dispatches to the same local Whisper decoder as the editor.
if(process.argv.includes('--speech')){
 assert.equal(process.platform,'win32')
 const {localDictation}=await import('../../server/copilot/whisper.mjs')
 const executable=win32.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
 const script=String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$speaker = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
 $speaker.SelectVoice('Microsoft Helena Desktop')
 $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,
  [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
  [System.Speech.AudioFormat.AudioChannel]::Mono)
 foreach ($text in @('Cómo funciona esta máquina.', 'Cuál es la temperatura del agua.', 'Deja de escuchar.')) {
  $pcm = [System.IO.MemoryStream]::new()
  $speaker.SetOutputToAudioStream($pcm, $format)
  $speaker.Speak($text)
  $speaker.SetOutputToNull()
  [Console]::WriteLine([Convert]::ToBase64String($pcm.ToArray()))
  $pcm.Dispose()
 }
} finally {
 $speaker.Dispose()
}
`
 const turns=execFileSync(executable,['-NoLogo','-NoProfile','-NonInteractive','-Command',script],{
  windowsHide:true,shell:false,timeout:22000,maxBuffer:1600000,encoding:'utf8',stdio:['ignore','pipe','pipe']
 }).trim().split(/\r?\n/).map(line=>Buffer.from(line,'base64'))
 assert.equal(turns.length,3)
 const requests=[]
 const f=fixture({worklet:true,request:(bytes,signal)=>{
  const started=performance.now()
  const task=localDictation(Buffer.from(bytes),signal).then(result=>{
   assert.match(result.engine,/Whisper/i)
   console.log('Helena →',result.engine,Math.round(performance.now()-started),'ms ·',result.text)
   return Response.json(result)
  })
  requests.push(task)
  return task
 }})
 try{
  await f.loop.start()
  for(const [index,bytes] of turns.entries()){
   assert.ok(f.loop.active&&f.loop.recording)
   assert.equal(f.tracks[0].stops,0)
   f.feed(18)
   for(let i=0;i<bytes.length;i+=640){
    const block=new Uint8Array(640)
    block.set(bytes.subarray(i,i+640))
    f.send(block)
   }
   f.feed(40)
   assert.equal(requests.length,index+1)
   await requests[index]
   await settle()
   assert.deepEqual(f.errors,[])
   if(index<2){
    assert.equal(f.answers.length,index+1)
    f.done()
   }
  }
  f.checkStopped()
  assert.equal(f.requests,1)
  assert.equal(f.questions.length,2)
  assert.match(f.questions[0].text,/m[aá]quina/i)
  assert.match(f.questions[1].text,/temperatura.*agua/i)
  assert.equal(f.answers.length,2)
  console.log('Conversación local · tres frases, dos consultas simuladas y cierre por voz, una sola pista.')
 }finally{f.loop.stop()}
}
