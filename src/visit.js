import {visitorAvatar,visitorColors} from './avatar.js'
import {Raycaster,Vector3} from 'three'
import {createVoice} from './voice.js'
import {createVisitChat} from './visit-chat.js'

// One clock and one articulated peer, both local to a dedicated walk tab.
// Never forward the invitation to a different endpoint, a query parameter
// or the document. Display names remain text and are not account identities.
const rate=.024,period=1200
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
 return p&&[p.x,p.y,p.yaw,p.pitch].every(Number.isFinite)&&Math.abs(p.x)<15&&Math.abs(p.y)<10&&Math.abs(p.pitch)<=83&&Math.abs(p.yaw)<=360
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
 return (p,now)=>{
  const c=view.camera
  if(!p||!c){label.hidden=true;return}
  point.set(p.x,p.y,1.851)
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
 let disposed=false,joined=false,invite='',timer,request,slot=0,avatar,peerWave=null,localWave=0,waveAt=-Infinity
 let expiry=Infinity,firstError=0,disconnect=0,lastWave=-Infinity,hideEvent,wasHere=false
 let localName='',otherName=''
 const bar=document.createElement('div')
 bar.id='walkRoom';bar.className='walkBar'
 bar.innerHTML=`<span id="visitState" role="status">Conectando…</span><span id="visitRemaining" title="Tiempo de la invitación"></span>
 <button id="visitWave" title="Saludar al otro visitante (H)" aria-label="Saludar" disabled>${icon('Hand')}<span>Saludar</span></button>
 <button id="visitChatButton" title="Chat (T o Enter)" aria-label="Chat" aria-controls="visitChat" aria-expanded="false">${icon('MessageSquare')}<span>Chat</span><b id="visitUnread" hidden></b></button>
 <button id="visitCopy" aria-label="Copiar invitación" title="Copiar invitación" disabled>${icon('Link')}<span>Copiar invitación</span></button>`
 const event=document.createElement('div')
 event.id='visitEvent';event.hidden=true;event.setAttribute('role','status')
 const mine=document.createElement('button')
 mine.id='visitIdentity';mine.disabled=true
 mine.setAttribute('aria-label','Cambiar mi nombre')
 mine.innerHTML='<bdi>Visitante</bdi>'+icon('Pencil',13)
 hud.querySelector('#walkTop').prepend(mine)
 const editor=document.createElement('dialog')
 editor.id='visitEditor';editor.setAttribute('aria-label','Nombre de visitante')
 editor.innerHTML=`<label for="visitInput">Tu nombre en la sala</label>
  <input id="visitInput" type="text" autocomplete="off" spellcheck="false" maxlength="96" dir="auto" aria-describedby="visitHelp">
  <small id="visitHelp">El otro visitante verá este nombre sobre tu robot. Admite hasta 28 caracteres. Déjalo vacío para usar el nombre inicial.</small>
  <p role="alert" hidden></p>
  <div><button id="visitCancel">Cancelar</button><button id="visitSave" class="accent">Guardar nombre</button></div>`
 const input=editor.querySelector('#visitInput'),err=editor.querySelector('p')
 const label=document.createElement('div')
 label.id='visitLabel';label.hidden=true
 label.innerHTML='<bdi></bdi><span aria-hidden="true"><i></i><i></i><i></i></span>'
 const projectLabel=nameTag(view,label)
 hud.append(bar,event,editor,label)
 const status=bar.querySelector('#visitState'),remaining=bar.querySelector('#visitRemaining')
 const copy=bar.querySelector('#visitCopy'),greet=bar.querySelector('#visitWave')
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
  const display=localName||'Visitante '+slot
  mine.querySelector('bdi').textContent=display
  mine.style.color=visitorColors[slot-1]
  mine.title='Cambiar mi nombre · '+display
 }
 mine.onclick=()=>{
  if(!joined||disposed)return
  resetKeys?.()
  input.placeholder='Visitante '+slot;input.value=localName;err.hidden=true
  editor.showModal();input.focus();input.select()
 }
 function saveName(){
  const name=visitName(input.value)
  if(name==null){
   err.hidden=false;err.textContent='Usa un máximo de 28 caracteres sin códigos de control.'
   return
  }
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
  tell('Has saludado a '+otherName+'.')
 }
 greet.onclick=wave
 copy.onclick=async()=>{
  if(!invite||disposed)return
  try{
   await navigator.clipboard.writeText(invite)
   tell(invite.startsWith('http://127.0.0.1:')?'Enlace copiado. Funciona solo en este equipo.':'Invitación copiada. Compártela en privado.')
  }catch{tell('No se pudo copiar. Usa el enlace de la consola del anfitrión.')}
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
   try{sessionStorage.setItem(authKey,token);sessionStorage.setItem(idKey,id)}catch{}
   const local=location.origin+'/?walk=1#visit='+token
   invite=local
   if(typeof data.invite==='string'){
    try{
     const u=new URL(data.invite)
     if(u.protocol==='https:'&&u.href===u.origin+'/?walk=1#visit='+token)invite=u.href
    }catch{}
   }
   mine.disabled=copy.disabled=false;joined=true;change()
  }
  if(slot!==data.slot){slot=data.slot;updateName()}
  if(chat.session!==null&&chat.session!==other?.session){
   // Do not continue capturing or playing audio for a new conversational peer.
   voice.listen(false);path.push(null,now)
   if(other)wasHere=false
  }
  chat.receive(data)
  if(avatar&&avatar.slot!==3-slot){avatar.dispose(view.livePass);avatar=null}
  expiry=now+Math.max(0,data.remaining)*1000
  if(other){
   const display=visitName(other.name)||'Visitante '+other.slot
   if(display!==otherName||!wasHere){
    otherName=display;label.querySelector('bdi').textContent=display
    label.style.color=visitorColors[other.slot-1]
   }
   if(!wasHere){
    tell(otherName+' ha entrado. Pulsa H para saludar.')
    peerWave=other.wave;waveAt=-Infinity
   }else if(other.wave!==peerWave){
    peerWave=other.wave;waveAt=now;tell(otherName+' te saluda.')
   }
  }else if(wasHere){
   tell(otherName+' ha salido de la sala.')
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
  const abort=setTimeout(()=>request?.abort(),4000)
  let delay=100
  try{
   const pose=joined?{x,y,yaw,pitch,wave:localWave,name:localName,...voice.send(),...chat.send()}:{join:true}
   if(pose.voice&&chat.session!==null)pose.session=chat.session
   const res=await send(pose,{signal:request.signal})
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
   if(performance.now()-firstError>16000){finish('Se perdió la conexión con la sala.');return}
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
   avatar={slot:3-slot,...visitorAvatar(3-slot,view.software)}
   view.walkRoot.add(avatar.root)
  }
  avatar.pose(p,dt,(now-waveAt)/1000)
  view.invalidate()
 }
 function close(){
  if(disposed)return
  disposed=true
  voice.close();chat.close()
  clearTimeout(timer);clearTimeout(hideEvent);request?.abort()
  if(joined)send({leave:true},{keepalive:true}).catch(()=>{})
  token='';invite='';forget()
  nav.setVisitor(null)
  avatar?.dispose(view.livePass)
  if(editor.open)editor.close()
  event.remove();bar.remove();mine.remove();editor.remove();label.remove();hear.remove();microphone.remove()
 }
 // Start after the controller is reachable, including in an immediate failure.
 queueMicrotask(poll)
 function paint(now){
  projectLabel(nav.visitor,now)
  voice.position(player.pos,nav.visitor)
 }
 return {tick,close,wave,paint,chat:chat.open,frame:()=>clock.frame(performance.now()),get ready(){return joined}}
}
