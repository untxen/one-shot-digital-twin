import {guestRoomURL,openHostRoom} from './peer-visit.js'
import {inEnglish,visitText} from './language.js'

export function mountShare({icon,button}){
 const local=location.hostname==='127.0.0.1'&&location.protocol==='http:'
 const box=document.createElement('dialog')
 box.id='sharePanel';box.setAttribute('aria-labelledby','shareHeading')
 box.innerHTML=`<div class="svTitle">${icon('UsersRound',20)}<h2 id="shareHeading">Compartir visita</h2><button aria-label="Cerrar" id="svClose">${icon('X',17)}</button></div>
 <div class="svBanner"><div><strong>Nova Cola</strong><span>2 personas &nbsp;·&nbsp; Hasta 2 h</span></div></div>
 <div class="svBody"><h3>Invita a alguien a la fábrica</h3>
 <p>Tu pestaña aloja la visita. Déjala abierta y pulsa <b>Copiar invitación</b> en el paseo para enviar el enlace en privado.</p>
 <button type="button" class="btn accent" id="svHost">${icon('Users',16)} Crear visita</button>
 <small>WebRTC usa PeerJS para conectar los dos navegadores. Compartís la fábrica de demostración, sin acceso al editor ni a tus archivos.</small>
 <form><label for="svInvite">¿Te han invitado?</label>
 <div class="svLink"><input type="password" id="svInvite" autocomplete="off" spellcheck="false" maxlength="850" placeholder="Pega el enlace de la visita" required>
 <button class="btn muted" type="submit">${icon('ArrowUpRight',15)} Unirme</button></div></form>
 <details ${local?'':'hidden'}><summary>Conexión alternativa con Cloudflare</summary>
 <p>Si tu red impide la conexión directa, abre un servidor de visitas en este PC. Cloudflare crea una dirección pública temporal y transporta los datos de la sala. Solo entra quien tenga la invitación.</p>
 <button class="btn muted" id="svTunnel" type="button">${icon('Network',15)} Crear con Cloudflare</button>
 <section hidden id="svRoom"><div><a id="svEnter" target="_blank" rel="noopener noreferrer">Abrir mi visita ↗</a><button type="button" class="btn muted" id="svCopy">Copiar invitación</button></div>
 <input id="svManual" aria-label="Enlace privado de la sala" readonly hidden>
 <button type="button" id="svEnd">${icon('Square',13)} Cerrar servidor</button></section>
 </details><output role="status"></output></div>`
 document.body.append(box)
 const el=id=>box.querySelector('#sv'+id),status=box.querySelector('output'),alternate=box.querySelector('details')
 const ticket='axis.cloud.owner'
 let owner='',busy=false,invite='',timer
 const say=message=>{status.textContent=message}
 function show(){
  say('');box.showModal()
  if(local&&owner)refresh('status')
 }
 el('Close').onclick=()=>box.close()
 button.onclick=show
 box.onclose=()=>{el('Invite').value='';el('Manual').hidden=true;el('Manual').value='';clearTimeout(timer)}
 box.onkeydown=e=>e.stopPropagation()
 el('Host').onclick=e=>{
  if(!e.isTrusted)return
  try{openHostRoom();say('Visita abierta en otra pestaña. Vuelve a ella para copiar la invitación.')}
  catch(err){say(err.message)}
 }
 box.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  const input=el('Invite')
  try{
   const url=guestRoomURL(input.value)
   const tab=window.open('about:blank','_blank')
   if(!tab)throw Error('Permite abrir la visita en una nueva pestaña.')
   tab.opener=null;tab.location.replace(url)
   input.value='';box.close()
  }catch(err){
   say(visitText(err.message)+' '+visitText('Si usas un enlace de Cloudflare, ábrelo directamente en el navegador.'))
   input.focus();input.select()
  }
 }
 if(!local)return show
 try{owner=sessionStorage.getItem(ticket)||''}catch{}
 async function refresh(action){
  if(busy)return
  if(!owner){
   if(action!=='start')return
   owner=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')
   try{sessionStorage.setItem(ticket,owner)}catch{}
  }
  clearTimeout(timer)
  busy=el('End').disabled=el('Tunnel').disabled=true
  if(action==='start')say('Abriendo el servidor de visita… Puede tardar un minuto.')
  try{
   const r=await fetch('/api/visits',{method:'POST',mode:'same-origin',credentials:'omit',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({action,owner}),signal:AbortSignal.timeout(72000)})
   const data=await r.json()
   if(!r.ok)throw Error(data.error||'Comprueba el servidor local de Easy Twin.')
   el('Room').hidden=!data.active
   el('Tunnel').hidden=!!(data.active||data.starting)
   el('Manual').hidden=true;el('Manual').value=''
   invite=''
   el('Enter').removeAttribute('href')
   if(data.active){
    alternate.open=true
    const u=new URL(data.url),remote=new URL(data.invite)
    if(u.hostname!=='127.0.0.1'||u.protocol!=='http:'||remote.protocol!=='https:'||!remote.hostname.endsWith('.trycloudflare.com')||remote.hash!==u.hash||!u.hash.startsWith('#visit='))throw Error('No se pudo validar la dirección del servidor.')
    u.searchParams.set('lang',inEnglish()?'en':'es')
    invite=remote.href;el('Enter').href=u.href
    const minutes=Math.ceil(data.remaining/60)
    say(inEnglish()?'Server running · '+minutes+' min left. You can stop it here.':'Servidor activo · '+minutes+' min restantes. Puedes cerrarlo desde aquí.')
   }else if(data.starting)say('Abriendo la sala…')
   else say(action==='stop'?'Servidor cerrado.':'')
   if(box.open&&(data.active||data.starting))timer=setTimeout(()=>refresh('status'),data.starting?2500:30000)
  }catch(e){say(e.message||'No se pudo conectar al servicio de visitas.')}
  finally{busy=el('End').disabled=el('Tunnel').disabled=false}
 }
 el('Tunnel').onclick=e=>{if(e.isTrusted)refresh('start')}
 el('End').onclick=e=>{if(e.isTrusted)refresh('stop')}
 el('Copy').onclick=async e=>{
  if(!e.isTrusted||!invite)return
  try{await navigator.clipboard.writeText(invite);say('Invitación copiada. Envíala en privado.')}
  catch{const input=el('Manual');input.value=invite;input.hidden=false;input.focus();input.select()}
 }
 return show
}
