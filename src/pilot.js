import {asResult,mcpTools,routeTool} from './mcp.js'
import {catalog} from './commands.js'
export function mountPilot({$,esc,icon,execute,setSide,notice,scene}){
 const host=$('#pilot'),base=location.hostname==='127.0.0.1'?location.origin:'http://127.0.0.1:4173',local=location.origin===base
 const button=(id,g,title)=>`<button id="${id}" title="${title}" aria-label="${title}">${icon(g)}</button>`
 host.innerHTML=`<div class="title">${icon('Sparkles',17,'#ff994f')}Copilot<div class="grow"></div>${button('cpReset','MessageSquarePlus','Nueva conversación')+button('cpSetup','Settings2','Conexión y MCP')+button('cpClose','X','Volver a propiedades')}</div>
 <div class="cpLine"><b id="cpDot"></b><span id="cpState">Comandos locales</span><div class="grow"></div><button id="cpConnect">Conectar</button></div>
 <section id="cpSettings" hidden>
 <h4>Codex de tu PC</h4>
 <p>Ejecuta <strong>Iniciar Axis.cmd</strong> en tu PC. Usa la sesión de Codex de ese equipo. Los mensajes y los datos consultados por el modelo se envían a Codex.</p>
 ${local?'':'<p>Escribe el código de ocho cifras de la ventana local y permite el acceso a la red local si lo solicita el navegador.</p><input id="cpPin" type="text" inputmode="numeric" placeholder="Código de vinculación" maxlength="8" autocomplete="off"><a href="'+base+'/" target="_blank" rel="noopener">Abrir Axis local ↗</a>'}
 <div id="cpProblem" role="status" hidden></div><button class="btn muted" id="cpLink">Conectar con Codex</button>
 <div id="cpLinked" hidden>${local?'<button id="cpPair" class="btn muted">Código para la web privada</button><output id="cpCode"></output>':''}
 <h4>Servidor MCP local</h4><p>El Copilot ya usa MCP. Para conectar otro cliente puedes emitir una clave temporal con control de esta pestaña. Trátala como una contraseña.</p>
 <button class="btn muted" id="cpAccess">Activar acceso externo</button><div id="cpKey" hidden><code></code><button id="cpCopy">Copiar clave</button></div>
 <button class="btn muted" id="cpDisconnect">Desconectar</button></div>
 </section>
 <div id="cpModels" hidden><select aria-label="Modelo de Codex" id="cpModel"></select><select id="cpEffort" aria-label="Razonamiento"></select></div>
 <div id="cpChat" role="log" aria-label="Conversación con Copilot">
 <div id="cpWelcome"><div class="cpStar">${icon('Sparkles',23)}</div><h3>Trabaja con tu escena</h3>
 <p id="cpHint"></p>
 <button data-prompt="Describe la escena y dime qué articulaciones tiene.">${icon('Scan',15)}Inspeccionar la escena</button>
 <button data-prompt="Crea un flujo para mover el eje 1 a 30 grados, esperar un segundo y volver al inicio.">${icon('Workflow',15)}Programar el brazo</button>
 <button data-prompt="Añade un foco cálido apuntando al centro de la escena y usa un relleno suave.">${icon('Sun',15)}Iluminar la escena</button>
 </div></div>
 <div id="cpBrowser" hidden><input type="search" placeholder="Buscar comando…" id="cpSearch"><div></div></div>
 <div id="cpEditor"><textarea id="cpInput" maxlength="24000" rows="3" placeholder="Pide un cambio o escribe /…" aria-label="Mensaje o comando"></textarea>
 <div>${button('cpCommands','Terminal','Listado de comandos')}<small id="cpContext"></small><div class="grow"></div>${button('cpSubmit','ArrowUp','Enviar')}</div></div>
 <small class="cpNote">Intro para enviar · Mayús + Intro para otra línea</small>`
 const settings=$('#cpSettings'),chat=$('#cpChat'),model=$('#cpModel'),effort=$('#cpEffort'),input=$('#cpInput'),submit=$('#cpSubmit'),list=$('#cpBrowser')
 let token='',access='',models=[],controller,answer=null,working=false,linking=false,queued=Promise.resolve(),manual=null
 function update(){
  $('#cpHint').textContent=models.length?'Pide cambios en español o usa / para ejecutar un comando. Los mensajes y los datos consultados se envían a Codex.':'Conecta Codex para pedir cambios en español o usa / para ejecutar un comando directamente.'
  $('#cpDot').classList.toggle('connected',!!models.length)
  $('#cpState').textContent=linking?'Conectando…':models.length?'Codex · MCP activo':token?'MCP activo':'Comandos locales'
  $('#cpConnect').textContent=models.length?'Ajustes':'Conectar'
  $('#cpConnect').disabled=$('#cpLink').disabled=linking
  $('#cpLink').hidden=!!models.length;$('#cpLinked').hidden=!token
  $('#cpModels').hidden=!models.length
  $('#cpContext').textContent=scene()
  submit.innerHTML=icon(working?'Square':'ArrowUp',16)
  submit.title=working?'Detener':'Enviar';submit.setAttribute('aria-label',submit.title)
  model.disabled=effort.disabled=$('#cpReset').disabled=working
 }
 function bubble(cls,text){
  $('#cpWelcome').hidden=true
  const b=document.createElement('div');b.className='cpMsg '+cls;b.textContent=text;chat.append(b);chat.scrollTop=chat.scrollHeight;return b
 }
 function result(command,p,value,error){
  answer=null
  const d=document.createElement('details');d.className='cpAction'+(error?' fail':'')
  const s=document.createElement('summary');s.textContent=(error?'× ':'✓ ')+command;d.append(s)
  const pre=document.createElement('pre');pre.textContent=JSON.stringify(p,null,2)+'\n'+(error||JSON.stringify(value,null,2)).slice(0,32000);d.append(pre)
  d.open=!!error;chat.append(d);$('#cpWelcome').hidden=true;chat.scrollTop=chat.scrollHeight;$('#cpContext').textContent=scene();return d
 }
 async function request(path,data={},key=token,signal){
  let r,timeout,expired=false
  const link=path==='connect'||path==='stream'
  if(link){
   const watch=new AbortController()
   timeout=setTimeout(()=>{expired=true;watch.abort()},12000)
   signal=signal?AbortSignal.any([signal,watch.signal]):watch.signal
  }
  try{r=await fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:JSON.stringify(data),signal,credentials:'omit',cache:'no-store',redirect:'error'})}
  catch(e){throw Error(expired?'No se recibió respuesta del PC. Abre Axis local para usar Codex o revisa el permiso de red local.':signal?.aborted?'Desconectado.':'No se puede acceder a Axis local. Ejecuta Iniciar Axis.cmd y comprueba el permiso de red local.')}
  finally{clearTimeout(timeout)}
  if(path==='stream'&&r.ok)return r
  const out=await r.json()
  if(!r.ok)throw Error(out.error||'Error local '+r.status)
  return out
 }
 function runTool(name,p,signal){
  const task=queued.then(async()=>{
   try{const value=await execute(name,p,signal);return {value,details:result(name,p,value)}}
   catch(e){result(name,p,null,e.message);throw e}
  })
  queued=task.catch(()=>{});return task
 }
 function event(m,key,signal){
  if(key!==token)return
  if(m.type==='call'){
   runTool(m.command,m.params,signal)
    .then(({value})=>({id:m.id,value}),e=>({id:m.id,error:e.message}))
    .then(b=>request('result',b,key,signal)).catch(e=>{if(token===key)bubble('err',e.message)})
  }else if(m.type==='delta'){
   if(!answer)answer=bubble('assistant','')
   answer.textContent+=m.text;chat.scrollTop=chat.scrollHeight
  }else if(m.type==='break')answer=null
  else if(m.type==='done'){
   if(m.error)bubble('err',m.error)
   if(m.stopped)bubble('meta','Respuesta detenida.')
   working=false;answer=null;update()
  }
 }
 async function stream(res,key,signal){
  const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
  let text=''
  try{
   for(;;){
    const chunk=await reader.read();if(chunk.done)break
    text+=chunk.value;const lines=text.split('\n');text=lines.pop()
    for(const l of lines)if(l)event(JSON.parse(l),key,signal)
   }
  }finally{if(key===token){disconnect();bubble('err','Se ha cerrado la conexión local. Vuelve a conectar.')}}
 }
 const levels={minimal:'Mínimo',low:'Bajo',medium:'Medio',high:'Alto',xhigh:'Muy alto',max:'Máximo',ultra:'Ultra',none:'Ninguno'}
 function choose(){
  const m=models.find(x=>x.id===model.value)
  if(!m)return
  effort.innerHTML=m.efforts.map(k=>`<option value="${esc(k)}" ${k===m.effort?'selected':''}>${esc(levels[k]||k)}</option>`).join('')
  model.title=m.name
 }
 model.onchange=choose
 async function connect(){
  if(linking)return
  if(!local&&!token&&!/^\d{8}$/.test($('#cpPin').value)){settings.hidden=false;$('#cpPin').focus();return}
  linking=true;$('#cpProblem').hidden=true;update()
  try{
   if(!token){
    controller=new AbortController()
    const {key}=await request('connect',{code:$('#cpPin')?.value},'',controller.signal)
    token=key
    try{const res=await request('stream',{},key,controller.signal);stream(res,key,controller.signal).catch(()=>{})}catch(e){disconnect();throw e}
    if($('#cpPin'))$('#cpPin').value=''
   }
   const data=await request('models',{},token,controller.signal)
   models=data.models
   model.innerHTML=models.map(m=>`<option value="${esc(m.id)}" ${m.default?'selected':''}>${esc(m.name)}</option>`).join('')
   choose();settings.hidden=true;input.focus()
  }catch(e){settings.hidden=false;$('#cpProblem').hidden=false;$('#cpProblem').textContent=e.message;notice(e.message,5500)}
  finally{linking=false;update()}
 }
 function disconnect(){
  const key=token;token='';controller?.abort()
  if(key)request('disconnect',{},key).catch(()=>{})
  access='';models=[];$('#cpKey').hidden=true;$('#cpAccess').textContent='Activar acceso externo'
  if($('#cpCode'))$('#cpCode').textContent=''
  working=false;answer=null;update()
 }
 window.addEventListener('pagehide',()=>{if(token)disconnect()})
 async function send(){
  if(working){if(manual)manual.abort();else await request('stop').catch(e=>bubble('err',e.message));return}
  const text=input.value.trim();if(!text)return
  const direct=text.startsWith('/')
  if(!direct&&!models.length){await connect();if(!models.length)return}
  settings.hidden=list.hidden=true;answer=null;working=true;update()
  input.value='';bubble('user',text)
  try{
   if(direct){
    const [,name,raw]=text.match(/^\/([^\s]*)\s*([\s\S]*)$/)
    if(!name||name==='help'&&!raw){browse();return}
    const p=JSON.parse(raw||'{}')
    manual=new AbortController()
    const {details}=await runTool(name,p,manual.signal);details.open=true;chat.scrollTop=chat.scrollHeight
   }else await request('ask',{text,model:model.value,effort:effort.value})
  }catch(e){
   working=false;update();if(!manual)bubble('err',e.message);if(!input.value)input.value=text
  }finally{if(direct){manual=null;working=false;update()}}
 }
 function browse(){
  list.hidden=false;settings.hidden=true
  const search=$('#cpSearch')
  const show=()=>list.lastElementChild.innerHTML=Object.entries(catalog).filter(([k,s])=>!k.startsWith('flow.')&&(k+' '+s.title).toLowerCase().includes(search.value.toLowerCase())).map(([k,s])=>`<button data-command="${k}" title="${esc(s.note)}"><code>${k}</code><span>${esc(s.title)}</span></button>`).join('')
  search.value='';search.oninput=show;show();search.focus()
 }
 host.onclick=e=>{
  const data=e.target.closest('button')?.dataset
  if(data?.prompt||data?.command){
   input.value=data.prompt||'/'+data.command+' '+JSON.stringify(catalog[data.command].sample)
   input.focus();list.hidden=true
  }
 }
 $('#openPilot').onclick=()=>{setSide(host.hidden?'pilot':'props');update();if(!host.hidden)input.focus()}
 $('#cpClose').onclick=()=>setSide('props')
 $('#cpSetup').onclick=()=>{settings.hidden=!settings.hidden;list.hidden=true}
 $('#cpConnect').onclick=()=>{if(models.length)settings.hidden=!settings.hidden;else if(!local&&!token)settings.hidden=false;else connect()}
 $('#cpLink').onclick=connect
 $('#cpDisconnect').onclick=disconnect
 $('#cpReset').onclick=async()=>{
  try{
   if(token)await request('reset')
   for(const node of [...chat.children].slice(1))node.remove()
   $('#cpWelcome').hidden=false;answer=null
  }catch(e){notice(e.message)}
 }
 $('#cpCommands').onclick=()=>list.hidden?browse():list.hidden=true
 $('#cpAccess').onclick=async()=>{
  try{
   const r=await request('access',{enable:!access});access=r.token||''
   $('#cpAccess').textContent=access?'Revocar acceso externo':'Activar acceso externo'
   $('#cpKey').hidden=!access;$('#cpKey code').textContent=r.url
  }catch(e){notice(e.message)}
 }
 $('#cpCopy').onclick=async()=>{try{await navigator.clipboard.writeText(access);notice('Clave MCP copiada. Caduca al desconectar.')}catch{notice('No hay permiso para copiar al portapapeles.')}}
 if(local)$('#cpPair').onclick=async()=>{try{$('#cpCode').textContent=(await request('pair')).code}catch(e){notice(e.message)}}
 submit.onclick=send
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!working)send()}}
 update()
 if(document.modelContext?.registerTool){
  const lifetime=new AbortController()
  for(const tool of mcpTools){
   try{Promise.resolve(document.modelContext.registerTool({...tool,async execute(p){
    try{const [name,args]=routeTool(tool.name,p);return asResult((await runTool(name,args)).value)}catch(e){return asResult(e.message,true)}
   }},{signal:lifetime.signal})).catch(()=>{})}catch{}
  }
  window.addEventListener('pagehide',e=>{if(!e.persisted)lifetime.abort()})
 }
}
