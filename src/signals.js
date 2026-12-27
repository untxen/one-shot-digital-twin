import {identifier} from './commands.js'

const protocols={
 demo:['Generador local','','Robot.J1','Valores simulados para probar un flujo sin equipos.'],
 opcua:['OPC UA','opc.tcp://127.0.0.1:4840','ns=2;s=PLC.Angle','Explora Objects y elige una variable o pega un NodeId.'],
 mqtt:['MQTT','127.0.0.1:1883','planta/robot::j1','Tema exacto o tema::ruta.json. El filtro permite descubrir los temas al recibir mensajes.'],
 modbus:['Modbus TCP','127.0.0.1:502','hr:0:u16','Direcciones desde 0. hr, ir, coil o di. Tipos u16, i16, u32, i32, f32 y f64. Añade swap para invertir las palabras.'],
 logix:['EtherNet/IP · Logix','192.168.1.10/0','Robot.J1','Lectura de tags de controlador Logix vía CIP. Indica host o host/slot.'],
 ads:['EtherCAT · TwinCAT ADS','127.0.0.1:851','GVL.Eje1','Variables del PLC que exponen la imagen de proceso de un maestro EtherCAT. Requiere ruta ADS y runtime.'],
 ws:['WebSocket JSON','ws://127.0.0.1:8080','robot.j1','Recibe mensajes JSON. Usa wss:// en la web. Elige la ruta con puntos.']
}
const signals=['Robot.J1','Robot.J2','Linea.Contador','Linea.Presencia','Linea.Potencia']
const props={value:'Solo variable',axis:'Eje del robot',x:'Posición X',y:'Posición Y',z:'Posición Z',rx:'Rotación X · °',ry:'Rotación Y · °',rz:'Rotación Z · °',visible:'Visibilidad',light:'Intensidad de luz'}
const id=()=>crypto.randomUUID()
const test={key:'demo',name:'Banco de pruebas',protocol:'demo',address:'',interval:100}
const publicProfile=p=>Object.fromEntries(['key','name','protocol','address','unit','net','interval','filter','secure'].map(k=>[k,p[k]]))
const slot='easy-twin.signals.v1'
function demoValue(source,sec){
 const i=signals.indexOf(source)
 if(i<0)throw Error('Señal desconocida.')
 return [35*Math.sin(sec*1.35),12*Math.sin(sec*.76),Math.floor(sec*3),sec%2<1,1.3+Math.sin(sec*2)][i]
}
function flatten(v,map,key='',depth=0){
 if(depth>12||map.size>=500)return
 if(v&&typeof v==='object'){
  for(const [k,val] of Object.entries(v))flatten(val,map,key?key+'.'+k:k,depth+1)
 }else if(key&&['number','string','boolean'].includes(typeof v))map.set(key,{value:v,stamp:Date.now()})
}
export function scaled(value,gain=1,bias=0){
 if(typeof value==='string'&&value.trim()==='')return value
 const n=Number(value)
 if(!Number.isFinite(n))return value
 if(typeof value==='boolean'&&gain===1&&bias===0)return value
 const x=n*gain+bias
 if(!Number.isFinite(x))throw Error('Valor no finito.')
 return x
}
export function mountSignals({$,esc,icon,notice,download,scene,objects,find,path,simulating,run,apply}){
 const host=$('#io'),local=location.hostname==='127.0.0.1'
 const options=(pairs,key)=>Object.entries(pairs).map(([v,n])=>`<option value="${esc(v)}" ${v===key?'selected':''}>${esc(Array.isArray(n)?n[0]:n)}</option>`).join('')
 const sessions=new Map(),values=new Map()
 let data={profiles:[test],scenes:{}},current='demo',stack=[],page=0,sceneName='',rows=[],epoch=0
 try{
  const x=JSON.parse(localStorage.getItem(slot))
  if(Array.isArray(x?.profiles)&&x.profiles.length&&x.scenes)data=x
 }catch{}
 const profile=()=>data.profiles.find(p=>p.key===current)||data.profiles[0]
 const store=()=>{try{localStorage.setItem(slot,JSON.stringify(data))}catch{notice('No se pudo guardar el perfil en el navegador.')}}
 const reset=()=>{
  sceneName='scene/'+scene().name
  rows=data.scenes[sceneName]??=[]
  values.clear();epoch++
 }
 const say=(s,bad=false)=>{const a=$('#ioStatus');a.textContent=s;a.classList.toggle('ioBad',bad)}
 const guarded=fn=>async(...args)=>{try{return await fn(...args)}catch(e){say(e.message,true)}}
 async function request(op,body={},session){
  if(!local)throw Error('Abre la aplicación local para utilizar los controladores industriales.')
  const r=await fetch('/api/telemetry',{method:'POST',headers:{'Content-Type':'application/json',...(session?.token?{Authorization:'Bearer '+session.token}:{})},body:JSON.stringify({op,...body}),signal:AbortSignal.timeout(17000)})
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Inicia el servicio local actualizado.')
  const reply=await r.json()
  if(!r.ok||reply.error)throw Error(reply.error||'Conexión interrumpida.')
  return reply
 }
 function forget(key){
  const s=sessions.get(key)
  if(!s)return
  sessions.delete(key);s.ws?.close()
  if(s.token)request('close',{},s).catch(()=>{})
  for(const r of rows)if(r.profile===key)values.delete(r.name)
 }
 async function connect(){
  const p=saveProfile(),password=$('#ioPassword').value,user=$('#ioUser').value
  $('#ioPassword').value=''
  forget(p.key)
  const s={last:0,feed:new Map()}
  say('Conectando…')
  if(p.protocol==='ws'){
   const u=new URL(p.address)
   if(!['ws:','wss:'].includes(u.protocol)||u.username||u.password||u.search)throw Error('Usa WebSocket sin claves ni parámetros en la URL.')
   s.ws=new WebSocket(u)
   s.ws.onmessage=e=>{
    if(typeof e.data!=='string'||e.data.length>131072)return
    try{flatten(JSON.parse(e.data),s.feed)}catch{}
   }
   await new Promise((ok,fail)=>{
    const timer=setTimeout(()=>{fail(Error('WebSocket sin respuesta.'));s.ws.close()},7000)
    s.ws.onopen=()=>{clearTimeout(timer);ok()}
    s.ws.onerror=()=>{clearTimeout(timer);fail(Error('No se pudo conectar al WebSocket.'))}
   })
  }else if(p.protocol!=='demo'){
   const result=await request('open',{profile:{...p,user,password}})
   s.token=result.id
  }
  sessions.set(p.key,s)
  stack=[];page=0;status();say('Conectado · solo lectura')
  await browse()
 }
 function status(){
  const p=profile(),s=sessions.get(p.key),on=!!s&&!s.failed&&(!s.ws||s.ws.readyState===1)||p.protocol==='demo'
  $('#ioDisconnect').disabled=!on||p.protocol==='demo'
  $('#ioConnect').textContent=on?'Explorar de nuevo':'Conectar'
  $('#ioState').textContent=on?'En línea':'Desconectado'
  $('#ioState').classList.toggle('ioOnline',on)
 }
 function saveProfile(){
  const p=profile(),address=$('#ioAddress').value.trim(),protocol=$('#ioProtocol').value
  if(protocol!=='demo'&&(!address||address.includes('@')||/[?#]/.test(address)))throw Error('Usa una dirección sin credenciales ni parámetros.')
  const before=JSON.stringify(p)
  Object.assign(p,{protocol,address,name:$('#ioName').value.trim()||protocols[protocol][0],interval:Math.min(10000,Math.max(100,+$('#ioInterval').value||500)),unit:+$('#ioUnit').value,net:$('#ioNet').value.trim(),filter:$('#ioFilter').value.trim(),secure:$('#ioSecure').checked})
  if(JSON.stringify(p)!==before)forget(p.key)
  store();profileList();status()
  return p
 }
 function fields(reset=false){
  const k=$('#ioProtocol').value,info=protocols[k],p=profile()
  for(const el of host.querySelectorAll('[data-protocol]'))el.hidden=!el.dataset.protocol.split(' ').includes(k)
  $('#ioDriver').hidden=local||['demo','ws'].includes(k)
  $('#ioAddress').placeholder=info[1]
  $('#ioSource').placeholder=info[2]
  $('#ioHelp').textContent=info[3]
  if(reset){
   $('#ioAddress').value=k===p.protocol?p.address:info[1];$('#ioSource').value=''
   $('#ioUser').value=$('#ioPassword').value=''
   $('#ioNodes').replaceChildren();$('#ioSecure').checked=false
  }
 }
 function profileList(){
  $('#ioProfile').innerHTML=options(Object.fromEntries(data.profiles.map(p=>[p.key,p.name])),current)
 }
 function showProfile(){
  const p=profile()
  current=p.key;stack=[];page=0
  profileList()
  $('#ioProtocol').disabled=p.key==='demo'
  $('#ioName').value=p.name;$('#ioProtocol').value=p.protocol
  $('#ioAddress').value=p.address;$('#ioInterval').value=p.interval
  $('#ioUnit').value=p.unit??1;$('#ioNet').value=p.net||'127.0.0.1.1.1';$('#ioFilter').value=p.filter||''
  $('#ioSecure').checked=!!p.secure
  $('#ioUser').value=$('#ioPassword').value=$('#ioSource').value=''
  $('#ioNodes').replaceChildren();$('#ioCrumbs').textContent='Señales'
  fields();status();say('Elige una señal o escribe su dirección.')
  if(p.protocol==='demo'||sessions.has(p.key))guarded(browse)()
 }
 async function browse(){
  const p=profile(),s=sessions.get(p.key)
  const depth=stack.length
  let list,total
  if(p.protocol==='demo'){list=signals.map(source=>({name:source,source,leaf:true}));total=list.length}
  else if(!s)throw Error('Conecta el perfil para explorar el servidor.')
  else if(s.ws){list=[...s.feed.keys()].map(source=>({name:source,source,leaf:true}));total=list.length;list=list.slice(page*100,(page+1)*100)}
  else{
   s.browsing=true
   try{
    if(s.pending)await s.pending
    const r=await request('browse',{node:stack.at(-1)?.source,offset:page*100},s)
    list=r.rows;total=r.total
   }finally{s.browsing=false}
  }
  if(p.key!==current)return
  $('#ioCrumbs').textContent=(p.protocol==='opcua'?'Objects':'Señales')+stack.map(x=>' / '+x.name).join('')+' · '+total
  $('#ioUp').disabled=!depth;$('#ioNext').disabled=(page+1)*100>=total;$('#ioPrev').disabled=!page
  const el=$('#ioNodes')
  el.innerHTML=list.map((n,i)=>`<button data-index="${i}" title="${esc(n.source)}">${icon(n.leaf?'Activity':'Folder',14)}<span>${esc(n.name)}</span><small>${esc(n.source)}</small>${n.leaf?'':'›'}</button>`).join('')||'<p>Sin señales todavía. En MQTT revisa el filtro y espera al próximo mensaje.</p>'
  el.onclick=guarded(async e=>{
   const b=e.target.closest('button');if(!b)return
   const n=list[+b.dataset.index]
   if(!n.leaf){stack.push(n);page=0;await browse();return}
   el.querySelector('.on')?.classList.remove('on');b.classList.add('on')
   $('#ioSource').value=n.source
   $('#ioVar').value=n.name.replace(/[^a-zA-Z0-9_]/g,'_').replace(/^(\d)/,'V_$1').slice(0,55)||'dato'
   say('Señal seleccionada · '+n.source)
  })
 }
function get(name){
  const r=rows.find(x=>x.name===name)
  if(!r)throw Error('Variable sin mapear · '+name)
  const p=data.profiles.find(x=>x.key===r.profile)
  const x=values.get(name)
  if(!x)return {name,value:null,quality:'sin datos',stamp:null}
  const age=Date.now()-x.stamp
  return {name,...x,quality:age>Math.max(3000,3*(p?.interval||500))?'caducada':x.quality}
 }
 function table(){
  if(!host.open)return
  $('#ioRows').innerHTML=rows.map((r,i)=>{
   const p=data.profiles.find(x=>x.key===r.profile),s=get(r.name)
   const v=typeof s.value==='number'?Number(s.value.toFixed(5)):s.value??'—'
   return `<tr><td><strong>${esc(r.name)}</strong><small>${esc(p?.name)} · ${esc(r.source)}</small></td>
   <td title="${esc(r.target)}">${esc(props[r.property])}<small>${esc(r.target?.split('/').pop()||'')} × ${r.gain} + ${r.bias}</small></td>
   <td class="${s.quality==='buena'?'ioOnline':'ioBad'}">${esc(v)}<small>${esc(s.quality)}</small></td>
   <td><button data-edit="${i}" title="Editar asignación">${icon('Pencil',14)}</button><button data-remove="${i}" title="Quitar asignación">${icon('Trash2',14)}</button></td></tr>`
  }).join('')||'<tr><td colspan="4">Añade una señal para verla durante la simulación.</td></tr>'
 }
 function destinations(){
  const prop=$('#ioProperty').value,el=$('#ioTarget')
  el.disabled=prop==='value'
  const allowed=[...objects().values()].filter(o=>prop==='axis'?o.userData.joint&&o.userData.joint.type!=='fixed':prop==='light'?o.userData.light:!o.userData.joint)
  el.innerHTML=prop==='value'?'<option value="">Disponible en Flujos</option>':allowed.map(o=>`<option value="${esc(o.uuid)}">${esc(path(o))}</option>`).join('')
 }
 function bind({name,source,profile:key=current,property='value',target='',gain=1,bias=0}){
  if(!identifier(name)||!source?.trim()||!Object.hasOwn(props,property))throw Error('Indica la señal y un nombre de variable sin espacios ni acentos.')
  const p=data.profiles.find(x=>x.key===key||x.name===key)
  if(!p)throw Error('Elige un perfil existente en Señales.')
  if(!Number.isFinite(gain)||!Number.isFinite(bias))throw Error('Escala o desplazamiento inválidos.')
  if(property!=='value'){
   if(!target)throw Error('Elige el elemento de destino.')
   const o=find(target)
   if(property==='axis'&&(!o.userData.joint||o.userData.joint.type==='fixed')||property==='light'&&!o.userData.light)throw Error('Destino incompatible.')
   target=path(o)
  }else target=''
  const r={name,source:source.trim(),profile:p.key,property,target,gain,bias}
  const i=rows.findIndex(x=>x.name===name)
  if(i<0)rows.push(r);else rows[i]=r
  values.delete(name);store();table()
  return r
 }
 async function poll(p,force=false){
  const s=sessions.get(p.key)
  if(!s&&p.protocol!=='demo')return
  if(!s&&p.protocol==='demo'&&!force&&!simulating()&&!host.open)return
  const related=rows.filter(r=>r.profile===p.key),keys=[...new Set(related.map(r=>r.source))]
  const now=Date.now(),start=epoch
  if(s?.browsing||s?.pending)return
  const quiet=!keys.length||!simulating()&&!host.open
  if(!force&&(quiet&&(p.protocol==='demo'||!s?.token)||now-(s?.last||0)<(quiet?30000:p.interval)))return
  const state=s||{last:0}
  if(!s)sessions.set(p.key,state)
  state.last=now
  state.pending=(async()=>{
   let result=Object.create(null)
   try{
    if(p.protocol==='demo'){
     for(const source of keys)result[source]={value:demoValue(source,performance.now()/1000)}
    }else if(state.ws){
     for(const source of keys){
      const x=state.feed.get(source)
      result[source]=state.ws.readyState===1&&x&&now-x.stamp<Math.max(5000,p.interval*5)?x:{error:'Esperando mensajes'}
     }
    }else result=await request('read',{sources:quiet&&!force?[]:keys},state)
    state.failed=false
   }catch(e){state.failed=true;for(const k of keys)result[k]={error:e.message}}
   if(start!==epoch||state!==sessions.get(p.key))return
   for(const r of related){
    if(!rows.includes(r)||!Object.hasOwn(result,r.source))continue
    const x=result[r.source]
    try{
     if(x.error)throw Error(x.error)
     const value=scaled(x.value,r.gain,r.bias)
     if(simulating()&&r.property!=='value')apply(r,value)
     values.set(r.name,{stamp:x.stamp||Date.now(),quality:'buena',value})
    }catch(e){values.set(r.name,{stamp:Date.now(),quality:e.message,value:null})}
   }
   table()
  })()
  try{await state.pending}finally{state.pending=null}
 }
 function tick(force=false){return Promise.all(data.profiles.map(p=>poll(p,force)))}
 function open(){
  host.showModal();showProfile();destinations();table()
 }
 host.innerHTML=`<div class="title">${icon('Cable',17,'#ff994f')} Señales industriales <span id="ioState"></span><div class="grow"></div><button id="ioClose" aria-label="Cerrar señales">${icon('X')}</button></div>
 <div id="ioLayout"><section><h3>Perfil de conexión</h3>
 <div class="ioRow"><select id="ioProfile" aria-label="Perfil"></select><button id="ioNew" title="Nuevo perfil">${icon('Plus')}</button><button id="ioDelete" title="Eliminar perfil">${icon('Trash2')}</button></div>
 <label>Nombre del perfil<input id="ioName" maxlength="60"></label>
 <label>Protocolo<select id="ioProtocol">${options(protocols,'demo')}</select></label>
 <label data-protocol="opcua mqtt ads modbus logix ws">Dirección<input id="ioAddress" autocomplete="off"></label>
 <label data-protocol="modbus">Unidad Modbus<input id="ioUnit" type="number" min="0" max="255"></label>
 <label data-protocol="ads">AMS Net ID<input id="ioNet"></label>
 <label data-protocol="mqtt">Filtro MQTT<input id="ioFilter" placeholder="planta/linea/#"></label>
 <div data-protocol="opcua mqtt"><label class="ioRow"><input id="ioSecure" type="checkbox">Cifrar · TLS o SignAndEncrypt</label>
 <div class="ioRow"><input id="ioUser" autocomplete="off" placeholder="Usuario"><input id="ioPassword" type="password" autocomplete="new-password" placeholder="Contraseña"></div></div>
 <label>Intervalo de lectura · ms<input id="ioInterval" type="number" min="100" step="100" max="10000"></label>
 <div class="ioRow"><button class="btn muted" id="ioSave">Guardar</button><button class="btn accent" id="ioConnect">Conectar</button><button id="ioDisconnect" title="Desconectar">${icon('Unplug')}</button></div>
 <p id="ioDriver" hidden>En el PC ejecuta «Preparar conexiones.cmd» y abre <a href="http://127.0.0.1:4173/" target="_blank" rel="noopener">Easy Twin local</a>. En la web puedes usar el generador y WebSocket seguro.</p>
 <p>Solo lectura. Los perfiles se guardan en este navegador sin contraseñas. Usa equipos autorizados y una red de confianza.</p></section>
 <section><h3>Explorador de señales</h3>
 <div class="ioRow"><button id="ioUp" title="Subir">${icon('ArrowUp')}</button><span id="ioCrumbs">Señales</span><button id="ioRefresh" title="Actualizar señales">${icon('RefreshCw')}</button><button id="ioPrev" title="Anterior">${icon('ChevronLeft')}</button><button id="ioNext" title="Siguiente">${icon('ChevronRight')}</button></div>
 <div id="ioNodes"></div><p id="ioHelp"></p>
 <div class="ioRow"><label>Señal<input id="ioSource"></label><label>Variable interna<input id="ioVar" placeholder="angulo" maxlength="63"></label></div>
 <div class="ioRow"><label>Propiedad<select id="ioProperty">${options(props,'value')}</select></label><label>Destino<select id="ioTarget"></select></label></div>
 <div class="ioRow"><label>Escala<input type="number" step="any" id="ioGain" value="1"></label><label>Desplazamiento<input type="number" step="any" id="ioBias" value="0"></label><button class="btn accent" id="ioMap">Asignar</button></div></section></div>
 <div id="ioBottom"><div class="ioRow"><h3>Variables de la escena</h3><div class="grow"></div><button id="ioExport">${icon('Download')} Guardar JSON</button><button id="ioImport">${icon('Upload')} Cargar</button><input id="ioFile" type="file" accept=".json" hidden></div>
 <div id="ioTable"><table><tbody id="ioRows"></tbody></table></div>
 <div class="ioRow"><span id="ioStatus" role="status"></span><div class="grow"></div><button class="btn accent" id="ioRun">${icon('Play')} Simular</button></div></div>`
 $('#ioClose').onclick=()=>host.close()
 $('#ioProfile').onchange=e=>{current=e.target.value;showProfile()}
 $('#ioNew').onclick=()=>{const p={...test,key:id(),protocol:'opcua',name:'Perfil '+(data.profiles.length+1),address:protocols.opcua[1],interval:500};data.profiles.push(p);current=p.key;showProfile()}
 $('#ioDelete').onclick=guarded(()=>{
  if(current==='demo')throw Error('Conserva el banco de pruebas.')
  if(Object.values(data.scenes).some(l=>l.some(x=>x.profile===current)))throw Error('Quita sus asignaciones antes de eliminar el perfil.')
  forget(current);data.profiles=data.profiles.filter(p=>p.key!==current);current='demo';store();showProfile()
 })
 $('#ioProtocol').onchange=()=>fields(true)
 $('#ioSave').onclick=guarded(()=>{saveProfile();say('Perfil guardado en el navegador.')})
 $('#ioConnect').onclick=guarded(async()=>{if(sessions.has(current)&&!sessions.get(current).failed&&(!sessions.get(current).ws||sessions.get(current).ws.readyState===1)&&profile().address===$('#ioAddress').value.trim()&&profile().protocol===$('#ioProtocol').value)return browse();await connect()})
 $('#ioDisconnect').onclick=()=>{forget(current);showProfile();table()}
 $('#ioRefresh').onclick=guarded(browse)
 $('#ioUp').onclick=guarded(()=>{stack.pop();page=0;return browse()})
 $('#ioNext').onclick=guarded(()=>{page++;return browse()})
 $('#ioPrev').onclick=guarded(()=>{page=Math.max(0,page-1);return browse()})
 $('#ioProperty').onchange=destinations
 $('#ioMap').onclick=guarded(async()=>{
  saveProfile()
  const b=bind({source:$('#ioSource').value,name:$('#ioVar').value,property:$('#ioProperty').value,target:$('#ioTarget').value,gain:+$('#ioGain').value,bias:+$('#ioBias').value})
  await poll(profile(),true);say(b.name+' asignada. Pulsa Simular para aplicarla.')
 })
 $('#ioRows').onclick=guarded(e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.dataset.remove!=null){const r=rows.splice(+b.dataset.remove,1)[0];values.delete(r.name);store();table();return}
  const r=rows[+b.dataset.edit];current=r.profile;showProfile()
  $('#ioSource').value=r.source;$('#ioVar').value=r.name;$('#ioProperty').value=r.property;destinations()
  if(r.target)$('#ioTarget').value=find(r.target).uuid
  $('#ioGain').value=r.gain;$('#ioBias').value=r.bias
 })
 $('#ioRun').onclick=guarded(async()=>{host.close();if(!simulating())await run()})
 $('#ioExport').onclick=()=>download(JSON.stringify({version:1,profiles:data.profiles.map(publicProfile),rows},null,2),'senales.axisio.json')
 $('#ioImport').onclick=()=>$('#ioFile').click()
 $('#ioFile').onchange=guarded(async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return
  if(f.size>1000000)throw Error('Archivo demasiado grande.')
  const cfg=JSON.parse(await f.text())
  if(cfg.version!==1||!Array.isArray(cfg.profiles)||!Array.isArray(cfg.rows)||cfg.rows.length>512||cfg.profiles.length>100)throw Error('Formato de señales inválido.')
  const keys=new Map()
  for(const item of cfg.profiles){
   if(!Object.hasOwn(protocols,item.protocol)||typeof item.name!=='string'||typeof item.address!=='string'||/[?@#]/.test(item.address))throw Error('Revisa el perfil.')
   if(item.key==='demo'&&item.protocol==='demo'){keys.set(item.key,'demo');continue}
   const p={...publicProfile(item),key:id(),interval:Math.min(10000,Math.max(100,+item.interval||500))}
   keys.set(item.key,p.key);data.profiles.push(p)
  }
  for(const r of cfg.rows){
   if(!keys.has(r.profile))throw Error('El perfil no figura en el archivo.')
   bind({...r,profile:keys.get(r.profile)})
  }
  store();showProfile();table();say('Importado. Revisa cada dirección antes de conectar.')
 })
 $('#openSignals').onclick=open
 reset()
 setInterval(()=>tick().catch(()=>{}),100)
 setInterval(()=>{if(host.open){status();table()}},1000)
 window.addEventListener('pagehide',()=>{for(const k of sessions.keys())forget(k)})
 return {reset,tick,read:get,variables:()=>rows.map(r=>r.name),async action(cmd,p){
  if(cmd==='signal.open'){open();return {open:true}}
  if(cmd==='signal.map')return bind(p)
  if(cmd==='signal.unmap'){const i=rows.findIndex(x=>x.name===p.name);if(i<0)throw Error('Variable desconocida.');rows.splice(i,1);values.delete(p.name);store();table();return {removed:true}}
  if(cmd==='signal.list')return {profiles:data.profiles.map(({key,name,protocol})=>({key,name,protocol})),variables:rows.map(r=>({...r,...get(r.name)}))}
  if(cmd==='signal.read'){
   const r=rows.find(x=>x.name===p.name)
   if(r){
    const s=sessions.get(r.profile)
    if(s?.pending)await s.pending
    await poll(data.profiles.find(x=>x.key===r.profile),true)
   }
   return get(p.name)
  }
  throw Error('Comando de señales desconocido.')
 }}
}

