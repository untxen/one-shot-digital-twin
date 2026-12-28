import assert from 'node:assert/strict'
import {createWalkBridge} from '../../src/copilot/pilot.js'
import {mountWalkPilot,walkSpeech} from '../../src/copilot/walk-pilot.js'

// Feed PCM into the exact same controller as the two microphone buttons.
let mic,utterance,cancelled=0,stopped=0,transcripts=[],errors=[],posts=0
class Audio{
 sampleRate=16000
 async resume(){}
 async close(){}
 createScriptProcessor(){return mic={connect(){},disconnect(){}}}
 createBiquadFilter(){return {frequency:{},connect(){},disconnect(){}}}
 createMediaStreamSource(){return {connect(){},disconnect(){}}}
}
const spanish={localService:true,lang:'es-ES'},track={stop(){stopped++}}
const env={location:{hostname:'127.0.0.1',protocol:'http:'},AudioContext:Audio,
 navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[track],getTracks:()=>[track]})}},
 fetch:async(path,options)=>{
  posts++
  assert.equal(path,'/api/dictate')
  assert.equal(options.body.length,16000)
  assert.equal(options.credentials,'omit')
  return Response.json({engine:'prueba local',text:'¿Qué pesa la muestra?'})
 },
 SpeechSynthesisUtterance:class{constructor(text){this.text=text}},
 speechSynthesis:{speak:u=>{utterance=u},cancel:()=>{cancelled++},
 getVoices:()=>[{lang:'es-ES',localService:false},spanish]}}
const callbacks={onDraft:t=>transcripts.push(t),onChange(){},onError:e=>errors.push(e)}
const speech=walkSpeech({env,...callbacks})
assert.ok(!mic&&!utterance&&!speech.listening&&!speech.speaking)
await speech.dictate()
assert.ok(speech.listening)
const samples=new Float32Array(8000).fill(.07)
const event={inputBuffer:{getChannelData:()=>samples},outputBuffer:{getChannelData:()=>new Float32Array(8000)}}
const late=mic.onaudioprocess
late(event)
await speech.stopMic()
assert.deepEqual(transcripts,['¿Qué pesa la muestra?'])
late(event)
assert.equal(posts,1)
assert.ok(!speech.listening&&stopped===1)
await speech.dictate()
mic.onaudioprocess(event)
speech.stop()
assert.equal(posts,1)
const denied=walkSpeech({env:{...env,navigator:{mediaDevices:{getUserMedia:async()=>{throw new DOMException('No','NotAllowedError')}}}},...callbacks})
await denied.dictate()
assert.match(errors.at(-1),/Permite el micrófono/)
assert.ok(!denied.listening)
speech.speak('**La muestra pesa 1,63 kg.**')
assert.equal(utterance.text,'La muestra pesa 1,63 kg.')
assert.equal(utterance.voice,spanish)
assert.ok(speech.speaking)
await speech.dictate()
assert.equal(cancelled,1)
assert.ok(!speech.speaking&&speech.listening)
await speech.stopMic()
assert.match(errors.at(-1),/No se detectó voz/)
assert.equal(posts,1)
speech.speak('Segunda consulta.')
speech.stop()
assert.ok(!speech.speaking&&!speech.listening&&cancelled===2)
const unsupported=walkSpeech({env:{},...callbacks})
assert.ok(!unsupported.canSpeak&&!unsupported.canDictate)
assert.equal(walkSpeech({env:{...env,location:{hostname:'example.org',protocol:'https:'}},...callbacks}).canDictate,false)

const question='¿Qué tengo delante?'
const info={visible:'Balanza QA',pesoKg:1.63}
const models=[{id:'one',name:'Modelo A',default:true,efforts:['high'],effort:'high'},
 {id:'two',name:'Modelo B',efforts:['low','medium'],effort:'medium'}]
let stream,asks=[],responses=[],ends=0,reads=0,delta=''
const request=async(path,data,key)=>{
 if(path==='connect'){assert.equal(key,'');return {key:'session'}}
 assert.equal(key,'session')
 if(path==='stream')return new Response(new ReadableStream({start(c){stream=c}}))
 if(path==='models')return {models}
 if(path==='ask'){asks.push(data);return {}}
 if(path==='result'){responses.push(data);return {}}
 if(path==='disconnect'){ends++;return {}}
 throw Error('Unexpected request to '+path)
}
const context=()=>{reads++;return info}
const guide=createWalkBridge({request,context,preferred:'two'})
const link=await guide.start()
assert.equal(link.models.length,2)
assert.equal(link.selected,'two')
assert.equal(reads,0)
const first=guide.ask(question,link.selected,t=>delta=t)
info.visible='Cinta'
assert.equal(asks[0].effort,'low')
assert.ok(asks[0].text.includes(question))
assert.equal(reads,1)
await assert.rejects(guide.ask('Duplicada','two'))
const events=['scene.info','help','factory.walk','object.create','robot.axis','signal.set','workflow.run','model.set','mesh.move'].map((command,id)=>({type:'call',command,id,params:{enabled:false}}))
const encode=events=>new TextEncoder().encode(events.map(o=>JSON.stringify(o)+'\n').join(''))
const bytes=encode([...events,{type:'delta',text:'¿Ves la balanza?'},{type:'break'},{type:'done'}])
stream.enqueue(bytes.slice(0,20));stream.enqueue(bytes.slice(20))
assert.equal(await first,'¿Ves la balanza?')
assert.equal(delta,'¿Ves la balanza?')
assert.equal(responses[0].value.visible,'Balanza QA')
assert.deepEqual(Object.keys(responses[1].value),['scene.info'])
assert.equal(responses.length,events.length)
for(const result of responses.slice(2))assert.match(result.error,/solo lectura/)
const last=guide.ask(question,'one')
assert.equal(asks.at(-1).effort,'high')
stream.enqueue(encode(events))
guide.close();guide.close()
await assert.rejects(last)
await assert.rejects(guide.ask(question,'one'))
assert.equal(ends,1)
assert.equal(responses.length,events.length)

let startRelease
const pending=createWalkBridge({request:async(path,...args)=>{
 if(path==='connect')return new Promise(resolve=>{startRelease=resolve})
 return request(path,...args)
},context})
const connecting=pending.start()
pending.close()
startRelease({key:'session'})
await assert.rejects(connecting)
assert.equal(ends,2)

// Minimal DOM for the public notice and local text path, with a hostile
// response string. Only the text nodes can change, never the DOM structure.
const original={document:globalThis.document,window:globalThis.window,Option:globalThis.Option}
class Element extends EventTarget{
 constructor(){super();this.nodes={};this.hidden=false;this.value='';this.classList={toggle(){}}}
 append(...nodes){for(const node of nodes)this.nodes['#'+node.id]=node}
 prepend(...nodes){this.append(...nodes)}
 remove(){}
 contains(el){return el===this||Object.values(this.nodes).includes(el)}
 focus(){document.activeElement=this}
 setAttribute(){}
 querySelector(k){return this.nodes[k]??=new Element()}
 replaceChildren(...opts){this.value=opts.find(o=>o.selected)?.id||''}
}
try{
 globalThis.document=Object.assign(new EventTarget(),{createElement:()=>new Element(),body:new Element()})
 globalThis.window=new EventTarget()
 globalThis.Option=class{constructor(name,id,a,selected){Object.assign(this,{name,id,selected})}}
 let local=false,opened=0,closed=0
 const ui={get local(){return local},openWalk(){
  opened++
  return {start:async()=>({models,selected:'two'}),ask:async()=>'<b>Dato de prueba</b>',close(){closed++}}
 }}
 const hud=new Element()
 const panel=mountWalkPilot({hud,icon:()=>'',getPilot:()=>ui,resetKeys(){},context})
 const root=hud.querySelector('#walkPilot')
 const query=id=>root.querySelector('#wp'+id)
 panel.open()
 assert.ok(panel.active&&query('Local').hidden&&!query('Remote').hidden)
 assert.equal(opened,0)
 panel.close()
 local=true
 panel.open()
 assert.ok(!query('Local').hidden&&query('Remote').hidden)
 assert.equal(opened,0)
 query('Draft').value=question
 await root.querySelector('form').onsubmit({preventDefault(){}})
 assert.equal(query('Answer').textContent,'<b>Dato de prueba</b>')
 assert.equal(opened,1)
 assert.equal(query('Model').value,'two')
 document.hidden=true;document.dispatchEvent(new Event('visibilitychange'))
 assert.ok(!panel.active&&closed===1)
 panel.dispose()
 panel.open()
 assert.ok(!panel.active)
}finally{Object.assign(globalThis,original)}
console.log('Copilot del paseo · dictado y voz simulados, modelo, respuesta en texto, sesión aislada, 7 comandos bloqueados y cancelación al cerrar')

// Explicit, optional integration test against the user's local bridge. Only
// a synthetic question and measurement are sent. No capture devices involved.
if(process.argv.includes('--codex')){
 const base='http://127.0.0.1:4173'
 const send=async(path,data,key,signal)=>{
  const res=await fetch(base+'/api/'+path,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:JSON.stringify(data),signal,redirect:'error'})
  if(!res.ok)throw Error('Bridge '+res.status)
  return path==='stream'?res:res.json()
 }
 const real=createWalkBridge({request:send,context:()=>({zona:'QA 07',peso_simulado_kg:1.63})})
 try{
  const {models,selected}=await real.start()
  const msg=await real.ask('Consulta axis_inspect e indica el peso de la muestra en kilogramos.',selected)
  assert.match(msg,/1[,.]63/)
  console.log('Codex en bucle local ·',models.length,'modelos, 1,63 kg confirmado por el modelo seleccionado.')
 }finally{real.close()}
}
