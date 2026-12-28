import {profiles} from './safety-rules.js'

const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const profileById=id=>profiles.find(p=>p.id===id)
const priorities={high:'Alta',medium:'Media',info:'Informativa'}
const labels={robots:'Robots',guards:'Resguardos',gates:'Accesos',stops:'Paradas',vehicles:'Vehículos',people:'Personas',joints:'Articulaciones',connections:'Conexiones',probes:'Direcciones sondeadas',openProbes:'Direcciones abiertas'}
const metrics=r=>Object.entries(r.metrics||{}).filter(([k,v])=>Object.hasOwn(labels,k)&&Number.isFinite(v)).map(([k,v])=>[labels[k],v])
const date=r=>Number.isFinite(+new Date(r.at))?new Date(r.at).toLocaleString('es-ES'):'Fecha sin registrar'
const status=f=>f.status==='observed'?'Observado en la escena':'Por verificar'
const proposalName=p=>p.type==='guard'?'Resguardo provisional. Los tramos con obstáculos se sustituyen por marcadores.':'Marcador de revisión'
const limits='Revisión preliminar a partir de la escena y de fichas públicas. Consulta las normas completas y valida la instalación con personal competente. Este informe no certifica la conformidad ni autoriza la puesta en marcha.'
const stale='La revisión ha quedado desactualizada. Repite el análisis antes de tomar decisiones.'
const sources=p=>p.sources.filter(s=>/^https:\/\/[^\s<>]+$/i.test(s.url))
const list=rows=>'<ul>'+rows.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>'
const number=i=>String(i+1).padStart(2,'0')
function locationLabel(location){
 if(!location)return 'Revisión documental'
 if(location.kind==='perimeter'&&location.rays?.length){
  const open=location.rays.filter(ray=>!ray.hit)
  const sectors=[...new Set(open.map(ray=>ray.sector))]
  return open.length?'Direcciones abiertas en '+sectors.join(', '):'Perímetro sondeado en '+location.rays.length+' direcciones'
 }
 if(location.segment)return 'Separación medida entre dos objetos'
 if(location.points?.length)return location.points.length===1?'Un punto de revisión':location.points.length+' puntos de revisión'
 return 'Ubicación en la escena'
}

// Quotes from the scene, documents and AI are data. Never render HTML or
// Markdown supplied by a model, including in the printable or downloaded report.
function reportSections(r){
 const p=profileById(r.profile.id)
 const count=metrics(r).map(([k,v])=>k+' · '+v).join('     ')
 return [
  ['Revisión de seguridad · Easy Twin',p.title,date(r),r.stale?stale:'',limits,p.limits],
  ['Alcance',p.scope,...p.checks],
  ['Contexto aportado',r.context||'Sin documentación adicional.'],
  ['Análisis local',r.summary,count,'La prioridad indica por dónde empezar a revisar. Una observación no basta para declarar un incumplimiento.'],
  ...r.findings.map((f,i)=>['Hallazgo '+(i+1),f.title,status(f)+' · Prioridad '+priorities[f.severity],
   locationLabel(f.location)+(f.location?' · En Easy Twin, abre el hallazgo '+number(i)+' de esta revisión y pulsa «Ver en escena».':''),f.observation,
   ...(f.objects||[]).map(o=>'Objeto · '+o.name+' ('+o.id+')'),'Medida propuesta · '+f.action,
   f.proposal?'Borrador 3D disponible · '+proposalName(f.proposal):'']),
  ['Revisión de Copilot',r.ai||'Sin revisión de Copilot.'],
  ['Evidencias que conviene comprobar',...p.evidence],
  ['Referencias consultables',...sources(p).map(s=>s.title+'\n'+s.url)]
 ]
}
export function safetyReportMarkdown(r){
 // Dynamic content stays literal, including markup and AI-supplied links.
 // Only reference URLs from the curated profile are published as links.
 const plain=s=>String(s).split(/\r\n?|\n/).map(line=>esc(line.trim())
  .replace(/([\\`*_[\]{}#+!|~]|^[-=])/g,'\\$1').replace(/^(\d+)([.)])/,'$1\\$2')
  .replace(/:(?=\/\/)/g,'&#58;').replaceAll('@','&#64;').replace(/\bwww\./gi,'www&#46;')
 ).join('  \n')
 const sections=reportSections(r)
 return sections.map(([title,...lines],i)=>
  (i?'## ':'# ')+title+'\n\n'+(i===sections.length-1?
   sources(profileById(r.profile.id)).map(s=>'- ['+plain(s.title)+'](<'+s.url+'>)').join('\n'):
   lines.filter(Boolean).map(plain).join('\n\n'))
 ).join('\n\n')+'\n'
}
function download(r){
 const url=URL.createObjectURL(new Blob([safetyReportMarkdown(r)],{type:'text/markdown;charset=utf-8'}))
 try{
  const a=document.createElement('a')
  a.href=url
  a.download='easy-twin-revision-'+profileById(r.profile.id).id+'.md'
  a.click()
 }finally{setTimeout(()=>URL.revokeObjectURL(url),30000)}
}
function printReport(r){
 const article=document.createElement('article')
 article.id='safetyPrintable'
 article.innerHTML=reportSections(r).map(([title,...lines],i)=>
  `<section><h${i?2:1}>${esc(title)}</h${i?2:1}>${lines.filter(Boolean).map(s=>'<p>'+esc(s)+'</p>').join('')}</section>`
 ).join('')
 document.body.append(article)
 try{window.print()}finally{article.remove()}
}

export function mountSafety({icon,read,audit,focus,preview,confirm,clear,ask,locate:locateFinding,unlocate}){
 const dialog=document.createElement('dialog')
 dialog.id='safetyPanel'
 dialog.setAttribute('aria-labelledby','safetyTitle')
 const q=s=>dialog.querySelector(s)
 const groups=[
  ['Máquinas e instalaciones',['machinery','robots','guards','controls','mobile','eu']],
  ['Ciberseguridad',['ot','nis2','nist']]
 ]
 dialog.innerHTML=`<div class="sfHead">
  ${icon('ShieldQuestionMark',20)}<h2 id="safetyTitle">Revisión de seguridad</h2>
  <div id="safetyExport" hidden>
   <button id="safetyDownload" title="Descargar informe en Markdown" aria-label="Descargar informe en Markdown">${icon('FileDown',15)}<span>Markdown</span></button>
   <button id="safetyPrint" title="Imprimir informe o guardar como PDF" aria-label="Imprimir informe o guardar como PDF">${icon('Printer',15)}<span>Imprimir</span></button>
  </div>
  <button id="safetyFold" aria-controls="safetyInspect" aria-expanded="true" aria-label="Contraer tarjeta" title="Contraer tarjeta" hidden>${icon('ChevronDown',16)}</button>
  <button id="safetyClose" aria-label="Cerrar revisión" title="Cerrar (Esc)">${icon('X',17)}</button>
 </div>
 <div id="safetyMain">
  <div class="sfSetup">
   <label for="safetyProfile">Perfil de revisión</label>
   <select id="safetyProfile" autofocus>${groups.map(([group,ids])=>
    `<optgroup label="${group}">${ids.map(profileById).filter(Boolean).map(p=>`<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</optgroup>`
   ).join('')}</select>
   <div id="safetyScope"></div>
   <label for="safetyContext">País, uso y documentación <small>Opcional</small></label>
   <textarea id="safetyContext" rows="4" maxlength="3000" spellcheck="false" placeholder="España, 2026. Célula de paletizado. Extracto de un plano o del procedimiento de acceso…" aria-describedby="safetyPrivacy"></textarea>
   <p id="safetyPrivacy">Omite claves y datos sensibles. El análisis local usa la escena. Copilot podrá leer el contexto cuando le pidas la revisión.</p>
   <button id="safetyRun" class="btn accent">${icon('ScanSearch',16)}Analizar escena</button>
   <p class="sfTip">${icon('Info',14)}Los cambios 3D son borradores y requieren tu aprobación.</p>
   <div id="safetySources"></div>
  </div>
  <div class="sfResults" id="safetyResults" tabindex="-1" aria-label="Resultados de la revisión"></div>
 </div>
 <div id="safetyInspect" hidden></div>
 <p id="safetyNotice" role="status" aria-live="polite"></p>`
 document.body.append(dialog)
 const select=q('#safetyProfile'),context=q('#safetyContext'),results=q('#safetyResults'),note=q('#safetyNotice')
 const inspect=q('#safetyInspect'),main=q('#safetyMain')
 let filter='all',mode=null,busy=false,lastReport='',displayedKey='',markerVisible=false,request=0
 function notice(value='',error=false){
  note.textContent=value
  note.classList.toggle('sfError',error)
 }
 function matched(){
  const {report:r}=read()
  return r&&select.value===r.profile.id&&context.value.trim()===(r.context||'').trim()?r:null
 }
 function relevant(){
  const r=matched()
  if(!r||r.stale||key(r)!==displayedKey)throw Error(stale)
  return r
 }
 function key(r){return r?JSON.stringify([r.profile.id,r.at,r.context]):''}
 function setup(p){
  select.title=p.title
  q('#safetyScope').innerHTML=`<h3>${esc(p.title)}</h3><p>${esc(p.scope)}</p>`
  q('#safetySources').innerHTML=`<details><summary>${icon('BookOpen',14)}Fuentes del perfil (${sources(p).length})${icon('ChevronRight',14)}</summary>
    ${sources(p).map(({title,url})=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${icon('ExternalLink',13)}${esc(title)}</a>`).join('')}
   </details>`
 }
 function severity(f){
  const level=Object.hasOwn(priorities,f.severity)?f.severity:'info'
  return `<span class="sfPriority sf-${level}">Prioridad ${priorities[level].toLowerCase()}</span>`
 }
 function finding(f,i,disabled){
  return `<article class="sfFinding" id="sfFinding${i}" tabindex="-1">
    <div class="sfMeta"><span>${number(i)} · ${status(f)}</span>${severity(f)}</div>
    <h4>${esc(f.title)}</h4><p>${esc(f.observation)}</p>
    ${f.objects?.length?`<div class="sfTargets">${f.objects.map((o,j)=>
     `<button data-focus="${i}" data-idx="${j}" ${disabled} title="Enfocar ${esc(o.name)}" aria-label="Enfocar ${esc(o.name)}">${icon('Focus',14)}<span>${esc(o.name)}</span></button>`).join('')}</div>`:''}
    <p class="sfAction"><b>Qué revisar</b> ${esc(f.action)}</p>
    <div class="sfActions">
     ${f.location?`<button class="btn accent" data-locate="${i}" ${disabled}>${icon('MapPin',15)}Ver en escena</button>`:
      `<span>${icon('FileText',14)}Revisión documental</span>`}
     ${f.proposal?`<button class="btn muted sfPreview" data-preview="${i}" ${disabled}>${icon('Box',15)}Ver borrador 3D</button>`:''}
    </div>
   </article>`
 }
 // The model supplies prose only. Navigation is built from the original audit,
 // with stable 1-based report numbers even when the list is filtered.
 function shortcuts(r,disabled){
  if(!r.findings.length)return ''
  return `<div class="sfShortcuts" role="group" aria-label="Ir al hallazgo"><b>Ir al hallazgo</b>${r.findings.map((f,i)=>{
   const label=(f.location?'Ver en escena':'Revisión documental')+' · '+number(i)+' · '+f.title
   return `<button ${f.location?'data-locate':'data-article'}="${i}" ${f.location?disabled:''} title="${esc(label)}" aria-label="${esc(label)}">${icon(f.location?'MapPin':'FileText',13)}${number(i)}</button>`
  }).join('')}</div>`
 }
 function render(){
  const p=profileById(select.value),r=matched()
  const disabled=r?.stale?'disabled':''
  const checks=`<h3>${icon('ListChecks',17)}Criterios de revisión</h3>${list(p.checks)}`
  const evidence=`<h3>${icon('ClipboardList',17)}Evidencias que conviene comprobar</h3>${list(p.evidence)}`
  displayedKey=key(r)
  q('#safetyExport').hidden=!r||!!mode
  q('#safetyRun').innerHTML=r?icon('RefreshCw',15)+'Repetir análisis':icon('ScanSearch',16)+'Analizar escena'
  if(!r){
   results.innerHTML=`<div class="sfKicker">Antes del análisis</div>${checks}${evidence}
    <div class="sfBounds"><b>Límites de la revisión</b><p>${esc(p.limits)}</p><p>${limits}</p></div>`
   return
  }
  const filters=[['all','Todos'],['observed','Observados'],['unknown','Por verificar']]
  const matches=(f,k)=>k==='all'||f.status===k
  results.innerHTML=`<div class="sfKicker">Informe local · ${esc(date(r))}</div>
   ${r.stale?`<p class="sfStale">${icon('TriangleAlert',16)}${stale}</p>`:''}
   <h3 id="safetySummary">${esc(r.summary)}</h3>
   <div class="sfMetrics">${metrics(r).map(([k,v])=>`<span>${k} <strong>${v}</strong></span>`).join('')}</div>
   <div class="sfCopilot">
    ${r.ai?`<h3>${icon('Sparkles',16)}Revisión de Copilot</h3>${shortcuts(r,disabled)}<div class="sfAI">${esc(r.ai)}</div>`:''}
    <button id="safetyAsk" class="btn muted" ${disabled}>${icon('Sparkles',16)}${r.ai?'Volver a consultar a Copilot':'Pedir revisión a Copilot'}</button>
    <p>Enviarás el informe y el contexto como texto al proveedor seleccionado, Codex o Claude Code. La respuesta es orientativa.</p>
   </div>
   <div class="sfFilters" role="group" aria-label="Filtrar hallazgos">${filters.map(([k,label])=>
    `<button data-filter="${k}" aria-pressed="${k===filter}">${label} · ${r.findings.filter(f=>matches(f,k)).length}</button>`).join('')}</div>
   <p class="sfHelp">La prioridad indica por dónde empezar a revisar. Las observaciones por sí solas no demuestran un incumplimiento.</p>
   ${r.findings.map((f,i)=>matches(f,filter)?finding(f,i,disabled):'').join('')||'<p class="sfEmpty">No hay hallazgos en esta selección. Comprueba también la documentación y la instalación real.</p>'}
   <details><summary>${icon('ListChecks',15)}Criterios aplicados${icon('ChevronRight',14)}</summary>${list(p.checks)}</details>
   ${evidence}<div class="sfBounds"><b>Límites de la revisión</b><p>${esc(p.limits)}</p><p>${limits}</p></div>`
 }
 function validPreview(){
  const r=matched(),{previewId}=read()
  return mode?.kind==='draft'&&r&&!r.stale&&mode.key===key(r)&&previewId===mode.id&&
   JSON.stringify(r.findings.find(f=>f.id===mode.id)?.proposal)===mode.spec
 }
 function showArticle(i){
  if(!matched()?.findings[i])return
  const selector='#sfFinding'+i
  if(!q(selector)){filter='all';render()}
  const card=q(selector)
  card?.focus({preventScroll:true})
  card?.scrollIntoView({block:'nearest'})
 }
 function releaseLocation(){
  ++request
  if(!markerVisible)return
  markerVisible=false
  unlocate()
 }
 async function locate(id){
  const {report:r,previewId}=read()
  if(!r)throw Error('Analiza la escena primero.')
  if(r.stale)throw Error(stale)
  const f=r.findings.find(item=>item.id===id)
  if(!f)throw Error('No se encuentra el hallazgo en la revisión actual.')
  if(!f.location)throw Error('Este hallazgo requiere revisión documental. No tiene una ubicación medida.')
  if(previewId!=null)throw Error('Cierra la vista previa del borrador antes de localizar otro hallazgo.')
  const ticket=++request,source=key(r)
  markerVisible=true
  try{
   const result=await locateFinding(id)
   // Ignore late completions if the user left the inspector or navigated again.
   if(ticket!==request)return
   const current=read().report
   if(!current||current.stale||key(current)!==source)throw Error(stale)
   if(!dialog.open||displayedKey!==source){
    select.value=r.profile.id
    context.value=r.context||''
    displayedKey=lastReport=source
    filter='all'
    setup(r.profile)
   }
   notice()
   setMode({kind:'location',id,key:source})
   return result
  }catch(error){
   if(ticket===request){
    releaseLocation()
    if(mode?.kind==='location')setMode(null)
   }
   throw error
  }
 }
 function fold(collapsed){
  const toggle=q('#safetyFold')
  const label=collapsed?'Mostrar tarjeta':'Contraer tarjeta'
  toggle.hidden=mode?.kind!=='location'
  toggle.title=label
  toggle.setAttribute('aria-label',label)
  toggle.setAttribute('aria-expanded',String(!collapsed))
  inspect.hidden=collapsed||!mode
 }
 function showLocation(){
  const r=matched()
  const i=r?.findings.findIndex(f=>f.id===mode.id)??-1
  if(!r||i<0||r.stale||mode.key!==key(r)){
   setMode(null)
   notice(stale,true)
   return
  }
  const f=r.findings[i]
  const stops=r.findings.map((item,k)=>item.location?k:-1).filter(k=>k>=0)
  const position=stops.indexOf(i)
  const previous=stops[position-1],next=stops[position+1]
  q('#safetyTitle').textContent='Hallazgo '+number(i)+' · Seguridad'
  inspect.innerHTML=`<div class="sfRoute" role="group" aria-label="Hallazgos con ubicación">
    <button data-locate="${previous??''}" ${previous==null?'disabled':''} aria-label="Hallazgo anterior">${icon('ChevronLeft',15)}Anterior</button>
    <span>${position+1} de ${stops.length}</span>
    <button data-locate="${next??''}" ${next==null?'disabled':''} aria-label="Hallazgo siguiente">Siguiente${icon('ChevronRight',15)}</button>
   </div>
   <div class="sfMeta"><span>${status(f)}</span>${severity(f)}</div>
   <h3 aria-live="polite">${esc(f.title)}</h3>
   <p class="sfWhere">${icon('MapPin',14)}${esc(locationLabel(f.location))}</p>
   <p>${esc(f.observation)}</p>
   <p class="sfAction"><b>Medida propuesta</b>${esc(f.action)}</p>
   ${f.proposal?`<button class="btn muted sfPreview" data-preview="${i}">${icon('Box',15)}Ver borrador 3D</button>`:''}
   <button class="btn muted" id="safetyBack">${icon('ArrowLeft',15)}Volver al informe</button>`
 }
 function showInspect(){
  if(mode.kind==='location')return showLocation()
  const {kind,title,draft}=mode
  const pending=kind==='draft'
  inspect.innerHTML=`<div class="sfKicker">${pending?'Borrador 3D · Sin aplicar':'Objeto de la escena'}</div>
   <h3>${esc(title)}</h3>
   ${pending?`<p>${draft?`${Number(draft.panels)||0} paneles · ${Number(draft.markers)||0} marcadores${draft.metres>0?' · '+Number(draft.metres).toLocaleString('es-ES')+' m':''}`:esc(mode.label)}</p>
    ${draft?.notes?.length?`<details ${draft.notes.length<=2?'open':''}><summary>${icon('Info',14)}Notas de la propuesta (${draft.notes.length})${icon('ChevronRight',14)}</summary>${list(draft.notes)}</details>`:''}
    <p>Verifica los accesos, las distancias y las interferencias. El borrador no acredita una protección real.</p>
    <strong>¿Quieres añadir el borrador a la escena?</strong>
    <button class="btn accent" id="safetyConfirm" ${validPreview()?'':'disabled'}>${icon('Plus',15)}Añadir borrador a la escena</button>`:''}
   <button class="btn muted" id="safetyBack">${icon('ArrowLeft',15)}${pending?'Descartar y volver al informe':'Volver al informe'}</button>`
  if(pending&&!validPreview())notice(stale,true)
 }
 function setMode(next){
  // The compact, non-modal inspector leaves the viewport available for orbit.
  // Never focus confirmation on entry. A second human click is required.
  if(next?.kind!=='location')releaseLocation()
  if(dialog.open)dialog.close()
  mode=next
  q('#safetyTitle').textContent='Revisión de seguridad'
  main.hidden=!!mode
  fold(false)
  dialog.classList.toggle('sfCompact',!!mode)
  if(mode){
   q('#safetyExport').hidden=true
   showInspect()
   if(!mode)return
   inspect.scrollTop=0
   dialog.show()
   q('#safetyBack').focus({preventScroll:true})
  }else{
   render()
   dialog.showModal()
  }
 }
 function close(){
  releaseLocation()
  if(mode?.kind==='draft'||read().previewId!=null)clear()
  mode=null
  dialog.close()
 }
 function back(){
  const index=mode?.kind==='location'?matched()?.findings.findIndex(f=>f.id===mode.id):-1
  if(mode?.kind==='draft')clear()
  setMode(null)
  if(index>=0)showArticle(index)
 }
 function open(profileId){
  if(mode||read().previewId!=null)close()
  const {report:r}=read()
  const p=profileById(profileId||r?.profile.id||select.value||'robots')
  if(!p)throw Error('Perfil de revisión desconocido.')
  if(key(r)!==lastReport)context.value=r?.context||''
  lastReport=key(r)
  select.value=p.id
  filter='all'
  setup(p)
  notice()
  setMode(null)
  results.scrollTop=main.scrollTop=0
 }
 function update(){
  if(!dialog.open)return
  if(mode)return showInspect()
  render()
 }
 select.value=profileById('robots')?'robots':profiles[0].id
 select.onchange=()=>{
  filter='all'
  notice()
  setup(profileById(select.value))
  render()
  results.scrollTop=0
 }
 context.oninput=()=>{
  notice()
  if(displayedKey!==key(matched()))render()
 }
 dialog.oncancel=e=>{e.preventDefault();close()}
 dialog.onclose=()=>{if(!dialog.open&&(mode||markerVisible))close()}
 dialog.onkeydown=e=>e.stopPropagation()
 document.addEventListener('keydown',e=>{
  if(mode&&e.key==='Escape'&&dialog.open){
   e.preventDefault();e.stopPropagation()
   notice()
   back()
  }
 },true)
 dialog.onclick=async event=>{
  const button=event.target.closest('button')
  if(!button||button.disabled||busy)return
  notice()
  busy=true
  try{
   if(button.id==='safetyClose')return close()
   if(button.id==='safetyBack')return back()
   if(button.id==='safetyFold')return fold(!inspect.hidden)
   if(button.dataset.article!=null)return showArticle(Number(button.dataset.article))
   if(button.id==='safetyRun'){
    const r=audit(select.value,context.value.trim())
    lastReport=key(r);filter='all'
    render()
    results.scrollTop=0
    results.focus({preventScroll:true})
    results.scrollIntoView({block:'nearest'})
    return
   }
   if(button.id==='safetyDownload')return download(matched())
   if(button.id==='safetyPrint')return printReport(matched())
   if(button.dataset.filter){
    filter=button.dataset.filter
    render()
    q('[data-filter="'+filter+'"]').focus({preventScroll:true})
    return
   }
   if(!event.isTrusted)return
   const r=relevant()
   if(button.id==='safetyAsk'){
    close()
    try{await ask()}catch(e){if(!dialog.open)open();throw e}
   }else if(button.dataset.locate!=null){
    await locate(r.findings[button.dataset.locate].id)
   }else if(button.dataset.focus!=null){
    const target=r.findings[button.dataset.focus].objects[button.dataset.idx]
    await focus(target.id)
    setMode({kind:'focus',title:target.name})
   }else if(button.dataset.preview!=null){
    const f=r.findings[button.dataset.preview]
    if(mode?.kind==='location')back()
    const draft=await preview(f.id)
    setMode({kind:'draft',id:f.id,title:f.title,label:proposalName(f.proposal),key:key(r),
     spec:JSON.stringify(f.proposal),draft:read().previewDraft||draft?.userData?.safetyDraft||draft})
   }else if(button.id==='safetyConfirm'){
    if(!validPreview())throw Error(stale)
    await confirm(mode.id,event)
    if(read().previewId!=null)clear()
    setMode(null)
    notice('Borrador añadido. Repite el análisis y revisa la solución con personal competente.')
   }
  }catch(error){
   if(mode?.kind==='draft'&&!validPreview())showInspect()
   notice(error.message||String(error),true)
  }finally{busy=false}
 }
 return {open,close,update,locate}
}
