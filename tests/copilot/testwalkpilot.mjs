import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Scene} from 'three'
import {createWalkBridge} from '../../src/copilot/pilot.js'
import {mountWalkPilot,walkSpeech} from '../../src/copilot/walk-pilot.js'
import {mountWalk} from '../../src/visits/walk.js'
import {PassThrough} from 'node:stream'
import {dictate} from '../../server/copilot/dictation.mjs'
import {transcribe} from '../../src/copilot/dictate.js'
import {visitorName} from '../../src/visits/language.js'
import {guestRoomURL,readPeerVisit} from '../../src/visits/peer-visit.js'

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

// Exercise the real speech request and route in memory. No server, local
// microphone, speech engine, language pack or AI connection is needed.
for(const lang of ['en','es']){
 const us={localService:true,lang:'en-US'}
 const dynamic={...env,document:{documentElement:{lang}},speechSynthesis:{...env.speechSynthesis,
  getVoices:()=>[spanish,{localService:false,lang:'en-US'},{localService:true,lang:'en-GB'},us]},
  fetch:async(path,{headers,body})=>{
   assert.equal(path,'/api/dictate')
   const req=new PassThrough(),res=new PassThrough()
   req.method='POST'
   req.headers={...Object.fromEntries(new Headers(headers)),host:'127.0.0.1:4173',origin:'http://127.0.0.1:4173'}
   req.end(body)
   res.writeHead=status=>assert.equal(status,200)
   await dictate(req,res,4173,async(data,signal,language)=>{
    assert.deepEqual(data,body)
    return {text:'test',engine:language}
   })
   return new Response(res.read())
  }}
 const result=await transcribe(Buffer.alloc(8000),undefined,dynamic)
 assert.deepEqual(result,{text:'test',engine:lang})
 const spoken=walkSpeech({env:dynamic,...callbacks})
 spoken.speak('Test.')
 assert.equal(utterance.voice,lang==='en'?us:spanish)
 spoken.stop()
}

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
assert.match(asks[0].text,/Responde en español/)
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
const oldDocument=globalThis.document
globalThis.document={documentElement:{lang:'en'}}
const last=guide.ask(question,'one')
assert.match(asks.at(-1).text,/Answer in English/)
assert.ok(asks.at(-1).text.endsWith(question))
assert.equal(visitorName('Visitante 2',2),'Visitor 2')
assert.equal(visitorName('Escuchar',2),'Escuchar')
const invite='https://example.test/?walk=1#room='+'a'.repeat(32)+'.'+'b'.repeat(64)
const href=guestRoomURL(invite,'https://example.test/?lang=en')
let cleaned
assert.match(readPeerVisit({location:{href},history:{replaceState(a,b,path){cleaned=path}}}),/^p2p:guest:web:/)
assert.equal(cleaned,'/?walk=1&room=guest&lang=en')
globalThis.document=oldDocument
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
const original={document:globalThis.document,window:globalThis.window,Option:globalThis.Option,
 matchMedia:globalThis.matchMedia,fetch:globalThis.fetch,location:globalThis.location}
class Element extends EventTarget{
 constructor(){super();this.nodes={};this.hidden=false;this.value='';this.children=[];this.style={};this.classList={toggle(){},add(){},remove(){}}}
 append(...nodes){for(const node of nodes)this.nodes['#'+node.id]=node}
 prepend(...nodes){this.append(...nodes)}
 insertBefore(node){this.append(node)}
 getContext(){return null}
 closest(selector){return selector.split(',').includes('#'+this.id)?this:null}
 setPointerCapture(){}
 getBoundingClientRect(){return {left:0,top:0,width:1280,height:720}}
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
 // Exercise the real walk, Copilot and shared chat handlers. Only the DOM,
 // browser pointer lock and the other visitor are simulated.
 globalThis.matchMedia=()=>({matches:false})
 globalThis.location={origin:'https://test.invalid'}
 const pose={x:0,y:0,yaw:0,pitch:0}
 globalThis.fetch=async()=>({ok:true,json:async()=>({slot:1,remaining:60,frame:1,self:pose,
  peer:{...pose,x:4,slot:2,age:0,wave:0,session:11}})})
 for(const shared of [false,true]){
  const stage=new Element(),host=new Element(),camera=new PerspectiveCamera()
  const doc=globalThis.document=Object.assign(new EventTarget(),{createElement:()=>new Element(),
   body:new Element(),getElementById:()=>new Element(),pointerLockElement:null})
  const fire=(target,type,data={})=>{
   const e=Object.assign(new Event(type,{cancelable:true}),data)
   target.dispatchEvent(e)
   return e.defaultPrevented
  }
  const key=code=>fire(doc,'keydown',{code})
  const click=()=>{for(const t of ['pointerdown','pointerup','click'])fire(stage,t,{pointerId:1,pointerType:'mouse',button:0,clientX:240,clientY:100})}
  const lock=()=>{doc.pointerLockElement=stage;fire(doc,'pointerlockchange')}
  doc.exitPointerLock=()=>{doc.pointerLockElement=null;fire(doc,'pointerlockchange')}
  const view={camera,scene:new Scene(),host,grid:{},root:new Group(),orbit:{},tr:{},shade:'material',
   renderer:{domElement:stage},lock(b){this.locked=b},layout(){},invalidate(){}}
  const walk=mountWalk({view,icon:()=>'',playing:()=>false,prepare(){},getPilot:()=>ui,
   visitToken:shared?'test-room':''})
  const controls=host.querySelector('#walkHud')
  const free=()=>{
   assert.ok(walk.active&&!controls.hidden)
   assert.equal(walk.read().mouse,'free')
   assert.equal(doc.pointerLockElement,null)
   assert.equal(key('Tab'),false,'Un Tab libre conserva la navegación por teclado')
  }
  try{
   await walk.action({enabled:true,...pose})
   if(!shared){
    for(const mode of ['locked','edge','pending'])for(const via of ['Tab','click']){
     let requests=0
     stage.requestPointerLock=()=>{
      requests++
      if(mode==='locked')lock()
      if(mode==='edge')fire(doc,'pointerlockerror')
     }
     click()
     assert.equal(requests,1)
     if(mode!=='pending')assert.equal(walk.read().mouse,mode)
     const yaw=walk.read().yaw
     if(mode==='edge')fire(doc,'pointerout',{pointerType:'mouse',clientX:1280,clientY:300})
     if(mode==='locked')fire(doc,'mousemove',{movementX:21,movementY:5})
     walk.tick(.04)
     if(mode!=='pending')assert.notEqual(walk.read().yaw,yaw)
     if(via==='Tab')assert.ok(key('Tab'))
     else click()
     if(mode==='pending')lock() // A late browser grant must be relinquished.
     free()
     const stationary=walk.read()
     fire(doc,'mousemove',{movementX:31,movementY:5})
     walk.tick(.04)
     assert.deepEqual(walk.read(),stationary)
    }
    // Dispatch the HUD capture phase, then the original button action.
    stage.requestPointerLock=undefined
    click()
    assert.equal(walk.read().mouse,'edge')
    const map=controls.querySelector('#walkMap'),toggle=controls.querySelector('#walkMapToggle')
    const e=new Event('click',{cancelable:true})
    Object.defineProperty(e,'target',{value:toggle})
    if(controls.dispatchEvent(e))toggle.onclick(e)
    assert.ok(map.hidden)
    free()
   }else await new Promise(resolve=>setImmediate(resolve))
   stage.requestPointerLock=lock
   click()
   assert.equal(walk.read().mouse,'locked')
   const talk=controls.querySelector(shared?'#visitChat':'#walkPilot')
   assert.ok(talk.hidden)
   assert.equal(key(shared?'KeyV':'KeyT'),false)
   assert.equal(walk.read().mouse,'locked')
   assert.ok(key(shared?'KeyT':'KeyV'))
   free()
   assert.equal(talk.hidden,false)
   const field=talk.querySelector(shared?'#visitChatInput':'#wpDraft')
   assert.equal(doc.activeElement,field)
   if(shared)assert.equal(field.readOnly,false)
  }finally{walk.stop()}
  assert.equal(view.camera,camera)
 }
}finally{Object.assign(globalThis,original)}
console.log('Paseo · Tab y segundo clic con captura nativa, pendiente o por bordes, mapa, V para Copilot y T para chat')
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
