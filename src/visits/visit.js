import {visitorColors} from './avatar.js'
import {inEnglish,visitorName,visitText} from './language.js'
import {appearance,avatarEditor,avatarForm,eyeHeight,roomAvatar} from './visit-people.js'
import {Raycaster,Vector3} from 'three'
import {createVoice} from './voice.js'
import {createVisitChat} from './visit-chat.js'
import {peerVisit} from './peer-visit.js'
import {factoryRate as rate,factoryPeriod as period} from './peer-state.js'

// One clock and one articulated peer, both local to a dedicated walk tab.
// Never forward the invitation to a different endpoint, a query parameter
// or the document. Display names remain text and are not account identities.
const mod=(n,m)=>(n%m+m)%m
export function visitClock(){
 let offset=null
 function update(frame,send,receive){
  if(![frame,send,receive].every(Number.isFinite)||frame<0||frame>=period)return
  const estimate=frame-(receive-Math.min(500,Math.max(0,receive-send)*.5))*rate
  if(offset==null)offset=estimate
  else{
   const delta=mod(estimate-offset+period/2,period)-period/2
   offset+=Math.abs(delta)>6?delta:delta*.19
  }
 }
 return {update,frame:now=>offset==null?null:mod(now*rate+offset,period)}
}
export function peerTrack(){
 let from,target,start=0,last=0,duration=100
 function sample(now){
  if(!target)return null
  const f=Math.min(1,Math.max(0,(now-start)/duration))
  const lerp=k=>from[k]+(target[k]-from[k])*f
  return {x:lerp('x'),y:lerp('y'),pitch:lerp('pitch'),yaw:from.yaw+f*(mod(target.yaw-from.yaw+180,360)-180)}
 }
 function push(p,now){
  if(!p){from=target=null;return}
  const current=sample(now)
  const jump=!current||Math.hypot(current.x-p.x,current.y-p.y)>1.3||now-last>500
  duration=Math.min(210,Math.max(78,now-last))
  const {x,y,yaw,pitch}=p
  target={x,y,yaw,pitch};from=jump?target:current;start=last=now
 }
 return {sample,push,get target(){return target}}
}
function poseOK(p){
 return p&&[p.x,p.y,p.yaw,p.pitch].every(Number.isFinite)&&p.x>=-14.765&&p.x<=19.765&&Math.abs(p.y)<=9.765&&Math.abs(p.pitch)<=83&&Math.abs(p.yaw)<=360
}
export function visitName(raw){
 if(typeof raw!=='string'||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(raw))return null
 const text=raw.normalize('NFC').trim().replace(/ +/g,' ')
 if([...text].length>28)return null
 return /^\p{Cf}*$/u.test(text)?'':text
}
export function nameTag(view,label){
 // Project the head in CSS pixels. A low-rate visibility ray keeps the DOM
 // tag from floating through an opaque machine or showing behind the camera.
 const point=new Vector3(),ray=new Raycaster(),dir=new Vector3(),solids=[],hits=[]
 let checkAt=0,blocked=false
 view.root?.traverseVisible(o=>{
  if(o.isMesh&&!o.userData.cable&&!o.userData.liquid&&!(o.material?.transparent&&o.material.opacity<.65))solids.push(o)
 })
 return (p,now,tagZ=1.851)=>{
  const c=view.camera
  if(!p||!c){label.hidden=true;return}
  point.set(p.x,p.y,tagZ)
  dir.subVectors(point,c.position)
  point.project(c)
  if(Math.abs(point.x)>.995||point.y>.97||point.y< -1.02||Math.abs(point.z)>1){label.hidden=true;checkAt=0;return}
  if(now>=checkAt){
   checkAt=now+145
   ray.near=.04;ray.far=Math.max(.04,dir.length()-.13)
   ray.set(c.position,dir.normalize());hits.length=0
   for(const o of solids){
    if(!o.visible)continue
    o.raycast(ray,hits)
    if(hits.length)break
   }
   blocked=hits.length>0
  }
  label.hidden=blocked
  if(!blocked){
   label.style.left=((1+point.x)*50).toFixed(3)+'%'
   label.style.top=((1-point.y)*50).toFixed(3)+'%'
  }
 }
}
const authKey='axis.visit.token',idKey='axis.visit.id'
function sessionId(token){
 let id=''
 try{if(sessionStorage.getItem(authKey)===token)id=sessionStorage.getItem(idKey)||''}catch{}
 return /^[\w-]{20,72}$/.test(id)?id:crypto.randomUUID()
}
function forget(){
 try{sessionStorage.removeItem(authKey);sessionStorage.removeItem(idKey)}catch{}
}
const fatal={400:'Datos de visita no válidos.',403:'La invitación no es válida.',409:'La sala ya tiene dos visitantes.',410:'La invitación ha caducado.'}
const formatTime=s=>[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')

export function startVisit({token,view,nav,player,hud,icon,change,finish,resetKeys}){
 const path=peerTrack(),clock=visitClock(),id=sessionId(token)
 const rtc=token.startsWith('p2p:')?peerVisit(token):null
 let disposed=false,joined=false,invite='',timer,request,slot=0,avatar,peerWave=null,localWave=0,waveAt=-Infinity
 let expiry=Infinity,firstError=0,disconnect=0,lastWave=-Infinity,hideEvent,wasHere=false
 let localName='',otherName='',mineLook=appearance(),peerLook=appearance()
 const bar=document.createElement('div')
 bar.id='walkRoom';bar.className='walkBar'
 bar.innerHTML=`<span id="visitState" role="status">Conectando…</span><span id="visitRemaining" title="Tiempo de la invitación"></span>
 <button id="visitWave" title="Saludar al otro visitante (H)" aria-label="Saludar" disabled>${icon('Hand')}<span>Saludar</span></button>
 <button id="visitChatButton" title="Chat (T o Enter)" aria-label="Chat" aria-controls="visitChat" aria-expanded="false">${icon('MessageSquare')}<span>Chat</span><b id="visitUnread" hidden></b></button>
 <button id="visitCopy" aria-label="Copiar invitación" title="Copiar invitación" disabled>${icon('Link')}<span>Copiar invitación</span></button><button id="visitReveal" aria-label="Ver enlace privado" title="Ver enlace privado" disabled>${icon('Eye',15)}</button>`
 const event=document.createElement('div')
 event.id='visitEvent';event.hidden=true;event.setAttribute('role','status')
 const mine=document.createElement('button')
 mine.id='visitIdentity';mine.disabled=true
 mine.setAttribute('aria-label','Cambiar mi nombre y avatar')
 mine.innerHTML='<span id="visitLookIcon"></span><bdi translate="no">'+visitText('Visitante')+'</bdi>'+icon('Pencil',13)
 hud.querySelector('#walkTop').prepend(mine)
 const editor=document.createElement('dialog')
 editor.id='visitEditor';editor.setAttribute('aria-label','Perfil de visitante')
 editor.innerHTML=`<label for="visitInput">Tu nombre en la sala</label>
  <input id="visitInput" type="text" autocomplete="off" spellcheck="false" maxlength="96" dir="auto" aria-describedby="visitHelp">
  <small id="visitHelp">Admite hasta 28 caracteres. Déjalo vacío para usar el nombre inicial.</small>
  ${avatarForm(icon)}
  <p role="alert" hidden></p>
  <div><button id="visitCancel">Cancelar</button><button id="visitSave" class="accent">Guardar perfil</button></div>`
 const looks=avatarEditor(editor)
 const input=editor.querySelector('#visitInput'),err=editor.querySelector('p')
 const label=document.createElement('div')
 label.id='visitLabel';label.hidden=true
 label.innerHTML='<bdi translate="no"></bdi><span aria-hidden="true"><i></i><i></i><i></i></span>'
 const projectLabel=nameTag(view,label)
 hud.append(bar,event,editor,label)
 const status=bar.querySelector('#visitState'),remaining=bar.querySelector('#visitRemaining')
 const copy=bar.querySelector('#visitCopy'),greet=bar.querySelector('#visitWave')
 if(rtc?.host)status.textContent='Creando sala…'
 function tell(message){
  if(disposed)return
  clearTimeout(hideEvent);event.textContent=message;event.hidden=false
  hideEvent=setTimeout(()=>{event.hidden=true},3800)
 }
 const hear=document.createElement('button'),microphone=document.createElement('button')
 hear.id='visitListen';microphone.id='visitMic'
 hear.setAttribute('aria-label','Escuchar')
 microphone.setAttribute('aria-label','Micrófono')
 hud.querySelector('#walkTools').prepend(hear,microphone)
 let audioError=''
 function audioUI(s){
  if(disposed)return
  const active=s.mic||s.pending
  hear.disabled=!s.available||!joined
  hear.title=!s.available?'Audio no disponible':s.listen?'Dejar de escuchar y desconectar el micrófono':'Escuchar sin activar el micrófono'
  hear.setAttribute('aria-pressed',String(s.listen))
  hear.innerHTML=icon(s.listen?'Volume2':'VolumeX')+'<span>'+(s.listen?'Escuchando':'Escuchar')+'</span>'
  microphone.disabled=!active&&(!s.capturable||!wasHere||!joined)
  microphone.title=!s.capturable?'Micrófono no disponible':!wasHere?'Espera al segundo visitante':s.pending?'Cancelar solicitud':s.mic?'Apagar micrófono':'Activar el micrófono y escuchar'
  microphone.classList.toggle('pending',s.pending)
  microphone.setAttribute('aria-pressed',String(s.mic))
  microphone.innerHTML=icon(s.pending?'Loader':s.mic?'Mic':'MicOff')+'<span>'+(s.pending?'Cancelar':s.mic?'En directo':'Micrófono')+'</span>'
  label.classList.toggle('speaking',s.speaking)
  if(s.error&&s.error!==audioError)tell(s.error)
  audioError=s.error
 }
 const voice=createVoice({onState:audioUI})
 const chat=createVisitChat({bar,hud,icon,resetKeys})
 audioUI(voice.state)
 hear.onclick=e=>{
  if(!e.isTrusted||hear.disabled||disposed)return
  voice.listen(!voice.state.listen)
 }
 microphone.onclick=e=>{
  if(!e.isTrusted||microphone.disabled||disposed)return
  const {mic,pending}=voice.state
  voice.mic(!mic&&!pending)
 }
 function updateName(){
  const display=visitorName(localName,slot)
  mine.querySelector('bdi').textContent=display
  mine.style.color=visitorColors[slot-1]
  const sex=mineLook.avatar==='male'?(inEnglish()?'Male':'Hombre'):(inEnglish()?'Female':'Mujer')
  const body=mineLook.avatar==='robot'?'Robot':sex+' · '+mineLook.height+' cm'
  mine.querySelector('#visitLookIcon').innerHTML=icon(mineLook.avatar==='robot'?'Bot':mineLook.avatar==='male'?'Mars':'Venus',16)
  mine.title=visitText('Cambiar mi nombre y avatar')+' · '+display+' · '+body
 }
 mine.onclick=()=>{
  if(!joined||disposed)return
  resetKeys?.()
  input.placeholder=visitorName('',slot);input.value=localName;err.hidden=true
  looks.open(mineLook)
  editor.showModal();input.focus();input.select()
 }
 function saveName(){
  const name=visitName(input.value)
  if(name==null){
   err.hidden=false;err.textContent='Usa un máximo de 28 caracteres sin códigos de control.'
   return
  }
  const profile=looks.read()
  if(eyeHeight(profile)!==eyeHeight(mineLook)){
   player.setEyeHeight(eyeHeight(profile));change()
  }
  mineLook=profile
  localName=name;updateName();editor.close();hud.focus({preventScroll:true})
 }
 editor.querySelector('#visitCancel').onclick=()=>editor.close()
 editor.querySelector('#visitSave').onclick=saveName
 input.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();saveName()}
 }
 function wave(){
  if(!joined||!wasHere||disposed||performance.now()-lastWave<1850)return
  localWave=(localWave+1)>>>0;lastWave=performance.now()
  tell((inEnglish()?'You waved to ':'Has saludado a ')+otherName+'.')
 }
 greet.onclick=wave
 const reveal=bar.querySelector('#visitReveal')
 reveal.onclick=e=>{if(e.isTrusted&&invite&&!disposed)showLink()}
 copy.onclick=async e=>{
  if(!e.isTrusted||!invite||disposed)return
  try{
   await navigator.clipboard.writeText(invite)
   tell(invite.startsWith('http://127.0.0.1:')?'Enlace copiado. Funciona solo en este equipo.':'Invitación copiada. Compártela en privado.')
  }catch{showLink()}
 }
 function showLink(){
   if(disposed||!invite)return
   resetKeys?.()
   const dialog=document.createElement('dialog')
   const field=document.createElement('input'),done=document.createElement('button')
   field.readOnly=true;field.value=invite;field.style.width='min(64vw,490px)'
   field.setAttribute('aria-label','Enlace privado de la visita')
   done.textContent='Cerrar';done.onclick=()=>dialog.close()
   dialog.append('Copia este enlace y envíalo en privado.',document.createElement('br'),field,done)
   dialog.onclose=()=>{field.value='';dialog.remove();hud.focus({preventScroll:true})}
   bar.append(dialog);dialog.showModal();field.focus();field.select()
 }
 function accept(data,now){
  if(![1,2].includes(data?.slot)||!Number.isFinite(data.remaining)||!Number.isFinite(data.frame)||data.frame<0||data.frame>=period)throw Error('Datos inesperados')
  const other=data.peer
  if(other&&(!poseOK(other)||other.slot!==3-data.slot||!Number.isFinite(other.age)||!Number.isInteger(other.wave)))throw Error('Participante no válido')
  if(!joined){
   if(!poseOK(data.self))throw Error('Sin posición inicial')
   const pos={...data.self}
   if(nav.recover(pos))player.place(pos)
   localWave=pos.wave>>>0
   localName=pos.name==='Visitante '+data.slot?'':visitName(pos.name)||''
   mineLook=appearance(pos)
   player.setEyeHeight(eyeHeight(mineLook))
   if(!rtc?.host)try{sessionStorage.setItem(authKey,token);sessionStorage.setItem(idKey,id)}catch{}
   invite=rtc?rtc.invite:location.origin+'/?walk=1#visit='+token
   if(!rtc&&typeof data.invite==='string'){
    try{
     const u=new URL(data.invite)
     if(u.protocol==='https:'&&u.href===u.origin+'/?walk=1#visit='+token)invite=u.href
    }catch{}
   }
   mine.disabled=copy.disabled=reveal.disabled=false;joined=true;change()
   if(!other)tell(rtc?.host?'Sala lista. Copia la invitación y mantén abierta esta pestaña.':'Pulsa el lápiz junto a tu nombre para elegir tu avatar y su altura.')
  }
  if(slot!==data.slot){slot=data.slot;updateName()}
  if(chat.session!==null&&chat.session!==other?.session){
   // Do not continue capturing or playing audio for a new conversational peer.
   voice.listen(false);path.push(null,now)
   if(other)wasHere=false
  }
  chat.receive(data)
  if(avatar&&(!other||!wasHere||avatar.slot!==3-slot)){avatar.dispose(view.livePass);avatar=null}
  expiry=now+Math.max(0,data.remaining)*1000
  if(other){
   peerLook=appearance(other)
   avatar?.change(peerLook)
   const display=visitorName(visitName(other.name),other.slot)
   if(display!==otherName||!wasHere){
    otherName=display;label.querySelector('bdi').textContent=display
    label.style.color=visitorColors[other.slot-1]
   }
   if(!wasHere){
    tell(otherName+(inEnglish()?' joined. Press H to wave.':' ha entrado. Pulsa H para saludar.'))
    peerWave=other.wave;waveAt=-Infinity
   }else if(other.wave!==peerWave){
    peerWave=other.wave;waveAt=now;tell(otherName+(inEnglish()?' waves to you.':' te saluda.'))
   }
  }else if(wasHere){
   tell(otherName+(inEnglish()?' left the room.':' ha salido de la sala.'))
   otherName='';label.hidden=true;label.querySelector('bdi').textContent=''
  }
  const changed=wasHere!==!!other
  wasHere=!!other
  label.classList.toggle('listening',!!other?.voice)
  if(changed||data.self)audioUI(voice.state)
  try{voice.receive(data)}catch{
   voice.listen(false);tell('La voz se ha desconectado. Puedes volver a pulsar Escuchar.')
  }
  path.push(other,now)
  const text=other?'2/2':'1/2'
  if(status.textContent!==text)status.textContent=text
  status.style.color=visitorColors[slot-1]
  status.title=other?'Sala completa':'Esperando a la segunda persona'
  firstError=0;disconnect=0
 }
 const send=(params,extra)=>fetch('/visit',{
  method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'same-origin',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({id,...params}),...extra
 })
 async function poll(){
  if(disposed)return
  const start=performance.now(),{x,y,yaw,pitch}=player.pos
  request=new AbortController()
  const abort=setTimeout(()=>request?.abort(),rtc&&!joined?14000:4000)
  let delay=100
  try{
   const pose=joined?{x,y,yaw,pitch,wave:localWave,name:localName,...mineLook,...voice.send(),...chat.send()}:{join:true}
   if(pose.voice&&chat.session!==null)pose.session=chat.session
   const res=await (rtc?rtc.exchange(pose,{signal:request.signal}):send(pose,{signal:request.signal}))
   if(disposed)return
   if(fatal[res.status]){finish(fatal[res.status]);return}
   if(!res.ok)throw Error('Sala no disponible')
   const data=await res.json(),now=performance.now()
   if(disposed)return
   accept(data,now);clock.update(data.frame,start,now)
  }catch{
   if(disposed)return
   if(voice.state.mic||voice.state.pending)voice.mic(false)
   firstError||=performance.now()
   if(performance.now()-firstError>16000){
    finish(rtc?'No se pudo conectar por WebRTC. Comprueba si la sala sigue abierta, revisa tu conexión o prueba otra red.':'Se perdió la conexión con la sala.')
    return
   }
   status.textContent='Reconectando…';status.style.color='#ffc18f';delay=1400
   disconnect++
  }finally{clearTimeout(abort);request=null}
  if(!disposed)timer=setTimeout(poll,Math.max(10,delay-(performance.now()-start)))
 }
 function tick(dt,now){
  const seconds=Math.max(0,Math.ceil((expiry-now)/1000))
  if(seconds===0){finish('La invitación ha caducado.');return}
  if(Number.isFinite(seconds)){
   const txt=formatTime(seconds)
   if(remaining.textContent!==txt)remaining.textContent=txt
   remaining.classList.toggle('soon',seconds<120)
  }
  greet.disabled=!wasHere||now-lastWave<1850||disconnect>0
  const p=path.sample(now)
  nav.setVisitor(p,path.target)
  if(!p){if(avatar)avatar.root.visible=false;return}
  if(!avatar){
   avatar=roomAvatar(3-slot,view,tell)
   avatar.change(peerLook)
   view.walkRoot.add(avatar.root)
  }
  p.z=eyeHeight(peerLook)
  avatar.pose(p,dt,(now-waveAt)/1000)
  view.invalidate()
 }
 function close(){
  if(disposed)return
  disposed=true
  voice.close();chat.close()
  clearTimeout(timer);clearTimeout(hideEvent);request?.abort()
  if(rtc){window.removeEventListener('pagehide',rtc.close);rtc.close()}
  else if(joined)send({leave:true},{keepalive:true}).catch(()=>{})
  token='';invite='';forget()
  nav.setVisitor(null)
  avatar?.dispose(view.livePass)
  if(editor.open)editor.close()
  event.remove();bar.remove();mine.remove();editor.remove();label.remove();hear.remove();microphone.remove()
 }
 // Start after the controller is reachable, including in an immediate failure.
 if(rtc)window.addEventListener('pagehide',rtc.close,{once:true})
 queueMicrotask(poll)
 function paint(now){
  projectLabel(nav.visitor,now,avatar?.tagZ)
  voice.position(player.pos,nav.visitor)
 }
 return {tick,close,wave,paint,chat:chat.open,hideChat:chat.hide,frame:()=>clock.frame(performance.now()),get ready(){return joined}}
}
