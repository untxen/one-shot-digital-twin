import {attachView,captureControl} from './capture.js'
import {showMarkdown} from './markdown.js'
import {mountConversation} from './conversation.js'
import {localDictation} from './dictate.js'
import {inEnglish,visitLocale,visitText} from '../visits/language.js'

// Spoken input is an editable draft. Only the user's explicit Send action
// passes the question to the read-only local Codex stream.
export function walkSpeech({env=globalThis,onDraft,onChange,onError}){
 const recorder=localDictation({env,onDraft,onChange,onError})
 const synth=env.speechSynthesis,Utterance=env.SpeechSynthesisUtterance
 const canSpeak=!!(synth?.speak&&Utterance),canDictate=recorder.available
 let voice=null,spokenTimeout
 function stopSpeech(){
  if(!voice)return
  const utterance=voice
  voice=null;clearTimeout(spokenTimeout)
  utterance.onend=utterance.onerror=null
  try{synth.cancel()}catch{}
  onChange()
 }
 function speak(text){
  if(!canSpeak||recorder.active||!text.trim())return
  stopSpeech()
  try{
   const speech=text.replace(/[*_#\x60]/g,'').trim().slice(0,1600)
   const next=voice=new Utterance(speech)
   const lang=visitLocale(env)
   const voices=synth.getVoices?.().filter(v=>v.localService&&v.lang.split(/[-_]/)[0].toLowerCase()===lang.slice(0,2))||[]
   const local=voices.find(v=>v.lang.replace('_','-').toLowerCase()===lang.toLowerCase())||voices[0]
   if(local)next.voice=local
   next.lang=local?.lang||lang
   next.onend=()=>{if(voice!==next)return;voice=null;clearTimeout(spokenTimeout);onChange()}
   next.onerror=()=>{
    if(voice!==next)return
    next.onend()
    onError('No se pudo leer la respuesta. Puedes consultarla en el panel.')
   }
   spokenTimeout=setTimeout(stopSpeech,120000)
   onChange();synth.speak(next)
  }catch{stopSpeech();onError('El navegador no pudo reproducir la respuesta.')}
 }
 function dictate(){stopSpeech();return recorder.start()}
 return {get listening(){return recorder.active},get speaking(){return !!voice},
  recorder,canSpeak,canDictate,dictate,speak,stopMic:recorder.finish,stopSpeech,stop(){recorder.cancel();stopSpeech()}}
}

export function mountWalkPilot({hud,icon,getPilot,resetKeys,context}){
 const tools=hud.querySelector('#walkTools')
 const toggle=document.createElement('button')
 toggle.id='walkAsk'
 toggle.innerHTML=icon('Sparkles',16)+'<span class="walkLong">Copilot</span>'
 toggle.title='Preguntar a Copilot (V)'
 toggle.setAttribute('aria-label','Preguntar a Copilot')
 toggle.setAttribute('aria-expanded','false')
 toggle.setAttribute('aria-controls','walkPilot')
 tools.prepend(toggle)
 const panel=document.createElement('section')
 panel.id='walkPilot';panel.hidden=true;panel.setAttribute('aria-label','Copilot de la visita')
 panel.innerHTML=`<div class="wpTitle">${icon('Sparkles',16)}<strong>Copilot</strong><small>Solo lectura</small>
 <button id="wpClose" title="Cerrar (Esc)" aria-label="Cerrar Copilot">${icon('X',16)}</button></div>
 <div id="wpRemote" hidden>
 <p>Para consultar a Codex o Claude Code en tu PC, ejecuta <strong>Iniciar Axis.cmd</strong> y abre el paseo individual en esa misma máquina.</p>
 <a href="http://127.0.0.1:4173/?walk=1&amp;lang=${inEnglish()?'en':'es'}" target="_blank" rel="noopener noreferrer">Abrir el paseo local ↗</a>
 <p>La guía por voz requiere el editor local. En esta vista puedes seguir explorando la fábrica.</p>
 </div>
 <div id="wpLocal">
 <div class="cpProvider"><label for="wpProvider">Asistente</label><select id="wpProvider" aria-label="Asistente del paseo"><option value="codex">Codex</option><option value="claude">Claude Code</option></select></div>
 <div class="wpLine">
 <button id="wpConnect">Conectar con Codex</button>
 <select id="wpModel" aria-label="Modelo del paseo" hidden></select>
 <button id="wpMute"></button>
 </div>
 <p id="wpState" role="status"></p>
 <p id="wpQuestion" hidden></p><div id="wpConversation" role="log" aria-label="Consulta del paseo" aria-live="off" tabindex="0">
 <div id="wpAnswer">¿Qué máquina tienes delante? También puedes preguntar por el estado de la línea.</div></div>
 <div class="wpLine" id="wpPlayer" hidden>
 <button id="wpRepeat">${icon('RotateCcw',14)} Repetir</button>
 <button id="wpStop">${icon('Square',13)} Detener</button>
 </div>
 <button id="wpLive" type="button"></button>
 <p id="wpNotice"></p>
 <label class="send3d"><input type="checkbox" id="wpView" data-send3d>Enviar vista 3D</label>
 <label id="wpHandsFree"><input type="checkbox" id="wpAuto">Enviar al terminar de hablar</label>
 <form><textarea id="wpDraft" aria-label="Pregunta del paseo" rows="2" maxlength="1600" placeholder="Escribe una pregunta…"></textarea>
 <div class="wpLine"><button type="button" id="wpTalk"></button>
 <button type="submit" id="wpSend">${icon('Send',14)} Enviar</button></div></form>
 </div>`
 hud.append(panel)
 const by=name=>panel.querySelector('#wp'+name)
 const input=by('Draft'),button=by('Talk'),model=by('Model'),status=by('State'),connect=by('Connect')
 const answer=by('Answer'),question=by('Question'),conversation=by('Conversation'),mute=by('Mute')
 const events=new AbortController()
 let disposed=false,remote=false,session=null,linking=false,busy=false,muted=false
 let live=null,minimized=false,visionModels=[],dictatedShot=null
 const service=by('Provider')
 const providerName=()=>service.value==='claude'?'Claude Code':'Codex'
 const photo=captureControl(by('View'),()=>getPilot()?.capturePilot?.())
 function freezeView(){
  let snapshot
  try{snapshot=JSON.parse(JSON.stringify(context()))}catch{}
  return {snapshot,photo:photo()}
 }
 function showQuestion(text,packet){
  const prompt=document.createElement('span')
  prompt.setAttribute('translate','no');prompt.textContent=text
  question.hidden=false;question.textContent='';question.append(prompt)
  answer.setAttribute('translate','no');answer.textContent=''
  const fields=attachView(question,packet?.photo,visionModels.find(o=>o.id===model.value)?.vision!==false)
  render()
  return {snapshot:packet?.snapshot,fields}
 }
 service.onchange=()=>{
  disconnect();selected='';error=''
  question.hidden=true;question.textContent=reply=''
  answer.setAttribute('translate','yes');answer.textContent='¿Qué máquina tienes delante?'
  render()
 }
 let submittedVoice=false,reply='',beforeDraft='',error='',selected='',epoch=0,dictating=false
 const active=()=>!disposed&&(!panel.hidden||minimized)
 const issue=text=>{if(active()){error=text;render()}}
 const voice=walkSpeech({onDraft:text=>{
  if(!active()||!voice.listening)return
  input.value=(beforeDraft+text).slice(0,1600)
  submittedVoice=by('Auto').checked&&!beforeDraft
 },onChange:()=>{
  if(voice.recorder.state==='transcribing'&&!dictatedShot&&by('Auto').checked)dictatedShot=freezeView()
  const ended=dictating&&!voice.listening
  dictating=voice.listening
  render()
  if(ended&&active()&&!document.hidden){
   input.focus({preventScroll:true})
   if(submittedVoice){submittedVoice=false;panel.querySelector('form').requestSubmit()}
  }
 },onError:issue})
 function render(){
  live?.sync()
  if(!active()||remote)return
  const continuous=!!live?.active
  by('Live').hidden=!voice.canDictate
  by('Live').disabled=!continuous&&(linking||busy||voice.listening)
  const ready=!!session&&!linking
  const chat=voice.listening
  const available=voice.canSpeak
  connect.hidden=ready;connect.disabled=linking;service.disabled=busy||linking||chat||continuous
  connect.textContent=linking?'Conectando…':'Conectar con '+providerName()
  model.hidden=!ready;model.disabled=busy||chat
  mute.hidden=!available
  mute.innerHTML=icon(muted?'VolumeX':'Volume2',15)
  mute.title=muted?'Activar voz':'Silenciar voz'
  mute.setAttribute('aria-label',mute.title)
  mute.setAttribute('aria-pressed',String(muted))
  by('Player').hidden=!busy&&!(reply&&available)
  by('Repeat').hidden=!reply||busy||!available
  by('Repeat').disabled=chat||voice.speaking
  by('Stop').hidden=!busy&&!voice.speaking
  button.disabled=busy||linking||!voice.canDictate||continuous
  button.setAttribute('aria-pressed',String(chat))
  const recording=voice.recorder.state==='recording'
  button.innerHTML=icon(chat?'Square':'Mic',14)+' '+voice.recorder.label
  button.title=recording?'Finalizar el dictado en este PC':'Dictado local en español'
  by('HandsFree').hidden=!voice.canDictate||continuous
  by('Auto').disabled=chat||busy
  input.readOnly=chat||busy||continuous
  by('Send').disabled=continuous||linking||busy||chat||!input.value.trim()
  status.classList.toggle('wpIssue',!!error)
  status.textContent=error||(chat?voice.recorder.status:input.value&&voice.recorder.engine?(inEnglish()?'Review the text · ':'Revisa el texto · ')+voice.recorder.engine:
   busy?'Consultando la escena…':continuous?'Conversación activa · Mayús + V para parar':voice.speaking?'Leyendo la respuesta…':
   linking?'Buscando modelos en tu PC…':ready?providerName()+' · Intro para enviar':'Inicia sesión en '+providerName()+' en tu PC.')
 }
 function disconnect(){
  const last=session
  session=null;linking=busy=false
  last?.close()
 }
 async function start(){
  if(linking||remote||!active())return null
  if(session)return session
  error='';linking=true;render()
  let opened
  try{
   opened=getPilot().openWalk({context,provider:service.value,onClose:e=>{
    if(!active()||session!==opened)return
    session=null;linking=busy=false;live?.stop();issue(e.message)
   }})
   session=opened
   const data=await opened.start()
   if(!active()||session!==opened)return null
   visionModels=data.models
   const keep=data.models.some(m=>m.id===selected)?selected:data.selected
   model.replaceChildren(...data.models.map(m=>new Option(m.name,m.id,false,m.id===keep)))
   selected=model.value
   linking=false;render()
   return opened
  }catch(e){
   if(active()&&(!opened||session===opened)){disconnect();issue(e.message)}
   return null
  }
 }
 async function submit(e){
  e.preventDefault()
  const text=input.value.trim(),turn=epoch
  if(!active()||!text||remote||linking||voice.listening||busy||live?.active)return
  voice.stopSpeech()
  const turnView=dictatedShot||freezeView();dictatedShot=null
  const current=session||await start()
  if(!current||current!==session||turn!==epoch||!active()||text!==input.value.trim()||voice.listening)return
  busy=true;error=reply='';input.value=''
  const packet=showQuestion(text,turnView)
  try{
   const response=await current.ask(text,model.value,delta=>{
    if(!active()||session!==current)return
    showMarkdown(answer,delta)
    conversation.scrollTop=conversation.scrollHeight
   },packet)
   if(!active()||session!==current)return
   if(!response)throw Error('El asistente no devolvió texto.')
   showMarkdown(answer,response)
   reply=answer.innerText||answer.textContent
   busy=false;render()
   if(!muted&&voice.canSpeak&&!document.hidden)voice.speak(reply)
   if(!voice.speaking)input.focus({preventScroll:true})
  }catch(e){
   if(!active()||turn!==epoch||session!==current&&session!==null)return
   if(!input.value)input.value=text
   busy=false;issue(e.message)
  }
 }
 async function spokenQuestion(text,signal,turnView){
  if(!active()||remote||!session||busy||linking||signal.aborted)throw Error('Conecta el guía local para conversar.')
  const current=session
  busy=true;error=reply=''
  const packet=showQuestion(text,turnView)
  const interrupt=()=>current.stop?.()
  signal.addEventListener('abort',interrupt,{once:true})
  try{
   const response=await current.ask(text,model.value,delta=>{
    if(signal.aborted||session!==current)return
    showMarkdown(answer,delta)
    conversation.scrollTop=conversation.scrollHeight
   },packet)
   if(session!==current||signal.aborted)return ''
   showMarkdown(answer,response)
   reply=answer.innerText||answer.textContent
   return reply
  }finally{signal.removeEventListener('abort',interrupt);if(current===session){busy=false;render()}}
 }
 function minimize(){
  if(!live?.active)return close()
  minimized=true;panel.hidden=true;toggle.setAttribute('aria-expanded','false')
  hud.focus({preventScroll:true})
 }
 function open(){
  if(disposed||hud.hidden)return
  if(!panel.hidden){if(!remote)input.focus({preventScroll:true});return}
  minimized=false
  resetKeys()
  remote=!getPilot()?.local
  if(!remote&&!session&&!linking){
   service.value=getPilot()?.provider?.()||'codex'
   getPilot()?.showOptions?.(service)
  }
  panel.hidden=false;toggle.setAttribute('aria-expanded','true')
  by('Remote').hidden=!remote;by('Local').hidden=remote
  error=''
  if(remote){by('Close').focus({preventScroll:true});return}
  if(voice.canDictate&&!live)live=mountConversation({button:by('Live'),indicatorRoot:hud,icon,speaker:voice,
   ask:spokenQuestion,capture:freezeView,muted:()=>muted,connect:()=>{error='';return start()},canStart:()=>!busy&&!linking&&!voice.listening,
   report:msg=>{if(minimized)open();issue(msg)},change:render})
  by('Notice').textContent=[
   voice.canDictate?'Dictado en tu PC. En conversación cada frase se envía al hacer una pausa. Puedes caminar con el panel oculto.':'Abre el enlace local en Edge o Chrome para usar el micrófono.',
   voice.canSpeak?'':'Lectura en voz alta no disponible.',
   'Tu asistente recibe la pregunta, datos de la escena y, si está marcada, la vista 3D.'
  ].filter(Boolean).map(visitText).join(' ')
  render()
  input.focus({preventScroll:true})
 }
 function close(){
  if(!active())return
  epoch++;minimized=false;dictatedShot=null
  live?.stop()
  panel.hidden=true;toggle.setAttribute('aria-expanded','false')
  voice.stop();disconnect()
  resetKeys()
  if(hud.contains(document.activeElement)||document.activeElement===document.body)hud.focus({preventScroll:true})
 }
 const watch={capture:true,signal:events.signal}
 window.addEventListener('keydown',e=>{
  if(!panel.hidden&&e.key==='Escape'&&!e.isComposing){
   e.preventDefault();e.stopImmediatePropagation();close()
  }
 },watch)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close()},watch)
 window.addEventListener('pagehide',close,watch)
 window.addEventListener('blur',()=>{if(active()&&voice.recorder.state!=='requesting')voice.stop()},watch)
 document.addEventListener('pointerdown',e=>{
  if(!panel.hidden&&!panel.contains(e.target)&&!toggle.contains(e.target)&&!live?.badge.contains(e.target))minimize()
 },watch)
 toggle.onclick=()=>!panel.hidden?minimize():open()
 by('Close').onclick=close
 connect.onclick=start
 model.onchange=()=>{selected=model.value}
 input.oninput=()=>{dictatedShot=null;render()}
 const form=panel.querySelector('form')
 form.onsubmit=submit
 input.onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){
   e.preventDefault()
   if(!e.repeat&&!by('Send').disabled)form.requestSubmit()
  }
 }
 button.onclick=e=>{
  if(!e.isTrusted||!active()||remote||busy||document.hidden)return
  if(voice.listening){voice.stopMic();input.focus({preventScroll:true});return}
  if(input.value.length>=1600){issue('La pregunta ya ocupa los 1600 caracteres.');return}
  error=''
  submittedVoice=false;dictatedShot=null
  beforeDraft=input.value.trimEnd()
  if(beforeDraft)beforeDraft+=' '
  voice.dictate()
 }
 by('Stop').onclick=()=>{
  voice.stopSpeech()
  if(busy){epoch++;disconnect();input.value=question.firstChild?.textContent||'';error='Consulta detenida. Puedes volver a conectar.'}
  render()
 }
 mute.onclick=()=>{muted=!muted;if(muted)voice.stopSpeech();render()}
 by('Repeat').onclick=()=>{
  if(!active()||remote||!reply||voice.listening)return
  muted=false;error='';voice.speak(reply);render()
 }
 return {open,close,minimize,get active(){return active()},dispose(){
  close();live?.dispose();disposed=true;events.abort()
  panel.remove();toggle.remove()
 }}
}
