import {modelPresets,properties,runtime} from './model-runtime.js'
import {exportFMU,inspectFMU} from './fmu.js'
import {toBlocks} from './model-blocks.js'
import {mountDiagram} from './model-diagram.js'
import {drawScope} from './model-scope.js'
import {translate} from '../../editor/language.js'
const en=()=>globalThis.document?.documentElement?.lang==='en'
const ui=text=>en()?translate(text):text
const roles={input:'Entrada',parameter:'Parámetro',state:'Estado',output:'Salida'}
const num=v=>typeof v==='number'?String(+v.toPrecision(6)):'—'
const store='axis.model.v1'
export function mountModels({$,esc,icon,notice,download,signals,find,path,simulating,apply,run,selected}){
 const host=$('#models'),engine=runtime({signal:signals.read,find,path,simulating,apply})
 const bt=(id,ic,title,cls='')=>`<button data-md="${id}" class="${cls}">${icon(ic,15)}${title}</button>`
 const opts=(pairs,value)=>Object.entries(pairs).map(([v,s])=>`<option value="${esc(v)}" ${value===v?'selected':''} ${v===s?'translate="no"':''}>${esc(s)}</option>`).join('')
 const optList=(a,v)=>opts(Object.fromEntries(a.map(x=>[x,x])),v)
 let draft,dirty=false,info,history=[],lastDraw=0,current='blocks',page=0
 try{const local=localStorage.getItem(store);if(local)engine.configure(JSON.parse(local))}catch{}
 host.innerHTML=`<div class="title">${icon('ChartSpline',19,'#ff934c')} Modelos FMI <span class="mdTag">FMI 2.0 · Co-Simulation</span><div class="grow"></div>
 ${bt('load','FolderOpen','Abrir FMU / JSON')+bt('json','FileJson','JSON')+bt('fmu','Download','Exportar FMU','muted')}
 <button data-md="close" aria-label="Cerrar modelos">${icon('X')}</button></div>
 <input id="mdFile" type="file" accept=".json,.fmu,.xml" hidden>
 <div class="mdStrip">${bt('blocks','Workflow','Bloques')}<button data-md="edit">Ecuaciones</button><button data-md="links">Enlaces 3D</button><button data-md="meta">Interfaz FMI</button><div class="grow"></div>
 <select id="mdPreset" aria-label="Ejemplo de modelo"><option value="">Nuevo o ejemplo…</option><option value="filters">Filtros en paralelo</option><option value="blank">Modelo vacío</option><option value="tank">Depósito de llenado</option><option value="motor">Motor de la cinta</option></select></div>
 <div class="mdName" id="mdCommon"><input id="mdName" aria-label="Nombre del modelo" maxlength="90"><div class="grow"></div><label>Paso (s) <input id="mdStep" type="number" min=".0001" step=".0001" max="1"></label>${bt('add','Plus','Variable','muted')+bt('apply','Check','Validar y aplicar','muted')}</div>
 <section id="mdBlocks" hidden></section>
 <section id="mdEdit">
 <div class="mdScroll"><table><thead><tr><th>Tipo</th><th>Variable</th><th>Unidad</th><th>Inicial</th><th>Ecuación</th><th>Valor actual</th><th></th></tr></thead><tbody id="mdRows"></tbody></table></div>
 <div class="mdHint"><span>Estado = derivada por segundo</span> &nbsp; · &nbsp; <span>Salida = valor calculado</span> &nbsp; · &nbsp; <code>t &nbsp; pi &nbsp; + − * / ^ &nbsp; sin cos exp sqrt abs min max pow</code></div></section>
 <section id="mdLinks" hidden><div class="mdHint">Las entradas leen variables de Señales durante la simulación. Para estados y salidas, elige un destino en la escena. El valor se multiplica por la ganancia y se suma el sesgo.</div>
 <div class="mdMap"><label>Variable<select id="mdPort"></select></label><div id="mdTarget"></div><label>Ganancia<input type="number" id="mdGain" step="any"></label><label>Sesgo<input type="number" id="mdBias" step="any"></label>${bt('bind','Link','Enlazar','muted')}</div>
 <div class="mdScroll"><table><thead><tr><th>Origen</th><th>Destino</th><th>Ganancia</th><th>Sesgo</th><th></th></tr></thead><tbody id="mdMappings"></tbody></table></div><div class="mdHint">Los enlaces se guardan en la sesión actual. La vista previa se ejecuta de forma aislada y usa los valores iniciales o los de la última ejecución.</div></section>
 <section id="mdMeta" hidden><div class="mdName" id="mdInfo"></div>
 <div class="mdScroll"><table><thead><tr><th>Referencia</th><th>Variable</th><th>Causalidad</th><th>Tipo</th><th>Variabilidad</th><th>Unidad</th><th>Inicial</th></tr></thead><tbody id="mdVariables"></tbody></table></div>
 <div class="mdName"><span id="mdPages"></span>${bt('prev','ChevronLeft','Anterior')+bt('next','ChevronRight','Siguiente')}<div class="grow"></div>${bt('reopen','Pencil','Editar ecuaciones','accent')}</div><div class="mdHint" id="mdOrigin"></div></section>
 <div id="mdScope"><div class="mdRun"><strong>Monitor</strong><select id="mdPlot" aria-label="Variable de la gráfica"></select><output id="mdLive"></output><select id="mdCompare" aria-label="Comparar con otra variable"></select><output id="mdCompareLive"></output><div class="grow"></div>
 ${bt('csv','Download','CSV')+bt('reset','RotateCcw','Reiniciar')+bt('step','StepForward','Paso')+bt('play','Play','Probar','accent')+bt('sync','Link','Simular en 3D','muted')}</div>
 <svg id="mdGraph" viewBox="0 0 960 150" role="img" aria-label="Evolución temporal"></svg></div>
 <div class="mdFoot"><span id="mdStatus" role="status"></span><div class="grow"></div><span id="mdClock"></span></div>`
 const get=q=>host.querySelector(q),btn=k=>get('[data-md="'+k+'"]')
 const status=(s,bad=false)=>{$('#mdStatus').textContent=s;$('#mdStatus').classList.toggle('bad',bad)}
 const fail=e=>{status(e.message,true);if(!host.open)notice(e.message)}
 const diagram=mountDiagram({root:$('#mdBlocks'),icon,esc,status,
  changed:blocks=>{draft.blocks=blocks;changed()},
  monitor:name=>{try{commit();$('#mdPlot').value=name;channels();draw()}catch(e){fail(e)}}
 })
 function channels(second=$('#mdCompare').value){
  const names=draft.variables.map(r=>r.name).filter(n=>n!==$('#mdPlot').value)
  $('#mdCompare').innerHTML=opts({'':'Comparar…',...Object.fromEntries(names.map(x=>[x,x]))},second)
 }
 function renderRows(){
  $('#mdName').value=displayName(draft.name);$('#mdStep').value=draft.step
  $('#mdRows').innerHTML=draft.variables.map(({name,role,unit,start,expr},i)=>{
   const field=(k,v,attr='')=>`<input aria-label="${k} ${i+1}" data-k="${k}" value="${esc(v)}" ${attr}>`
   return `<tr data-row="${i}"><td><select aria-label="${ui('Tipo')} ${i+1}" data-k="role" class="md-${role}">${opts(roles,role)}</select></td>
   <td>${field('name',name,'maxlength="48"')}</td><td>${field('unit',unit,'maxlength="28"')}</td><td>${role!=='output'?field('start',start,'type="number" step="any"'):'—'}</td>
   <td>${['output','state'].includes(role)?'<div class="mdFormula"><code>'+(role==='state'?'d/dt':'=')+'</code>'+field('expr',expr,'maxlength="384" spellcheck="false"')+'</div>':'<span class="mdStatic">'+(role==='input'?'Inicial o señal externa':'Constante')+'</span>'}</td>
   <td data-value>—</td><td><button data-md="del" aria-label="Eliminar variable ${i+1}">${icon('X',14)}</button></td></tr>`
  }).join('')
 }
 function displayName(name){
  return Object.values(modelPresets).some(p=>p.name===name)?ui(name):name
 }
 function refreshDraft(keep=false){
  dirty=false;draft=structuredClone(engine.model)
  const plot=$('#mdPlot'),names=draft.variables.map(r=>r.name)
  const filters=!keep&&names.includes('baja')&&names.includes('alta')
  const choice=filters?'baja':names.includes(plot.value)?plot.value:draft.variables.findLast(v=>v.role==='output')?.name||names[0]
  plot.innerHTML=optList(names,choice)
  channels(filters?'alta':keep?$('#mdCompare').value:'')
  renderRows()
  diagram.load(draft.blocks||toBlocks(draft),keep)
 }
 function remember(){
  try{localStorage.setItem(store,JSON.stringify(engine.model))}catch{status('No se pudo guardar en el navegador. Descarga el JSON.',true)}
 }
 function changed(){
  engine.run('paused');dirty=JSON.stringify(draft)!==JSON.stringify(engine.model);info=null
  status(dirty?'Cambios pendientes. Pulsa Validar y aplicar o Probar.':'Modelo validado · Runge–Kutta de orden 4')
  draw()
 }
 function loadModel(model,keep=false,save=true,tab=model.blocks?'blocks':'edit'){
  const first=engine.configure(model)
  if(!keep)engine.links.clear()
  info=null;history=[first]
  refreshDraft(keep);status('Modelo validado · Runge–Kutta de orden 4')
  if(save)remember()
  switchTab(tab)
  return first
 }
 function commit(){if(dirty)loadModel(draft,true,true,current)}
 function sample(v,force=false){
  if(v.time===history.at(-1)?.time)history.pop()
  if(force||!history.length||v.time-history.at(-1).time>=.035)history.push(v)
  if(history.length>1500)history.shift()
  if(force||host.open&&performance.now()-lastDraw>80)draw()
  return v
 }
 function draw(){
  if(!host.open)return
  lastDraw=performance.now()
  const {time,values}=engine.read(),name=$('#mdPlot').value
  const second=$('#mdCompare').value
  const reading=n=>!n?'':dirty?'—':(num(values[n])+' '+(engine.model.variables.find(r=>r.name===n)?.unit||'')).trim()
  const running=engine.mode!=='paused',linked=engine.mode==='linked'
  btn('play').innerHTML=running?icon('Pause')+'Pausar':icon('Play')+'Probar'
  btn('sync').disabled=linked&&simulating()
  $('#mdClock').textContent=ui(linked?(simulating()?'Vinculado a Simular':'Esperando a Simular'):running?'Vista previa':'Pausa')+' · '+time.toFixed(4)+' s'
  $('#openModels').classList.toggle('on',running||host.open)
  host.querySelectorAll('[data-value]').forEach((el,i)=>el.textContent=dirty?'—':num(values[draft.variables[i].name]))
  $('#mdLive').textContent=reading(name)
  $('#mdCompareLive').textContent=reading(second)
  if(current==='blocks')diagram.sample(dirty?{}:values)
  if(current!=='meta')drawScope($('#mdGraph'),history,{time,values,running},dirty?[]:[name,second].filter(Boolean))
 }
 function portPanel(){
  const name=$('#mdPort').value,v=engine.model.variables.find(x=>x.name===name)
  const r=engine.links.get(name)
  $('#mdGain').value=r?.gain??1;$('#mdBias').value=r?.bias??0
  $('#mdTarget').innerHTML=!v?'No hay puertos disponibles':v.role==='input'?
   `<label>Variable de Señales<select id="mdSource"><option value="">Elige una señal…</option>${optList(signals.variables(),r?.source)}</select></label>`:
   `<label>Ruta u objeto<input id="mdObject" placeholder="Selecciona antes en 3D o escribe la ruta" value="${esc(r?.target||(selected()?path(selected()):''))}"></label><label>Propiedad<select id="mdProp">${opts(properties,r?.property||'x')}</select></label>`
 }
 function mappings(){
  const p=$('#mdPort')
  p.innerHTML=optList(engine.model.variables.filter(v=>v.role!=='parameter').map(v=>v.name),p.value)
  portPanel()
  $('#mdMappings').innerHTML=[...engine.links.values()].map(r=>`<tr><td>${esc(r.source||r.port)}</td><td>${esc(r.source?r.port:r.target+' · '+properties[r.property])}</td><td>${r.gain}</td><td>${r.bias}</td><td><button data-md="remove" data-port="${r.port}" aria-label="Desvincular ${r.port}">${icon('X')}</button></td></tr>`).join('')||'<tr><td colspan="5" class="mdStatic">No hay enlaces para la escena actual.</td></tr>'
 }
 function metadata(){
  info??=inspectFMU(exportFMU(engine.model))
  const {name,version,kind,variables,model}=info
  $('#mdInfo').innerHTML=`<strong translate="no">${esc(model?displayName(name):name)}</strong><span class="mdTag">FMI ${esc(version)}</span>${esc(kind)} · ${variables.length} variables`
  $('#mdVariables').innerHTML=variables.slice(page,page+100).map(v=>`<tr title="${esc(v.description)}">${[v.valueReference,v.name,v.role,v.type,v.variability,v.unit,v.start??'—'].map(x=>'<td>'+esc(x)+'</td>').join('')}</tr>`).join('')
  $('#mdPages').textContent=(page+1)+'–'+Math.min(page+100,variables.length)+(en()?' of ':' de ')+variables.length
  btn('prev').disabled=!page;btn('next').disabled=page+100>=variables.length;btn('reopen').hidden=!model
  $('#mdOrigin').textContent=model?'La FMU de Easy Twin incluye las ecuaciones editables y el código C para un importador con compilador FMI 2.0.':'Interfaz externa de solo lectura. El navegador no carga bibliotecas nativas. El modelo de Ecuaciones permanece intacto.'
  btn('fmu').disabled=btn('json').disabled=!model
 }
 function switchTab(tab){
  if(tab==='meta'){page=0;metadata()}
  else btn('fmu').disabled=btn('json').disabled=false
  if(tab==='links')mappings()
  current=tab
  host.classList.toggle('mdBlocksOpen',tab==='blocks')
  $('#mdCommon').hidden=tab!=='edit'&&tab!=='blocks'
  btn('add').hidden=tab!=='edit'
  for(const key of ['blocks','edit','links','meta']){
   btn(key).classList.toggle('active',tab===key)
   btn(key).setAttribute('aria-pressed',String(tab===key))
   $('#md'+key[0].toUpperCase()+key.slice(1)).hidden=tab!==key
  }
  $('#mdScope').hidden=tab==='meta'
  if(tab==='blocks'&&host.open&&!dirty)diagram.fit()
  if(tab==='edit'&&draft.blocks)status('Ecuaciones de los bloques. Al editar las fórmulas se reconstruirá el diagrama con bloques de fórmula.')
  draw()
 }
function action(name,p={}){
  if(name==='model.open'){
   if(p.preset)loadModel(modelPresets[p.preset],false,false,p.tab||(p.preset==='filters'?'blocks':'edit'))
   else if(p.tab&&p.tab!==current)commit()
   if(p.plot!==undefined){
    if(!engine.model.variables.some(v=>v.name===p.plot))throw Error('Variable desconocida · '+p.plot)
    $('#mdPlot').value=p.plot
    channels()
    if(current==='meta')current='edit'
   }
   if(!host.open)host.showModal()
   $('#openModels').classList.add('on');switchTab(p.tab||current)
   return {open:true,tab:current,plot:$('#mdPlot').value,samples:history.length}
  }
  if(name==='model.preset'||name==='model.set')return loadModel(name==='model.set'?p.model:modelPresets[p.preset])
  if(name==='model.get')return {model:engine.model,links:[...engine.links.values()],mode:engine.mode,...engine.read()}
  if(name==='model.inspect'){
   const f=info||inspectFMU(exportFMU(engine.model)),offset=p.offset||0
   return {name:f.name,kind:f.kind,version:f.version,editable:!!f.model,count:f.variables.length,variables:f.variables.slice(offset,offset+Math.min(p.limit||100,200))}
  }
  if(name==='model.read')return engine.read()
  if(dirty)throw Error('Aplica primero los cambios del editor FMI.')
  if(name==='model.map'){
   engine.bind(p);if(current==='links')mappings()
   return {links:[...engine.links.values()]}
  }
  if(name==='model.export'){
   const format=p.format||'fmu',file=engine.model.name.replace(/[^\p{L}\d _-]/gu,'_')+'.'+format
   let data
   if(format==='json')data=JSON.stringify(engine.model,null,2)
   else if(format==='csv')data=['time,'+engine.model.variables.map(v=>v.name).join(','),...history.map(r=>[r.time,...Object.values(r.values)].join(','))].join('\r\n')
   else data=exportFMU(engine.model)
   download(data,file);return {downloadRequested:file}
  }
  if(name==='model.reset'){const first=engine.reset(p.inputs);history=[];return sample(first,true)}
  if(name==='model.step'){
   engine.run('paused')
   const samples=[]
   const state=engine.advance(p.seconds,p.inputs,undefined,samples)
   history=history.concat(samples).slice(-1499)
   return sample(state,true)
  }
  if(name==='model.run'){
   engine.run(!p.enabled?'paused':p.linked?'linked':'preview')
   draw()
   status(engine.mode==='paused'?'Modelo en pausa':p.linked?'Enlace activo durante Simular':'Prueba local sin enlaces 3D')
   return {mode:engine.mode,...engine.read()}
  }
  throw Error('Comando de modelo desconocido.')
 }
 function safe(f){return async e=>{try{await f(e)}catch(e){fail(e)}}}
 $('#openModels').onclick=safe(()=>action('model.open'))
 host.addEventListener('close',()=>{
  if(engine.mode==='preview')engine.run('paused')
  $('#openModels').classList.toggle('on',engine.mode==='linked')
 })
 host.addEventListener('input',e=>{
  const el=e.target,k=el.dataset.k
  if(k){
   const v=draft.variables[+el.closest('tr').dataset.row]
   // A hand-edited equation supersedes the expression generated by a block.
   // Keep the visual graph for simple input/parameter and unit changes.
   if(draft.blocks){
    const node=draft.blocks.nodes.find(n=>n.name===v.name)
    if(k==='unit'&&node)node.unit=el.value
    else if(k==='start'&&node&&Object.hasOwn(node,'start'))node.start=el.valueAsNumber
    else delete draft.blocks
   }
   v[k]=k==='start'?el.valueAsNumber:el.value
   if(k==='role'){if(!v.expr)v.expr='0';renderRows()}
  }else if(el.id==='mdName')draft.name=el.value
  else if(el.id==='mdStep')draft.step=el.valueAsNumber
  else return
  changed()
 })
 $('#mdPreset').onchange=safe(e=>{
  const key=e.target.value;e.target.value=''
  if(key)loadModel(modelPresets[key],false,false,key==='filters'||current==='blocks'?'blocks':'edit')
 })
 $('#mdFile').onchange=safe(async e=>{
  const f=e.target.files[0];e.target.value=''
  if(!f)return
  const json=/\.json$/i.test(f.name)
  if(f.size>(json?1:128)*1024*1024)throw Error('El archivo es demasiado grande.')
  if(json){loadModel(JSON.parse(await f.text()));return}
  const parsed=inspectFMU(new Uint8Array(await f.arrayBuffer()))
  if(parsed.model)loadModel(parsed.model)
  info=parsed;switchTab('meta')
  status(parsed.model?'FMU cargada · puedes editar sus ecuaciones':'Interfaz abierta para inspección · solo lectura')
 })
 $('#mdPort').onchange=portPanel
 $('#mdPlot').onchange=()=>{channels();draw()}
 $('#mdCompare').onchange=draw
 host.addEventListener('click',safe(async e=>{
  const b=e.target.closest('button[data-md]')
  if(!b)return
  const key=b.dataset.md
  if(key==='close'){host.close();return}
  if(key==='load'){$('#mdFile').click();return}
  if(key==='del'||key==='add'){
   delete draft.blocks
   if(key==='add'){
    if(draft.variables.length>=48)throw Error('El límite es de 48 variables.')
    let i=1
    while(draft.variables.some(v=>v.name==='y'+i))i++
    draft.variables.push({role:'output',name:'y'+i,start:0,unit:'',expr:'0'})
   }else draft.variables.splice(+b.closest('tr').dataset.row,1)
   renderRows();changed()
   if(key==='add')get('#mdRows tr:last-child [data-k="name"]').select()
   return
  }
  if(key==='reopen'){switchTab(draft.blocks?'blocks':'edit');return}
  if(key===current)return
  if(key==='prev'||key==='next'){page+=key==='next'?100:-100;metadata();return}
  commit()
  switch(key){
   case 'blocks':case 'edit':case 'links':case 'meta':switchTab(key);break
   case 'apply':remember();status('Modelo validado y guardado en este navegador.');break
   case 'play':action('model.run',{enabled:engine.mode==='paused'});break
   case 'sync':
    if(!simulating())await run()
    if(!simulating())throw Error('Inicia Simular en una escena con cuerpos o ejes.')
    await signals.tick(true)
    action('model.run',{enabled:true,linked:true});host.close();break
   case 'step':case 'reset':action('model.'+key);status(key==='step'?'Avance de un paso':'Modelo reiniciado');break
   case 'json':case 'fmu':case 'csv':action('model.export',{format:key});status(key==='fmu'?'FMU de código fuente · requiere compilador en el importador externo.':'Descarga solicitada.');break
   case 'bind':
    if($('#mdObject')&&!$('#mdObject').value.trim())throw Error('Escribe un nombre único o una ruta de objeto.')
    action('model.map',{port:$('#mdPort').value,source:$('#mdSource')?.value,target:$('#mdObject')?.value.trim(),property:$('#mdProp')?.value,gain:$('#mdGain').valueAsNumber,bias:$('#mdBias').valueAsNumber})
    status('Enlace guardado para esta escena.');break
   case 'remove':action('model.map',{port:b.dataset.port,remove:true});status('Enlace eliminado.');break
  }
 }))
 $('#mdVariables').setAttribute('translate','no')
 globalThis.document?.addEventListener?.('easy-twin-language',()=>{
  $('#mdName').value=displayName(draft.name)
  if(current==='meta'&&host.open)metadata()
  draw()
 })
 history=[engine.read()];refreshDraft();status('Modelo validado · Runge–Kutta de orden 4')
 return {action,tick(dt){
  try{const state=engine.tick(dt);if(state)sample(state);else if(host.open&&engine.mode==='linked'&&performance.now()-lastDraw>250)draw()}
  catch(e){draw();$('#openModels').classList.toggle('on',host.open);fail(e)}
 },sceneChange(){
  engine.links.clear()
  if(engine.mode==='linked')engine.run('paused')
  if(current==='links')mappings()
  $('#openModels').classList.toggle('on',host.open||engine.mode!=='paused')
 }}
}

