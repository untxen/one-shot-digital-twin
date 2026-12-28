const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const normal=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
const modes=[['scene','Escena','Box'],['both','Ambos','Layers'],['only','Solo cables','Cable']]
const ends={source:'Origen',target:'Destino'}
const all={query:'',cable:'',id:''}
const endpoint=(row,key)=>[row[key],row[key+'Terminal']].filter(Boolean).join(':')
const routed=row=>row.route?.length>=2
const tint=row=>/^#[0-9a-f]{6}$/i.test(row.displayColor)?row.displayColor:'#bac2cf'
const units=(count,one,many)=>count+' '+(count===1?one:many)

export function mountWiring({icon,read,execute,loadFile}){
 const panel=document.createElement('section')
 panel.id='wiringPanel'
 panel.hidden=true
 panel.setAttribute('aria-labelledby','ewTitle')
 const get=id=>panel.querySelector('#ew'+id)
 const tool=(action,title,ic)=>`<button type="button" data-ew="${action}" title="${title}" aria-label="${title}">${icon(ic,15)}</button>`
 panel.innerHTML=`
  <div class="ewHead">${icon('Cable',19)}<h2 id="ewTitle">Cableado</h2><span>EPLAN</span>
   ${tool('min','Minimizar cableado','PanelRightClose')}${tool('close','Cerrar cableado','X')}
  </div>
  <button type="button" id="ewExpand" data-ew="expand" hidden title="Mostrar panel de cableado">${icon('Cable',16)}Cableado${icon('PanelRightOpen',14)}</button>
  <input id="ewFile" type="file" hidden accept=".txt,.csv,.tsv,.xlsx,.json">
  <div id="ewBody">
   <div id="ewImport">
    <button type="button" data-ew="import">${icon('Upload',16)}<span>Importar archivo<small>o suéltalo en este panel</small></span></button>
    <button type="button" data-ew="demo" title="Cargar la lista de conexiones de la fábrica">${icon('Factory',16)}Nova Cola</button>
   </div>
   <div id="ewReplace" hidden>
    <p>¿Sustituir el cableado actual? Guarda el JSON si quieres conservar los enlaces.</p>
    <div>${tool('json','Guardar JSON','FileJson')}<button data-ew="cancelLoad">Cancelar</button><button data-ew="replace">Sustituir</button></div>
   </div>
   <div id="ewStatus" role="status" hidden></div>
   <div id="ewIntro">
    <h3>Conexiones eléctricas en 3D</h3>
    <p>Exporta la lista de conexiones de EPLAN con las columnas <b>Origen</b> y <b>Destino</b>. Puedes añadir bornes, cable, función, color y ruta XYZ en metros.</p>
    <p>Usa un TXT, CSV, TSV o XLSX de hasta 8 MiB y 2.000 conductores, o recupera los enlaces guardados en un JSON de Easy Twin.</p>
    <p>Para explorar la fábrica de ejemplo, pulsa <b>Nova Cola</b>. Elige un cable y después un conductor para verlo por separado.</p>
   </div>
   <details id="ewWarnings" hidden><summary></summary><ul></ul></details>
   <div id="ewModes" role="group" aria-label="Visibilidad de la escena">
    ${modes.map(([key,label,ic])=>`<button data-ew="mode" data-mode="${key}">${icon(ic,14)}${label}</button>`).join('')}
   </div>
   <div id="ewBrowse">
    <div class="ewFind">${icon('Search',15)}<input type="search" id="ewQuery" maxlength="512" aria-label="Buscar conductores" placeholder="Conductor, borne, función…" autocomplete="off"></div>
    <div class="ewLine"><select id="ewCable" aria-label="Filtrar por cable"></select>
     ${tool('reset','Quitar filtros','Undo2')}${tool('focus','Encuadrar cables filtrados','Scan')}
    </div>
    <div class="ewLine" id="ewCount"></div>
    <div id="ewRows" aria-label="Conductores"></div>
   </div>
   <div id="ewDetail" hidden></div>
   <div id="ewLink" hidden>
    <button data-ew="cancelLink">${icon('ArrowLeft',15)}Conductor</button>
    <h3 id="ewEnd"></h3>
    <small id="ewScope"></small>
    <div class="ewFind">${icon('Search',15)}<input type="search" id="ewLookup" aria-label="Buscar objeto de la escena" placeholder="Nombre o ruta del objeto…" autocomplete="off"></div>
    <div id="ewObjects"></div>
    <div id="ewChoice"></div>
    <fieldset><legend>Desplazamiento local en metros</legend>
     <div>${['X','Y','Z'].map(key=>`<label>${key}<input id="ew${key}" type="number" step="any" inputmode="decimal" required></label>`).join('')}</div>
    </fieldset>
    <div class="ewLine">${tool('auto','Restablecer enlace automático','Undo2')}
     <button data-ew="cancelLink">Cancelar</button><button data-ew="link">${icon('Link',14)}Vincular</button>
    </div>
   </div>
   <div id="ewExports" class="ewLine"><span>Guardar</span>
    <button data-ew="csv" title="Descargar todas las conexiones">${icon('FileSpreadsheet',14)}Lista CSV</button>
    <button data-ew="json" title="Guardar todos los conductores, rutas y enlaces">${icon('FileJson',14)}Proyecto JSON</button>
   </div>
   <p class="ewNote">Los trazados sin ruta son orientativos. Esta vista no calcula ni valida la instalación eléctrica.</p>
  </div>`
 document.body.append(panel)
 const query=get('Query'),cable=get('Cable'),rows=get('Rows'),detail=get('Detail'),picker=get('Link')
 const lookup=get('Lookup'),objects=get('Objects'),fields=['X','Y','Z'].map(get),file=get('File')
 const control=key=>panel.querySelector(`[data-ew="${key}"]`)
 let data,byId,visible=[],selection=null,editing=null,choice=null,pending=null,busy=false
 let from=null,limit=75,results=[],index=null,timer
 function note(message='',error=false){
  const node=get('Status')
  node.textContent=message
  node.hidden=!message
  node.classList.toggle('ewError',error)
 }
 function minimize(active){
  panel.classList.toggle('ewMin',active)
  get('Expand').hidden=!active
  if(active)get('Expand').focus()
 }
 function paintRows(){
  const connected=visible.filter(r=>r.connected).length
  const supplied=visible.filter(r=>r.connected&&routed(r)).length
  const missing=visible.length-connected
  const summary=missing?`<em>${missing} sin enlazar</em>`:!connected?'':supplied===connected?'Con ruta XYZ':units(connected-supplied,'esquemático','esquemáticos')
  get('Count').innerHTML=`<span>${units(visible.length,'conductor','conductores')}</span><span>${summary}</span>`
  control('focus').disabled=!connected
  control('reset').disabled=!data.cable&&!data.query
  rows.innerHTML=visible.slice(0,limit).map((r,i)=>{
   const title=endpoint(r,'source')+' → '+endpoint(r,'target')
   return `<button type="button" data-ew="conductor" data-index="${i}" title="${esc(title)}">
    <span class="ewSwatch" style="background:${tint(r)}"></span>
    <span class="ewWire"><b>${esc(r.id)}</b><span>${esc(r.cable||r.potential)}</span><small>${esc(title)}</small></span>
    ${r.connected?icon('ChevronRight',15):`<span class="ewPending" aria-label="Sin enlazar">${icon('Unlink',14)}</span>`}
   </button>`
  }).join('')+(visible.length>limit?`<button data-ew="more">Mostrar más · ${visible.length-limit} restantes</button>`:'')||
   '<p>No hay conductores con estos filtros.</p>'
 }
 function paintDetail(r){
  const links=Object.entries(ends).map(([key,title])=>{
   const obj=byId.get(r[key+'Id'])
   const action=obj?'Cambiar':'Enlazar'
   return `<button data-ew="edit" data-key="${key}" aria-label="${action} objeto de ${title.toLowerCase()}" title="${esc(obj?.path||action)}">
    <span><small>${title}</small><b>${esc(endpoint(r,key))}</b>
     <span class="${obj?'ewResolved':'ewPending'}">${icon(obj?'Link':'Unlink',12)}${esc(obj?.name||'Sin enlazar')}</span></span>
    ${icon(obj?'Pencil':'Link',14)}</button>`
  }).join('')
  const fields=[['Cable',r.cable],['Potencial',r.potential],['Color',r.color],['Sección',r.section],['Longitud',r.length],['Función',r.description]]
  detail.innerHTML=`<div class="ewLine">
   <button data-ew="back">${icon('ArrowLeft',15)}Conductores</button>
   <button data-ew="focus" ${r.connected?'':'disabled'}>${icon('Scan',14)}Enfocar</button></div>
   <h3><span class="ewSwatch" style="background:${tint(r)}"></span>${esc(r.id)}</h3>
   <p class="ewRoute">${routed(r)?icon('Route',14)+'Ruta XYZ · '+r.route.length+' puntos':icon('Spline',14)+'Recorrido esquemático'}</p>
   ${r.connected?'':'<p class="ewPending">Vincula los dos extremos para verlo en 3D.</p>'}
   <div class="ewLinks">${links}</div>
   <dl>${fields.filter(([,v])=>v).map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`
 }
 function paintObjects(){
  const tokens=normal(lookup.value).split(/\s+/).filter(Boolean)
  const matches=index.filter(o=>tokens.every(t=>o.text.includes(t)))
  results=matches.slice(0,60)
  objects.innerHTML=results.map(({obj},i)=>`<button data-ew="object" data-index="${i}" aria-pressed="${choice?.id===obj.id}" title="${esc(obj.path)}">
   ${icon('Box',14)}<span><b>${esc(obj.name)}</b><small>${esc(obj.path||obj.id)}</small></span></button>`).join('')+
   (matches.length>results.length?`<p>60 de ${matches.length}. Escribe parte de la ruta para precisar.</p>`:matches.length?'':'<p>No se encontró ese objeto.</p>')
  objects.scrollTop=0
 }
 function pick(obj,offset){
  choice=obj
  get('Choice').textContent=obj?.path||obj?.name||'Selecciona un objeto para vincularlo.'
  control('link').disabled=!obj
  fields.forEach((f,i)=>{f.value=String(offset?.[i]??0)})
 }
 function edit(key){
  editing=key
  note()
  index=data.objects.map(obj=>({obj,text:normal([obj.name,obj.path,obj.id].join(' '))}))
  lookup.value=''
  get('End').textContent=ends[key]+' · '+endpoint(selection,key)
  // A single terminal may be shared by multiple wires. Tell the user
  // before moving any other end that is bound to the same terminal.
  const terminal=endpoint(selection,key)
  const shared=data.rows.filter(r=>Object.keys(ends).some(k=>endpoint(r,k)===terminal||r[k]===terminal)).length
  get('Scope').textContent=shared>1?'Este enlace afecta a '+shared+' conductores del mismo extremo.':'Elige el objeto al que se unirá este borne.'
  control('auto').disabled=!selection[key+'Manual']
  pick(byId.get(selection[key+'Id']),selection[key+'Offset'])
  paintObjects()
  update()
  lookup.focus()
 }
 function update(){
  if(panel.hidden||busy)return
  const last=selection?.id
  data=read()
  byId=new Map(data.objects.map(o=>[o.id,o]))
  const loaded=data.rows.length>0
  selection=data.rows.find(r=>r.id===data.id)||null
  if(!selection||last!==selection.id){editing=null;index=null;detail.scrollTop=0}
  const link=!!editing
  get('Intro').hidden=loaded
  get('Import').hidden=link
  panel.classList.toggle('ewLoaded',loaded)
  get('Modes').hidden=get('Exports').hidden=!loaded||link
  get('Browse').hidden=!loaded||!!selection
  picker.hidden=!link
  detail.hidden=!selection||link
  const warnings=get('Warnings'),messages=data.warnings||[]
  warnings.hidden=!messages.length||link
  if(messages.length){
   warnings.querySelector('summary').textContent=units(messages.length,'aviso de importación','avisos de importación')
   warnings.querySelector('ul').innerHTML=messages.map(item=>`<li>${esc(item)}</li>`).join('')
  }
  if(!loaded||link)return
  for(const node of get('Modes').children)node.setAttribute('aria-pressed',String(node.dataset.mode===data.mode))
  if(data.mode==='only'&&get('Status').hidden&&!data.rows.some(r=>r.visible)){
   note('No hay conductores enlazados con estos filtros. Pulsa Ambos para recuperar la escena.',true)
  }
  if(selection){paintDetail(selection);return}
  if(!timer&&query.value!==data.query)query.value=data.query||''
  const cables=[...new Set(data.rows.map(row=>row.cable).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}))
  cable.innerHTML='<option value="">Todos los cables</option>'+cables.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join('')
  cable.value=data.cable||''
  visible=data.rows.filter(r=>r.matches!==false)
  paintRows()
 }
 async function run(action){
  if(busy)return
  busy=true
  panel.setAttribute('aria-busy','true')
  note()
  try{await action()}catch(error){note(error.message||'No se pudo completar la operación.',true)}
  finally{
   busy=false
   panel.setAttribute('aria-busy','false')
   update()
  }
 }
 const apply=(name,params={})=>execute('wiring.'+name,params)
 function filter(next,frame=false){
  clearTimeout(timer);timer=null
  limit=75
  rows.scrollTop=0
  return run(async()=>{
   const state=await apply('filter',{mode:data.mode,...next})
   if(frame&&!panel.hidden&&state?.visible)await apply('focus',{id:next.id||''})
  })
 }
 function search(){
  return filter({query:query.value,cable:cable.value,id:''})
 }
 function reset(){
  clearTimeout(timer);timer=null
  pending=null;editing=null;from=null;index=null;limit=75
  get('Replace').hidden=true
  get('Warnings').open=false
  rows.scrollTop=0
 }
 function replace(){
  const item=pending
  reset()
  return run(async()=>{
   const result=await (item==='demo'?apply('demo'):loadFile(item))
   if(!result?.cancelled)note(item==='demo'?'Nova Cola · Ejemplo de cableado':'Importado · '+item.name)
  })
 }
 function request(item){
  if(!item||busy)return
  if(editing){note('Termina el enlace actual antes de importar.',true);return}
  pending=item
  if(!data.rows.length)return replace()
  get('Replace').hidden=false
  control('cancelLoad').focus()
 }
 function bind(auto){
  const endpoint=selection[editing+'Key']||selection[editing]
  const offset=fields.map(f=>f.valueAsNumber)
  if(!auto&&(!choice||offset.some(x=>!Number.isFinite(x)))){
   note('Elige un objeto e indica las tres coordenadas.',true)
   return
  }
  return run(async()=>{
   await apply('bind',auto?{endpoint,id:''}:{endpoint,id:choice.id,offset})
   editing=null;index=null
   note(auto?'Enlace automático restablecido.':'Enlace actualizado · '+endpoint)
  })
 }
 function open(){
  if(panel.hidden){reset();note()}
  panel.hidden=false
  minimize(false)
  update()
 }
 function close(){
  panel.hidden=true
  reset()
  data=byId=choice=selection=null
  visible=[];results=[]
 }
 async function dismiss(){
  if(data.mode==='only')await filter({mode:'both'})
  if(data?.mode!=='only')close()
 }
 panel.onclick=e=>{
  const b=e.target.closest('button[data-ew]')
  if(!b||b.disabled||busy)return
  const action=b.dataset.ew
  switch(action){
   case 'close':return dismiss()
   case 'min':return minimize(true)
   case 'expand':return minimize(false)
   case 'import':file.click();return
   case 'demo':return request('demo')
   case 'cancelLoad':pending=null;get('Replace').hidden=true;return
   case 'replace':return replace()
   case 'json':case 'csv':return run(()=>apply('export',{format:action}))
   case 'mode':return filter({mode:b.dataset.mode})
   case 'reset':return filter(all,true)
   case 'focus':return run(()=>apply('focus',{id:selection?.id||''}))
   case 'more':limit+=75;paintRows();return
   case 'conductor':{
    const r=visible[b.dataset.index]
    from={query:data.query||'',cable:data.cable||'',id:''}
    return filter({...all,id:r.id,mode:data.mode==='only'&&r.connected?'only':'both'},r.connected)
   }
   case 'back':return filter(from||all,true)
   case 'edit':return edit(b.dataset.key)
   case 'cancelLink':editing=null;index=null;note();update();return
   case 'object':{
    const obj=results[b.dataset.index].obj
    if(choice?.id!==obj.id)pick(obj,obj.id===selection[editing+'Id']?selection[editing+'Offset']:null)
    for(const node of objects.querySelectorAll('button'))node.setAttribute('aria-pressed',String(node===b))
    return
   }
   case 'link':return bind(false)
   case 'auto':return bind(true)
  }
 }
 file.onchange=()=>{const item=file.files?.[0];file.value='';return request(item)}
 query.oninput=()=>{clearTimeout(timer);timer=setTimeout(search,120)}
 cable.onchange=()=>filter({query:query.value,cable:cable.value,id:'',mode:data.mode==='scene'?'both':data.mode},true)
 lookup.oninput=()=>{pick(null);paintObjects()}
 panel.addEventListener('keydown',e=>{
  e.stopPropagation()
  if(e.isComposing||busy)return
  if(e.key==='Escape'){
   e.preventDefault()
   if(pending)control('cancelLoad').click()
   else if(editing)control('cancelLink').click()
   else if(selection)control('back').click()
   else dismiss()
  }
  if(e.key==='Enter'&&e.target===query){e.preventDefault();search()}
  if(e.key==='Enter'&&e.target===lookup&&results.length===1){e.preventDefault();objects.querySelector('button').click()}
 })
 for(const type of ['dragenter','dragover','drop','dragleave'])panel.addEventListener(type,e=>{
  e.preventDefault();e.stopPropagation()
  if(!e.dataTransfer?.types.includes('Files'))return
  const overlay=document.querySelector('#drop')
  if(overlay)overlay.hidden=true
  const over=type==='dragenter'||type==='dragover'
  panel.classList.toggle('ewDrop',over)
  if(over)e.dataTransfer.dropEffect='copy'
  if(type==='drop'){
   minimize(false)
   if(e.dataTransfer.files.length!==1){note('Suelta un solo archivo de cableado.',true);return}
   request(e.dataTransfer.files[0])
  }
 })
 return {open,close,update}
}
