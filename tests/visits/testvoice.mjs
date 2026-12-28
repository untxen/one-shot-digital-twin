// Deterministic device-free tests. Both the audio graph and the permission
// prompt are fakes. This script never opens a microphone or an audio device.
import assert from 'node:assert/strict'
import {createVoice,voicePose,voiceResampler,decodeVoice} from '../../src/visits/voice.js'

const near=(x,y,tol=1e-6)=>assert.ok(Math.abs(x-y)<tol,'Expected '+x+' ≈ '+y)
const front={x:0,y:0,yaw:0,pitch:0,z:1.64}
const relative=(x,y,a={})=>voicePose({...front,...a},{x,y})
near(relative(0,1).gain,1)
near(relative(0,40).gain,.42)
near(relative(0,1).z,-1)
near(relative(1,0).x,1)
near(relative(1,0,{yaw:90}).z,-1)
near(relative(1,0,{yaw:-90}).z,1)
near(relative(0,1,{pitch:30}).y,-.5)
assert.ok(relative(0,4).gain>relative(0,8).gain)
assert.equal(decodeVoice('////'),null)
assert.equal(decodeVoice('***!'),null)
assert.equal(decodeVoice('A'.repeat(24000)),null)
for(const rate of [44100,48000,96000,16000]){
 const chunks=[]
 const push=voiceResampler(rate,bytes=>chunks.push(bytes))
 const input=Float32Array.from({length:rate},(_,i)=>i<rate/2?-.25:1.5)
 for(let i=0;i<rate;i+=128)push(input.subarray(i,i+128))
 assert.equal(chunks.length,50)
 const bytes=Buffer.concat(chunks)
 assert.equal(bytes.length,32000)
 assert.equal(bytes.readInt16LE(0),-8192)
 assert.equal(bytes.readInt16LE(31998),32767)
 near(decodeVoice(chunks[0].toBase64?.()||Buffer.from(chunks[0]).toString('base64'))[0],-.25)
}

// Load the exact module a second time in a simulated worklet scope.
let Processor
globalThis.sampleRate=48000
globalThis.AudioWorkletProcessor=class {constructor(){this.port={postMessage:b=>this.packet=b,close:()=>{this.closed=true}}}}
globalThis.registerProcessor=(n,p)=>{assert.equal(n,'axis-visit-voice');Processor=p}
try{await import('../../src/visits/voice.js?worklet-test')}
finally{delete globalThis.AudioWorkletProcessor;delete globalThis.registerProcessor}
const proc=new Processor()
delete globalThis.sampleRate
const silent=new Float32Array(128)
for(let i=0;i<8;i++){
 silent.fill(1)
 assert.equal(proc.process([[new Float32Array(128).fill(.25)]],[[silent]]),true)
 assert.ok(silent.every(x=>x===0))
}
assert.equal(proc.packet.byteLength,640)
assert.equal(new DataView(proc.packet.buffer).getInt16(0,true),8192)
proc.port.onmessage({data:'stop'})
assert.ok(proc.closed&&!proc.process([],[]))

const param=()=>({value:0,setTargetAtTime(v){this.value=v}})
class Node{
 connect(to){this.to=to}
 disconnect(){this.to=null}
 start(at){this.at=at}
 stop(){this.stopped=true}
}
class FakeContext{
 constructor(){this.sampleRate=48000;this.state='suspended';this.currentTime=2;this.nodes=[];this.destination=new Node()}
 async resume(){this.state='running'}
 async close(){this.state='closed'}
 createPanner(){return this.panner=Object.assign(new Node(),{positionX:param(),positionY:param(),positionZ:param()})}
 createGain(){return this.vol=Object.assign(new Node(),{gain:param()})}
 createBiquadFilter(){return this.filter=Object.assign(new Node(),{frequency:param()})}
 createMediaStreamSource(){return this.src=new Node()}
 createScriptProcessor(){return this.processor=new Node()}
 createBufferSource(){const node=new Node();this.nodes.push(node);return node}
 createBuffer(channels,n,rate){
  assert.equal(channels,1);assert.equal(rate,16000)
  const data=new Float32Array(n)
  return {getChannelData:()=>data}
 }
}
function devices(){
 const d={prompts:0,time:0}
 d.stream=()=>{
  const track={stop:()=>{track.stopped=true}}
  d.track=track
  const all=()=>[track]
  return {getTracks:all,getAudioTracks:all}
 }
 d.media={getUserMedia:async opts=>{
  assert.equal(opts.video,false);assert.equal(opts.audio.echoCancellation,true)
  d.prompts++;return d.stream()
 }}
 d.env={AudioContext:class extends FakeContext {constructor(){super();d.ctx=this}},
  navigator:{mediaDevices:d.media},performance:{now:()=>d.time}}
 d.voice=createVoice({env:d.env})
 d.speak=(n=4800)=>{
  const output=new Float32Array(n).fill(1)
  d.ctx.processor.onaudioprocess({inputBuffer:{getChannelData:()=>new Float32Array(n).fill(.25)},outputBuffer:{getChannelData:()=>output}})
  assert.ok(output.every(x=>x===0))
 }
 return d
}
const a=devices(),b=devices()
assert.equal(a.ctx,undefined)
assert.deepEqual(a.voice.send(),{voice:false})
await a.voice.listen(true)
assert.equal(a.prompts,0)
assert.equal(a.ctx.panner.panningModel,'HRTF')
assert.equal(a.ctx.panner.rolloffFactor,0)
await b.voice.mic(true)
assert.equal(b.prompts,1)
assert.ok(b.voice.state.listen&&b.voice.state.mic)
b.speak()
assert.equal(b.voice.send().audio,undefined)
const peer=(v,data)=>v.voice.receive({peer:{...data,age:.05}})
peer(b,a.voice.send())
b.speak()
const packet=b.voice.send()
assert.equal(decodeVoice(packet.audio).length,1600)
assert.equal(b.voice.send().audio,undefined)
peer(a,packet);peer(a,packet)
assert.equal(a.prompts,0)
assert.ok(a.voice.state.speaking)
const [one,two]=a.ctx.nodes
near(one.at,2.085)
near(two.at,one.at+.1)
assert.equal(one.to,a.ctx.panner)
assert.equal(a.ctx.vol.to,a.ctx.destination)
a.voice.position(front,{x:2,y:0})
near(a.ctx.panner.positionX.value,2)
a.voice.position({...front,yaw:180},{x:30,y:0})
near(a.ctx.panner.positionX.value,-30)
near(a.ctx.vol.gain.value,.42)
b.speak(48000)
assert.ok(decodeVoice(b.voice.send().audio).length<=4000)
b.speak();b.time=700
assert.equal(b.voice.send().audio,undefined)
await a.voice.listen(false)
assert.ok(one.stopped&&two.stopped&&!a.voice.state.speaking)
assert.equal(a.ctx.state,'closed')
peer(b,a.voice.send());b.speak()
assert.equal(b.voice.send().audio,undefined)
b.voice.receive({peer:null})
assert.ok(b.track.stopped&&!b.voice.state.mic)
a.voice.close();b.voice.close()

const c=devices()
let grant
c.media.getUserMedia=()=>new Promise(resolve=>{grant=resolve})
const opening=c.voice.mic(true)
assert.ok(c.voice.state.pending)
c.voice.close()
grant(c.stream());await opening
assert.ok(c.track.stopped&&!c.voice.state.mic&&!c.voice.state.listen)
const d=devices()
d.media.getUserMedia=async()=>{throw Object.assign(Error(),{name:'NotAllowedError'})}
await d.voice.mic(true)
assert.ok(!d.voice.state.mic&&d.voice.state.listen&&d.voice.state.error)
d.voice.close()
console.log('Voz · PCM mono, silencio local, captura opcional, búfer, paneo 3D, ganancia mínima 42 %, cancelación y salida')

if(process.argv.includes('--room')){
 const {startVisit}=await import('../../server/visits/visita.mjs')
 const room=await startVisit({port:0})
 const token=new URL(room.url).hash.slice(7)
 const l=devices(),r=devices()
 async function exchange(d,join=false){
  d.id??=crypto.randomUUID()
  const msg=join?{id:d.id,join:true}:{id:d.id,x:0,y:0,yaw:0,pitch:0,...d.voice.send()}
  const res=await fetch(room.local+'/visit',{method:'POST',
   headers:{Authorization:'Bearer '+token,Origin:room.local,'Content-Type':'application/json'},
   body:JSON.stringify(msg)})
  assert.equal(res.status,200)
  d.voice.receive(await res.json())
 }
 try{
  await exchange(l,true);await exchange(r,true)
  await l.voice.listen(true);await r.voice.mic(true)
  await exchange(l);await exchange(r)
  r.speak();await exchange(r);await exchange(l)
  assert.equal(l.ctx.nodes.length,1)
  near(l.ctx.nodes[0].buffer.getChannelData(0)[20],.25)
  assert.equal(l.prompts,0)
  console.log('Voz · dos participantes en /visit, 1 600 muestras sintéticas recibidas sin dispositivos')
 }finally{l.voice.close();r.voice.close();await room.close()}
}
