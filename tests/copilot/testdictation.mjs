import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {readdirSync} from 'node:fs'
import {win32} from 'node:path'
import {dictate,recognize} from '../../server/copilot/dictation.mjs'
import {extractRuntime,localDictation,pcmWave} from '../../server/copilot/whisper.mjs'

// Standard tests never open a speech device or start PowerShell.
const bytes=Buffer.alloc(8000,0x80)
const wave=pcmWave(bytes)
assert.equal(wave.toString('ascii',0,4),'RIFF')
assert.equal(wave.readUInt32LE(4),bytes.length+36)
assert.equal(wave.toString('ascii',8,16),'WAVEfmt ')
assert.equal(wave.readUInt32LE(16),16)
assert.equal(wave.readUInt16LE(20),1)
assert.equal(wave.readUInt16LE(22),1)
assert.equal(wave.readUInt32LE(24),16000)
assert.equal(wave.readUInt32LE(28),32000)
assert.equal(wave.readUInt16LE(32),2)
assert.equal(wave.readUInt16LE(34),16)
assert.equal(wave.toString('ascii',36,40),'data')
assert.equal(wave.readUInt32LE(40),bytes.length)
assert.deepEqual(wave.subarray(44),bytes)
assert.throws(()=>extractRuntime(Buffer.alloc(1024)),/ZIP/)
await assert.rejects(localDictation(bytes,AbortSignal.abort()),{name:'AbortError'})
const model={text:'¿Cómo funciona la máquina?',engine:'Prueba'}
let count=0,decode=async data=>{assert.deepEqual(data,bytes);return model}
const server=createServer((req,res)=>dictate(req,res,port,(data,signal)=>{count++;return decode(data,signal)}))
server.listen(0,'127.0.0.1')
await once(server,'listening')
let port=server.address().port
let host='http://127.0.0.1:'+port
const content='application/octet-stream'
const request=(body=bytes,{origin=host,type=content,headers={},method='POST',signal}={})=>
 fetch(host+'/api/dictate',{method,headers:{...(origin?{Origin:origin}:{}),'Content-Type':type,...headers},
  body:method==='GET'?undefined:body,duplex:'half',signal:signal||AbortSignal.timeout(55000)})
async function expect(status,body,options){
 const result=await request(body,options)
 assert.equal(result.headers.get('cache-control'),'no-store')
 assert.equal(result.headers.get('access-control-allow-origin'),null)
 const json=await result.json()
 assert.equal(result.status,status,JSON.stringify(json))
 if(status===200)assert.deepEqual(json,model)
 else{assert.deepEqual(Object.keys(json),['error']);assert.ok(json.error.length>10)}
 return json
}
try{
 await expect(403,bytes,{origin:''})
 await expect(403,bytes,{origin:'https://example.test'})
 await expect(403,bytes,{origin:'http://localhost:'+port})
 await expect(403,bytes,{origin:host+'0'})
 await expect(405,bytes,{method:'GET'})
 await expect(415,bytes,{type:'audio/wav'})
 await expect(415,bytes,{headers:{'Content-Encoding':'gzip'}})
 await expect(400,Buffer.alloc(7998))
 await expect(400,Buffer.alloc(8001))
 await expect(413,Buffer.alloc(960002))
 await expect(413,(async function*(){yield Buffer.alloc(959999);yield Buffer.alloc(2)})())
 await expect(400,(async function*(){yield Buffer.alloc(700)})())
 assert.equal(count,0)
 await expect(200)
 decode=async data=>{assert.equal(data.length,960000);return model}
 await expect(200,Buffer.alloc(960000))
 const start=Promise.withResolvers(),release=Promise.withResolvers()
 decode=async()=>{start.resolve();await release.promise;return model}
 const pending=expect(200)
 await start.promise
 try{await expect(429)}finally{release.resolve()}
 await pending
 const cancellation=new AbortController(),begun=Promise.withResolvers(),stopped=Promise.withResolvers()
 decode=async(_,signal)=>{
  const stop=once(signal,'abort')
  begun.resolve()
  await stop
  stopped.resolve()
  throw signal.reason
 }
 const active=request(bytes,{signal:cancellation.signal})
 await begun.promise
 cancellation.abort()
 await assert.rejects(active,{name:'AbortError'})
 await stopped.promise
 decode=async()=>{throw new Error('private data')}
 const error=await expect(500)
 assert.ok(!error.error.includes('private data'))
 decode=async()=>model
 await expect(200)
 await assert.rejects(recognize(Buffer.alloc(8001)),{status:400})
 console.log('Dictado local · origen, PCM de 0,25 a 30 s, límite por fragmentos, concurrencia, cancelación y JSON verificados.')
}finally{
 server.close()
 server.closeAllConnections()
 await once(server,'close')
}

// Optional Windows integration test. Helena writes raw PCM into RAM. Both
// input and output are memory streams, with no microphone or speaker.
const useWhisper=process.argv.includes('--whisper')
if(process.argv.includes('--speech')||useWhisper){
 assert.equal(process.platform,'win32')
 const exe=win32.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
 const synth=String.raw`
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$speaker = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$pcm = [System.IO.MemoryStream]::new()
try {
 $speaker.SelectVoice('Microsoft Helena Desktop')
 $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,
  [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
  [System.Speech.AudioFormat.AudioChannel]::Mono)
 $speaker.SetOutputToAudioStream($pcm, $format)
 $speaker.Speak('Buenos días. Cómo funciona esta máquina.')
 $pause = [byte[]]::new(48000)
 $pcm.Write($pause, 0, $pause.Length)
 $speaker.Speak('Quiero saber la temperatura del agua.')
 $speaker.SetOutputToNull()
 $out = $pcm.ToArray()
 [Console]::OpenStandardOutput().Write($out, 0, $out.Length)
} finally {
 $speaker.Dispose()
 $pcm.Dispose()
}
`
 const pcm=execFileSync(exe,['-NoLogo','-NoProfile','-NonInteractive','-Command',synth],{
  windowsHide:true,shell:false,timeout:22000,maxBuffer:1000000,stdio:['ignore','pipe','pipe']
 })
 assert.ok(pcm.length>48000&&pcm.length<960000&&!(pcm.length%2))
 const folder=new URL('../../.speech/',import.meta.url)
 const original=useWhisper?readdirSync(folder):[]
 // Do not reuse the unit tests' endpoint or any pooled HTTP connections.
 const temporary=createServer().listen(0,'127.0.0.1')
 await once(temporary,'listening')
 port=temporary.address().port
 host='http://127.0.0.1:'+port
 await new Promise(resolve=>temporary.close(resolve))
 // Test the fallback in isolation even when the optional model is installed.
 const editor=useWhisper?spawn(process.execPath,['server/server.mjs'],{cwd:new URL('../../',import.meta.url),
  env:{...process.env,PORT:String(port),AXIS_SITE_ORIGIN:'https://example.test'},windowsHide:true}):
  createServer((req,res)=>dictate(req,res,port)).listen(port,'127.0.0.1')
 try{
  if(useWhisper)await once(editor.stdout,'data')
  else await once(editor,'listening')
  await expect(403,pcm,{origin:'https://example.test'})
  const before=performance.now()
  const response=await request(pcm)
  const json=await response.json()
  assert.equal(response.status,200,JSON.stringify(json))
  const elapsed=Math.round(performance.now()-before)
  assert.ok(json.engine&&json.text?.trim())
  const words=s=>s.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').match(/[a-z]+/gu)||[]
  const expected=words('Buenos días cómo funciona esta máquina quiero saber la temperatura del agua')
  const received=words(json.text)
  const matches=expected.filter(word=>received.includes(word)).length
  console.log(json.engine,'·',pcm.length/32000,'s de PCM sintético ·',elapsed,'ms ·',matches+'/'+expected.length,'palabras esperadas presentes ·',json.text)
  assert.ok(json.engine.startsWith(useWhisper?'Whisper.cpp':'Windows'),json.engine)
  if(useWhisper)assert.deepEqual(readdirSync(folder),original)
  assert.ok(expected.slice(0,6).some(word=>received.includes(word)),'Falta la primera frase.')
  assert.ok(expected.slice(6).some(word=>received.includes(word)),'Falta la segunda frase.')
 }finally{
  if(useWhisper)editor.kill()
  else{editor.close();editor.closeAllConnections()}
 }
}
