import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {win32} from 'node:path'
import {speechGate} from '../../src/copilot/speech-gate.js'
import {voiceResampler} from '../../src/visits/voice.js'

const blockSize=640
const silence=new Uint8Array(blockSize)
function audio(sample){
 const result=new Uint8Array(blockSize)
 const view=new DataView(result.buffer)
 for(let i=0;i<320;i++)view.setInt16(2*i,Math.round(32767*sample(i)),true)
 return result
}
const tone=(amplitude=.08,hz=200)=>audio(i=>amplitude*Math.sin(2*Math.PI*hz*i/16000))
let seed=422
const noise=level=>audio(()=>{seed=(1664525*seed+1013904223)>>>0;return level*(seed/2147483648-1)})
function fixture(){
 const events=[],clips=[],meters=[]
 const gate=speechGate({
  onStart(){assert.equal(gate.active,true);events.push('start')},
  onEnd(pcm){
   assert.equal(gate.active,false)
   assert.ok(pcm instanceof Uint8Array)
   assert.ok(pcm.length>=8000&&pcm.length<=960000)
   assert.equal(pcm.length%blockSize,0)
   clips.push(pcm);events.push('end')
  },
  onLevel(n){assert.ok(n>=0&&n<=1);meters.push(n)}
 })
 const feed=(n,source=silence,speaking=false)=>{
  for(let i=0;i<n;i++)gate.push(typeof source==='function'?source(i):source,{speaking})
 }
 return {gate,events,clips,meters,feed}
}

// Exact onset, 300 ms of original pre-roll and 720 ms of final silence.
{
 const {gate,events,clips,meters,feed}=fixture()
 assert.equal(gate.active,false)
 assert.throws(()=>gate.push(new Uint8Array(639)),TypeError)
 assert.throws(()=>gate.push(new Int16Array(320)),TypeError)
 feed(5)
 assert.deepEqual(meters,[0])
 const before=Array.from({length:25},(_,i)=>audio(()=>i/32768))
 before.forEach(b=>gate.push(b))
 const unaligned=new Uint8Array(641).subarray(1)
 const voice=tone()
 unaligned.set(voice)
 feed(9,unaligned)
 assert.deepEqual(events,[])
 gate.push(unaligned)
 assert.deepEqual(events,['start'])
 unaligned.fill(0)
 feed(35)
 assert.ok(gate.active)
 gate.push(silence)
 assert.deepEqual(events,['start','end'])
 const expected=Buffer.concat([...before.slice(-15),...Array(10).fill(voice),...Array(36).fill(silence)])
 assert.deepEqual(Buffer.from(clips[0]),expected)
 assert.equal(meters.length,Math.floor((5+25+10+36)/5))
 assert.ok(Math.max(...meters)>.4)
 feed(20,tone(.4))
 feed(36)
 assert.deepEqual(events,['start','end','start','end'])
 assert.deepEqual(Buffer.from(clips[0]),expected)
 assert.equal(Math.max(...meters),1)
}

// Silence, short sounds, isolated impacts, DC offset, line hum and hiss
// cannot start a phrase. Higher ambient noise raises the onset threshold.
{
 const {events,feed}=fixture()
 feed(100);feed(9,tone(.5));feed(80)
 feed(60,audio(()=>.2))
 feed(50,audio(i=>i===45 ? .98 : 0))
 feed(50,tone(.055,50));feed(50,tone(.055,60))
 feed(120,()=>noise(.033))
 feed(28,tone(.025))
 assert.deepEqual(events,[])
 feed(18,tone(.18))
 feed(36,()=>noise(.033))
 assert.deepEqual(events,['start','end'])
 // A much quieter room lowers the floor again.
 feed(100);feed(20,tone(.012));feed(36)
 assert.deepEqual(events,['start','end','start','end'])
}

// Short gaps do not break a phrase. Reset aborts buffered audio and removes
// both pre-roll and the previous candidate without delivering a partial clip.
{
 const {gate,events,feed,clips}=fixture()
 feed(5,tone());feed(4);feed(5,tone())
 assert.ok(gate.active)
 feed(35);feed(7,tone());feed(36)
 assert.deepEqual(events,['start','end'])
 feed(32,tone(.4));gate.reset()
 assert.equal(gate.active,false)
 feed(38);feed(8,tone(.3));gate.reset()
 feed(2,tone(.3))
 assert.equal(gate.active,false)
 feed(36)
 assert.equal(clips.length,1)
 gate.reset()
 feed(10,tone(.18));feed(36)
 assert.equal(clips[1].length,46*blockSize)
}

// Simulated playback leakage, trailing echo, then a clearly louder voice
// interrupts. Turning off TTS at onStart must keep the user's first word.
{
 const {gate,events,clips,feed}=fixture()
 feed(100,tone(.045),true);feed(7,tone(.03));feed(50)
 assert.deepEqual(events,[])
 feed(40,tone(.05),true)
 feed(10,tone(.23),true)
 assert.ok(gate.active)
 feed(20,tone(.08));feed(36)
 assert.deepEqual(events,['start','end'])
 assert.deepEqual(clips[0].subarray(15*blockSize,16*blockSize),tone(.23))
}

// Maximum clip size includes pre-roll. The next utterance stays independent.
{
 const {gate,feed,clips,events}=fixture()
 feed(20);feed(1434,tone(.13))
 assert.ok(gate.active)
 feed(1,tone(.13))
 assert.equal(clips[0].length,29*32000)
 feed(100)
 assert.deepEqual(events,['start','end'])
}

// Exercise the real resampler and an irregular callback cadence.
for(const rate of [44100,48000]){
 const {gate,clips}=fixture()
 const emit=voiceResampler(rate,block=>gate.push(block))
 const samples=Float32Array.from({length:rate*2},(_,i)=>i>=rate*.4&&i<rate*.9 ? .11*Math.sin(2*Math.PI*180*i/rate) : 0)
 for(let i=0;i<samples.length;i+=127)emit(samples.subarray(i,i+127))
 assert.equal(clips.length,1)
 assert.equal(clips[0].length,(15+25+36)*blockSize)
}
console.log('Detección de voz · 300 ms previos, 200 ms de voz, corte a 720 ms, 29 s, ruido, eco, interrupción, cancelación y remuestreo.')

// Optional synthetic integration. No microphone, speaker or audio file.
if(process.argv.includes('--speech')){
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
 $speaker.Speak('Cómo funciona esta máquina.')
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
 const {gate,clips,events,feed}=fixture()
 for(let i=0;i+blockSize<=pcm.length;i+=blockSize)gate.push(pcm.subarray(i,i+blockSize))
 feed(40)
 assert.deepEqual(events,['start','end','start','end'])
 assert.ok(clips.every(c=>c.length>32000))
 // Replay a quieter copy simulating residual speaker leakage.
 const leakage=fixture()
 for(let i=0;i+blockSize<=pcm.length;i+=blockSize){
  leakage.gate.push(audio(n=>pcm.readInt16LE(i+n*2)*.08/32768),{speaking:true})
 }
 leakage.feed(40)
 assert.deepEqual(leakage.events,[])
 console.log('Helena · dos frases de',clips.map(c=>c.length/32000).join(' y '),'s, sin activación por retorno al 8 %.')
}
