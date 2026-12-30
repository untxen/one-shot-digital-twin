import {inEnglish,visitorName,visitLocale} from './language.js'

// Room messages are short-lived. The server binds an outgoing message to
// the peer session visible when Enter was pressed, even across a retry.
const maxLength=280,maxRecords=40,maxAge=300000
const clean=s=>s.normalize('NFC').trim()
const invalid=/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/u
export function chatText(raw){
 if(typeof raw!=='string'||invalid.test(raw))return ''
 const text=clean(raw)
 return !text||[...text].length>maxLength||/^[\p{Cf}\s]*$/u.test(text)?'':text
}
export function createVisitChat({bar,hud,icon,resetKeys}){
 const stamp=new Intl.DateTimeFormat(visitLocale(),{hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
 const button=bar.querySelector('#visitChatButton'),badge=bar.querySelector('#visitUnread')
 const panel=document.createElement('form')
 panel.id='visitChat';panel.hidden=true;panel.autocomplete='off'
 panel.setAttribute('aria-label','Chat de la visita')
 panel.innerHTML=`<div class="visitChatHead">
  ${icon('MessageSquare',16)}<strong>Chat</strong><bdi id="visitChatWith" translate="no"></bdi>
  <button type="button" id="visitChatClose" title="Cerrar chat (Esc)" aria-label="Cerrar chat">${icon('X')}</button>
 </div>
 <div id="visitChatLog" role="log" aria-live="polite" aria-label="Mensajes de la visita" tabindex="0"></div>
 <div id="visitChatEmpty"></div>
 <button type="button" id="visitChatJump" aria-label="Ir a los últimos mensajes" hidden>${icon('ChevronDown',14)} Últimos mensajes</button>
 <div class="visitChatComposer">
  <input id="visitChatInput" type="text" dir="auto" aria-label="Mensaje de chat" enterkeyhint="send" autocomplete="off" maxlength="560" placeholder="Escribe un mensaje…">
  <button type="submit" id="visitChatSend" aria-label="Enviar mensaje" title="Enviar (Enter)" disabled>${icon('Send',16)}</button>
 </div>
 <div class="visitChatBottom"><span id="visitChatInfo" role="status"></span><span id="visitChatLength"></span></div>`
 hud.append(panel)
 const el=k=>panel.querySelector('#visitChat'+k)
 const field=el('Input'),info=el('Info'),log=el('Log'),empty=el('Empty'),jump=el('Jump'),send=el('Send'),count=el('Length'),name=el('With')
 let session=null,since=0,unread=0,retry=0,error='',closed=false
 const records=[],queue=[]
 const viewport=globalThis.visualViewport
 function fitKeyboard(){
  if(!viewport||panel.hidden)return
  const inset=Math.max(0,innerHeight-viewport.height-viewport.offsetTop)
  panel.classList.toggle('keyboard',inset>110&&viewport.scale===1)
  panel.style.setProperty('--chat-inset',inset+'px')
  panel.style.setProperty('--chat-height',viewport.height+'px')
 }
 function readCount(n){
  unread=n
  badge.hidden=n===0;badge.textContent=n?String(n):''
  const message=inEnglish()?(n===1?' unread message':' unread messages'):(n===1?' mensaje sin leer':' mensajes sin leer')
  button.title=n?'Chat · '+n+message:'Chat (T o Enter)'
  button.setAttribute('aria-label',n?button.title:'Chat')
 }
 function editor(){
  const raw=field.value||'',length=[...clean(raw)].length,ok=!!chatText(raw)
  count.textContent=length>210?length+'/'+maxLength:''
  count.classList.toggle('over',length>maxLength)
  field.readOnly=session===null
  field.placeholder=session===null?'A la espera del otro visitante…':'Escribe un mensaje…'
  send.disabled=session===null||!ok||queue.length>=4
  let text='Hasta 40 mensajes · se borran a los 5 min'
  if(session===null)text='El chat se activa al entrar otra persona.'
  else if(length&&!ok)text=length>maxLength?'Máximo de 280 caracteres.':'Usa texto en una sola línea.'
  else if(error)text=error
  else if(queue.length)text=retry>performance.now()?'Espera breve para el próximo envío…':'Enviando…'
  if(info.textContent!==text)info.textContent=text
 }
 function placeholder(){
  empty.hidden=records.length>0
  empty.textContent=session===null?'Comparte la invitación para conversar aquí.':'Solo tú y el otro visitante veis estos mensajes. Se borran al salir cualquiera de los dos.'
 }
 function latest(){
  log.scrollTop=log.scrollHeight
  jump.hidden=true
  readCount(0)
 }
 function bottom(){return log.scrollHeight-log.scrollTop-log.clientHeight<30}
 function open(){
  if(closed)return
  resetKeys?.()
  if(panel.hidden){
   panel.hidden=false;button.setAttribute('aria-expanded','true')
   viewport?.addEventListener('resize',fitKeyboard)
   viewport?.addEventListener('scroll',fitKeyboard)
   fitKeyboard()
   latest()
  }
  editor();field.focus({preventScroll:true})
 }
 function hide(){
  if(panel.hidden)return
  panel.hidden=true
  viewport?.removeEventListener('resize',fitKeyboard)
  viewport?.removeEventListener('scroll',fitKeyboard)
  button.setAttribute('aria-expanded','false')
  hud.focus({preventScroll:true})
 }
 function wipe(){
  records.length=0;queue.length=0;since=retry=0;error=''
  field.value='';log.textContent='';name.textContent=''
  readCount(0);jump.hidden=true
 }
 function add(item,slot,now){
  if(!Number.isSafeInteger(item?.seq)||item.seq<=since)return
  since=item.seq
  const text=chatText(item.text),age=Number(item.age)*1000
  if(!text||![1,2].includes(item.slot)||!Number.isFinite(age)||age<0||age>=maxAge)return
  const own=item.slot===slot,auto=own||bottom()
  const row=document.createElement('div')
  row.className=own?'visitChatRow mine':'visitChatRow'
  const who=document.createElement('bdi'),time=document.createElement('time'),body=document.createElement('div')
  row.setAttribute('translate','no')
  const alias=visitorName(chatText(item.name),item.slot)
  who.textContent=own?alias+(inEnglish()?' · you':' · tú'):alias
  time.textContent=stamp.format(new Date(Date.now()-age))
  body.dir='auto';body.textContent=text
  row.append(who,time,body)
  log.append(row);records.push({row,expires:now+maxAge-age})
  if(!own&&(panel.hidden||!auto))readCount(Math.min(maxRecords,unread+1))
  if(!panel.hidden){if(auto)latest();else jump.hidden=false}
 }
 function receive(data){
  if(closed)return
  const now=performance.now(),next=data.peer?.session
  const target=Number.isSafeInteger(next)&&next>0?next:null
  if(target!==session){
   // Also erase unsent drafts. A replacement visitor must never inherit
   // messages or typed text intended for somebody else.
   const replaced=session!==null
   wipe();session=target
   if(replaced&&!panel.hidden)hide()
   placeholder();editor()
  }
  if(session===null)return
  const display=visitorName(chatText(data.peer.name),data.peer.slot)
  if(name.textContent!==display)name.textContent=display
  const ack=data.chatAck
  if(ack&&queue.length&&ack.id===queue[0].id){
   if(ack.status==='limited')retry=now+1050
   else{
    queue.shift();retry=0
    if(ack.status==='alone'||ack.status==='changed'){
     wipe();session=null;placeholder()
    }else if(ack.status!=='ok')error='No se pudo enviar el mensaje.'
   }
   editor()
  }
  if(session===null)return
  const incoming=Array.isArray(data.messages)?data.messages:[]
  for(const item of incoming)add(item,data.slot,now)
  let expired=0
  while(records.length&&(records[0].expires<=now||records.length>maxRecords)){
   records.shift().row.remove();expired++
  }
  if(expired&&unread>records.length)readCount(records.length)
  if(expired||incoming.length)placeholder()
 }
 function sendPose(){
  if(closed||session===null)return {}
  if(queue.length&&performance.now()>=retry)return {since,chat:queue[0]}
  return {since}
 }
 function close(){
  if(!panel.hidden)hide()
  closed=true;session=null;wipe();panel.remove()
 }
 panel.onsubmit=e=>{
  e.preventDefault()
  if(closed||session===null||queue.length>=4)return
  const text=chatText(field.value)
  if(!text){editor();return}
  queue.push({id:crypto.randomUUID(),session,text})
  error='';field.value='';editor();latest();field.focus({preventScroll:true})
 }
 panel.onkeydown=e=>{
  if(e.key==='Escape'&&!e.isComposing){
   e.preventDefault();e.stopPropagation();hide()
  }
 }
 field.oninput=()=>{error='';editor()}
 log.onscroll=()=>{if(!panel.hidden&&bottom()){jump.hidden=true;if(unread)readCount(0)}}
 button.onclick=()=>panel.hidden?open():hide()
 el('Close').onclick=hide
 jump.onclick=()=>{latest();field.focus({preventScroll:true})}
 readCount(0);placeholder();editor()
 return {open,hide,send:sendPose,receive,close,get session(){return session}}
}
