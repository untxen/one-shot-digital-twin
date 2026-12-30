import {localDictation,transcribe} from './dictate.js'
import {speechGate} from './speech-gate.js'

// One permission grant, one input stream. Ending a phrase never tears down
// the capture graph. Keep cancellation of the mic, decoder and AI independent.
export function voiceLoop({env=globalThis,ask,speaker,muted=()=>false,onChange=()=>{},onError=()=>{},onLevel=()=>{},decode=transcribe,capture=()=>null}){
 let epoch=0,turn=0,current=null,reading=false,hearing=false,stt=false,job,active=false
 let audio=[],words=[],last='',spokenAt=0
 const state=()=>!active?'Apagado':mic.state==='requesting'?'Permiso de micrófono…':hearing?'Te escucho':stt?'Transcribiendo…':current?'Consultando al Copilot…':speaker.speaking?'Respondiendo…':'Escuchando'
 function update(){onChange(state())}
 function halt(){
  if(!active)return
  epoch++;turn++;active=stt=reading=hearing=false
  current?.abort();current=null;job?.abort();job=null
  last='';spokenAt=0
  mic.cancel();speaker.stopSpeech();detector.reset()
  for(const a of audio)a.pcm.fill(0)
  audio=[];words=[];update()
 }
 function fail(message){halt();onError(message)}
 const simplify=text=>text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/[^\p{L}\d]+/gu,' ').trim()
 async function respond(){
  if(!active||!words.length||current||stt||hearing)return
  const packet=words.splice(0),prompt=packet.map(p=>p.text).join(' ').slice(0,1600)
  const id=epoch,phrase=turn,controller=current=new AbortController()
  update()
  try{
   const text=await ask(prompt,controller.signal,packet.at(-1).snapshot)
   if(epoch!==id||controller.signal.aborted||turn!==phrase||!text||hearing||muted())return
   if(speaker.canSpeak){
    last=simplify(text);spokenAt=Date.now();speaker.speak(text)
   }
  }catch(e){if(epoch===id&&!controller.signal.aborted)fail(e.message)}
  finally{if(controller===current){current=null;update();respond()}}
 }
 async function drain(){
  if(reading||!active||!audio.length)return
  const id=epoch
  reading=stt=true;update()
  try{
   while(audio.length&&active&&epoch===id){
    const {pcm:block,snapshot}=audio.shift(),controller=job=new AbortController()
    const timer=setTimeout(()=>controller.abort(),48000)
    let result
    try{result=await decode(block,controller.signal,env)}
    finally{clearTimeout(timer);block.fill(0)}
    if(epoch!==id)return
    if(result.error){
     if(result.status===422)continue
     return fail(result.error)
    }
    const normalized=simplify(result.text)
    if(!normalized||/^(musica|ruido|silencio|subtitulos|gracias por ver el video|aplausos|music|noise|silence|subtitles|thanks for watching|applause)$/.test(normalized))continue
    if(/^(?:copilot )?(deja de escuchar|apaga el microfono|terminar conversacion|termina la conversacion|para la conversacion|stop listening|turn off (?:the )?mic(?:rophone)?|(?:end|stop) (?:the )?conversation)$/.test(normalized)){halt();return}
    if(normalized.length>11&&Date.now()-spokenAt<30000&&last.includes(normalized))continue
    words.push({text:result.text,snapshot})
   }
  }catch(e){if(id===epoch)fail('Se interrumpió el dictado local. Comprueba el servidor y vuelve a activar la conversación.')}
  finally{if(epoch===id){job=null;reading=stt=false;update();respond()}}
 }
 const detector=speechGate({
  onStart(){
   if(!active)return
   turn++;hearing=true
   speaker.stopSpeech()
   current?.abort()
   update()
  },
  onEnd(pcm){
   if(!active)return
   hearing=false
   if(pcm?.length){
    if(audio.length>=3)return fail('Hay varias frases pendientes. Se ha apagado el micrófono para evitar enviar preguntas con retraso.')
    audio.push({pcm:pcm.slice(),snapshot:capture()})
    drain()
   }
   update();respond()
  },
  onLevel
 })
 const mic=localDictation({env,onDraft(){},onError:fail,onChange:update,onBlock(bytes){
  if(active)detector.push(bytes,{speaking:speaker.speaking})
 }})
 async function start(){
  if(active)return
  if(!mic.available)return onError('Usa el editor local en Chrome o Edge y permite el micrófono.')
  epoch++;active=true;detector.reset();speaker.stopSpeech()
  await mic.start()
  update()
 }
 return {get active(){return active},get state(){return state()},get recording(){return mic.state==='recording'},start,stop:halt}
}

export function mountConversation({button,indicatorRoot,icon,speaker,ask,capture,muted,connect,report,change,canStart=()=>true}){
 const controller=new AbortController(),signal=controller.signal
 const badge=document.createElement('button')
 badge.hidden=true;badge.type='button';badge.className='liveMic'
 badge.title='Apagar el micrófono · Mayús + V'
 badge.setAttribute('aria-label','Detener conversación y apagar el micrófono')
 badge.innerHTML=icon('Mic',14)+'<span></span><i></i>'+icon('Square',12)
 indicatorRoot.append(badge)
 let label='',connection,attempt=0
 const loop=voiceLoop({speaker,muted,capture,ask:async(text,signal,snapshot)=>{
  const ready=await connection
  if(signal.aborted)return ''
  if(!ready)throw Error('Comprueba la conexión del Copilot local.')
  return ask(text,signal,snapshot)
 },onError:report,onLevel:v=>badge.style.setProperty('--level',String(v)),
  onChange(next){
   label=next;sync()
   change()
  }})
 function sync(){
  const live=loop.active
  badge.hidden=!live
  badge.querySelector('span').textContent=live?loop.state:label
  button.setAttribute('aria-pressed',String(live))
  button.innerHTML=icon(live?'Square':'AudioLines',15)+(live?' Detener conversación':' Conversación continua')
 }
 function stop(){attempt++;loop.stop()}
 button.onclick=async e=>{
  if(!e.isTrusted||document.hidden)return
  if(loop.active)return stop()
  if(!canStart())return
  const id=++attempt,opened=loop.start()
  if(!loop.active)return
  try{
   connection=Promise.resolve(connect())
   const ready=await connection
   await opened
   if(id===attempt&&!ready&&loop.active)stop()
  }catch(e){if(id===attempt){stop();report(e.message)}}
 }
 badge.onclick=stop
 window.addEventListener('keydown',e=>{
  if(loop.active&&e.shiftKey&&e.code==='KeyV'&&!e.repeat){
   e.stopImmediatePropagation();e.preventDefault();stop()
  }
 },{capture:true,signal})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()},{signal})
 window.addEventListener('pagehide',stop,{signal})
 // The modal can prevent clicks on the page behind it. Move the stop control
 // into the top dialog until it closes, keeping the mic visible and reachable.
 const observer=new MutationObserver(()=>{
  const parent=[...document.querySelectorAll('dialog[open]')].at(-1)||indicatorRoot
  if(badge.parentNode!==parent&&(loop.active||badge.parentNode!==indicatorRoot))parent.append(badge)
 })
 observer.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:['open']})
 sync()
 return {get active(){return loop.active},sync,stop,badge,dispose(){stop();controller.abort();observer.disconnect();badge.remove()}}
}
