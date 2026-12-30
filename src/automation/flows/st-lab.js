import {createST,lintST,stTypes,stBlockExample} from './structured-text.js'
import {codeEditor,splitter} from './st-editor.js'
import {completionMenu} from './st-completion.js'
import {navigator as symbolNavigator} from './st-navigator.js'
import {paintMonitor} from './st-monitor.js'
import {stError} from './st-localize.js'

const tr=(es,en)=>globalThis.document?.documentElement?.lang==='en'?en:es
const asText=n=>typeof n==='boolean'?String(n).toUpperCase():typeof n==='object'?JSON.stringify(n):String(n)
const rows=values=>Object.entries(values).map(([k,v])=>k+' = '+asText(v)).join('\n')
const reference=v=>typeof v==='string'&&v.startsWith('$')
export function stExample(){
 return {
  inputs:{level:35,target:60},
  code:tr('// Control de nivel (%)','// Tank level control (%)')+
   '\ngap := target - level;\nIF gap > 0 THEN\n  fill := TRUE;\nELSE\n  fill := FALSE;\nEND_IF;'
 }
}
function parseInputs(text){
 let data
 try{data=JSON.parse(text)}
 catch{throw Error(tr('Revisa el JSON de entradas.','Check the input JSON.'))}
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error(tr('Usa un objeto JSON para las entradas.','Use a JSON object for inputs.'))
 return data
}
export function testInputs({code,inputs}){
 const entries=Object.entries(inputs||{})
 const bindings=Object.fromEntries(entries.filter(([,v])=>reference(v)))
 const {symbols}=Object.keys(bindings).length?lintST(code,{}):{symbols:[]}
 const bool=new Set(symbols.filter(s=>s.scope===symbols[0].scope&&s.role==='input'&&s.type==='BOOL').map(s=>s.name.toUpperCase()))
 const values=Object.fromEntries(entries.map(([k,v])=>[k,reference(v)?bool.has(k.toUpperCase())?false:0:v]))
 return {bindings,values}
}
export function validatedNode(code,inputs,bindings,dtMs){
 const issue=lintST(code,inputs).diagnostics.find(d=>d.severity==='error')
 if(issue)throw issue
 return {code,inputs:{...inputs,...bindings},dtMs}
}

// Scans run in the finite interpreter. No device, scene or graph commands.
// A binding such as $sensor.value is retained when trying literal test values.
export function stLab({icon,close,insert,download,tour=false,host,node,example:initial='simple'}){
 const scans=!tour||initial==='block'
 const panel=document.createElement('section')
 panel.id='stLab';panel.setAttribute('translate','no');panel.setAttribute('aria-labelledby','stTitle')
 panel.className=tour?'stTour':''
 panel.innerHTML=`${tour?'':'<div id="stHeight" role="separator" aria-orientation="horizontal" tabindex="0"></div>'}
 <div class="stTop">${icon('CodeXml',18,'#c7abff')}<strong id="stTitle">Structured Text</strong>
 ${tour?'':`<input type="file" id="stImport" hidden accept=".st,.txt"><button id="stOpen">${icon('FolderOpen',16)}</button>
 <button id="stDownload">${icon('Download',16)} .st</button>`}
 <button class="btn accent" id="stRun">${icon('Play',14)}<span></span><kbd>Ctrl ↵</kbd></button>
 ${tour?'':`<button id="stInsert">${icon('Plus',15)}<span></span></button>
 <button id="stMax"></button><button id="stClose">${icon('X',16)}</button>`}</div>
 ${!scans?'':`<div class="stTools"><select id="stExample" ${tour?'disabled':''}><option value="simple"></option><option value="block"></option><option value="custom" hidden></option></select>
 <label><span id="stPeriod"></span> <input type="number" id="stScanMs" value="100" step="1" min="1" max="60000"> ms</label>
 <small id="stCycle"></small><div class="stPlayback">${tour?'':'<button id="stAuto" type="button" aria-pressed="false"></button>'}<button id="stReset">${icon('RotateCcw',14)}<span></span></button></div></div>`}
 <div class="stGrid">
 <div class="stEditor"><div class="stCaption"><label for="stCode"></label><button id="stComplete" type="button"></button><small id="stPosition"></small></div>
 <div class="stDocument"><div aria-hidden="true"><div id="stLines"></div></div>
 <div class="stView"><pre aria-hidden="true" id="stPaint"><i id="stMark" hidden></i></pre><textarea id="stCode" maxlength="65536" autocomplete="off" spellcheck="false" wrap="off" aria-autocomplete="list" aria-controls="stSuggestions"></textarea>
 <div id="stSuggestions" role="listbox" hidden></div></div></div>
 </div>
 <div id="stWidth" role="separator" aria-orientation="vertical" tabindex="0"></div>
 <div class="stData">
 <label><span></span><textarea id="stInputs" maxlength="8192" autocomplete="off" spellcheck="false"></textarea></label>
 <div><div class="stCaption"><strong id="stResults"></strong><small id="stState"></small></div><output id="stOutputs" aria-labelledby="stResults" aria-live="polite"></output></div>
 ${!scans?'':`<details id="stWatch"><summary><span></span><button id="stExpandWatch">${icon('Maximize2',13)}</button></summary><table id="stMonitor"></table></details>`}
 </div></div><button hidden id="stIssue" aria-live="polite"></button><p id="stHint"></p>`
 const $=q=>panel.querySelector(q),code=$('#stCode'),inputs=$('#stInputs'),out=$('#stOutputs')
 const navigation=tour?null:symbolNavigator(panel,icon,tr)
 const editor=codeEditor(panel),state=$('#stState'),grid=$('.stGrid')
 const issue=$('#stIssue'),example=$('#stExample'),period=$('#stScanMs')
 const title=(selector,value)=>{const b=$(selector);b.title=value;b.setAttribute('aria-label',value)}
 let vm=null,diagnostic=null,timer,dirty=false,mode=node?'custom':initial,filename=node?node.id+'.st':initial==='block'?'block.st':'control.st'
 let symbols=[],lastInputs={},bindings={},boundPeriod,sampled=false,results,before
 const suggestions=completionMenu(panel,()=>({symbols,types:stTypes,inputs:lastInputs}))
 $('#stComplete').onclick=()=>{code.focus();suggestions.show(true)}
 splitter($('#stWidth'),true,()=>$('.stEditor').clientWidth,()=>[190,grid.clientWidth-202],
  n=>grid.style.setProperty('--editor-width',(100*n/grid.clientWidth)+'%'))
 $('#stWidth').ondblclick=()=>grid.style.removeProperty('--editor-width')
 function dtMs(){
  const n=period?.valueAsNumber??100
  if(!Number.isInteger(n)||n<1||n>60000)throw Error(tr('El período debe ser un entero de 1 a 60 000 ms.','Enter a whole scan period between 1 and 60,000 ms.'))
  return n
 }
 function showIssue(error){
  diagnostic=error
  issue.hidden=!error
  editor.errorLine(error?.line||0,error?.column||1)
  if(error){
   const at=error.line?tr('Línea ','Line ')+error.line+' · '+tr('Columna ','Column ')+(error.column||1)+' · ':''
   issue.textContent=at+stError(error.message,tr(false,true)).replace(/^ST · (?:line|línea) \d+[^·]*· /,'')
   issue.title=issue.textContent
  }
  $('#stHint').hidden=!!error
 }
 issue.onclick=()=>{
  if(diagnostic?.line)editor.errorLine(diagnostic.line,diagnostic.column||1,true)
  else inputs.focus()
 }
 function lint(){
  clearTimeout(timer)
  try{
   const data=parseInputs(inputs.value)
   lastInputs=data
   const info=lintST(code.value,data)
   symbols=info.symbols
   showIssue(info.diagnostics.find(d=>d.severity==='error'))
   if(!diagnostic&&scans)vm??=createST(code.value)
   monitor()
  }catch(error){showIssue(error)}
 }
 function monitor(){
  if(!scans)return
  const snapshot=vm?.read()
  $('#stCycle').textContent=tr('Ciclo ','Scan ')+(snapshot?.cycle||0)+' · '+(snapshot?.timeMs||0)+' ms'
  if($('#stWatch').open)paintMonitor($('#stMonitor'),{symbols,inputs:lastInputs,before,values:snapshot?.values,cycle:snapshot?.cycle,editable:!tour},tr)
 }
 // A browser timeout schedules the next preview. Simulated time advances
 // by dtMs per scan even on slower screens, without catch-up bursts.
 let cyclic=false,tick
 function playback(running){
  if(tour)return
  cyclic=running
  clearTimeout(tick)
  const auto=$('#stAuto')
  auto.innerHTML=icon(cyclic?'Pause':'Repeat2',14)+'<span>'+(cyclic?tr('Pausa','Pause'):tr('Cíclico','Cyclic'))+'</span>'
  auto.setAttribute('aria-pressed',String(cyclic))
  title('#stAuto',cyclic?tr('Pausar ciclos','Pause cyclic scans'):tr('Ejecutar ciclos de prueba','Run cyclic scans'))
  out.setAttribute('aria-live',cyclic?'off':'polite')
 }
 function loop(){
  if(!cyclic)return
  if(!panel.isConnected||document.hidden||host.hidden){playback(false);return}
  test(true)
  if(cyclic)tick=setTimeout(loop,Math.max(50,period.valueAsNumber))
 }
 function pending(reset=false){
  if(cyclic)playback(false)
  if(reset){vm=null;before=undefined;results=undefined;monitor()}
  sampled=false
  state.className='';state.textContent=''
  out.className='';out.textContent=tr('Pulsa Ejecutar ST para ver los valores.','Select Run ST to see the values.')
  showIssue(null)
  clearTimeout(timer);timer=setTimeout(lint,150)
 }
 function output(){
  state.textContent=tr('Ejecutado','Completed');state.className='ok';out.className='ok'
  out.textContent=rows(results)||tr('Sin salidas en esta rama.','No outputs in this branch.')
  monitor()
 }
 function report(error){
  if(cyclic)playback(false)
  clearTimeout(timer)
  state.className=out.className='error'
  state.textContent='Error';out.textContent=stError(error.message,tr(false,true))
  showIssue(error)
 }
 function test(auto=false){
  if(!auto&&cyclic)playback(false)
  clearTimeout(timer);suggestions.hide();showIssue(null)
  try{
   const data=parseInputs(inputs.value)
   const dt=dtMs()
   lastInputs=data
   if(!auto||!vm||!sampled){
    const info=lintST(code.value,data)
    symbols=info.symbols
    const error=info.diagnostics.find(d=>d.severity==='error')
    if(error){report(error);return}
   }
   vm??=createST(code.value)
   const previous=vm.read().values
   results=vm.scan(data,dt)
   before=previous
   sampled=true
   output()
  }catch(error){report(error)}
 }
 function saveNode(){
  try{
   const data=parseInputs(inputs.value)
   const dt=dtMs()
   // Resolve references only in the actual workflow. Never substitute demo
   // inputs for those references on save.
   const params=validatedNode(code.value,data,bindings,boundPeriod??dt)
   insert(params)
  }catch(error){report(error)}
 }
 function sizeButton(){
  const max=host.classList.contains('max')
  $('#stMax').innerHTML=icon(max?'Minimize2':'Maximize2',16)
  title('#stMax',max?tr('Restaurar tamaño','Restore size'):tr('Ampliar editor ST','Expand ST editor'))
 }
 function caption(){
  $('.stCaption label').textContent=tr('Código','Code')+' · '+filename
  if(example)example.value=mode
  const saved=boundPeriod?{...bindings,dtMs:boundPeriod}:bindings
  const refs=Object.keys(saved)
  $('.stData label span').textContent=refs.length?tr('Valores de prueba · JSON','Test values · JSON'):tr('Entradas · JSON','Inputs · JSON')
  const hint=refs.length?tr('Al aplicar se conservan ','Applying keeps ')+rows(saved).replaceAll('\n',', ')+'.':
   mode==='simple'?tr('Cambia level de 35 a 75 y vuelve a ejecutar.','Change level from 35 to 75 and run again.'):
   mode==='block'?tr('Ejecuta tres ciclos de 100 ms y observa motorA y motorB.','Run three 100 ms scans and watch motorA and motorB.'):
   tr('Ctrl + Espacio para completar.','Ctrl + Space for suggestions.')
  $('#stHint').textContent=hint+' '+tr('La prueba local no modifica la escena ni el flujo.','Local testing leaves the scene and workflow unchanged.')
 }
 function language(){
  navigation?.language()
  playback(false)
  $('#stRun span').textContent=tr('Ejecutar ST','Run ST')
  $('#stComplete').textContent=tr('Ctrl + Espacio','Ctrl + Space')
  title('#stComplete',tr('Mostrar sugerencias','Show completions'))
  $('#stRun').title=$('#stRun span').textContent+' · Ctrl + Enter'
  $('#stResults').textContent=tr('Salidas','Outputs')
  title('#stWidth',tr('Ajustar ancho del código','Resize source pane'))
  if(scans){
   title('#stExample',tr('Ejemplos ST','ST examples'))
   example.options[0].textContent=tr('Control de nivel','Tank level')
   example.options[1].textContent=tr('FB · Dos motores con retardo','FB · Two motors with delay')
   example.options[2].textContent=tr('Mi código ST','My ST code')
   $('#stPeriod').textContent=tr('Período','Period')
   $('#stReset span').textContent=tr('Reiniciar','Reset')
   $('#stWatch summary span').textContent=tr('Monitor de variables','Variable monitor')
   title('#stExpandWatch',tr('Ampliar o reducir el monitor','Expand or shrink monitor'))
   monitor()
  }
  if(!tour){
   $('#stInsert span').textContent=node?tr('Aplicar nodo','Apply node'):tr('Añadir nodo ST','Add ST node')
   title('#stOpen',tr('Abrir archivo ST','Open ST file')+' · Ctrl + O')
   title('#stDownload',tr('Guardar código ST','Save ST code')+' · Ctrl + S')
   title('#stClose',tr('Cerrar editor ST','Close ST editor')+' · Esc')
   title('#stHeight',tr('Ajustar altura del editor ST','Resize ST editor'))
   sizeButton()
  }
  if(mode!=='custom'&&!vm?.read().cycle)code.value=sample(mode).code
  caption();editor.render()
  if(diagnostic){if(out.className==='error')report(diagnostic);else showIssue(diagnostic)}
  else if(sampled&&results)output()
  else if(!diagnostic)pending()
 }
 function sample(type){return type==='block'?stBlockExample(tr(false,true)):stExample()}
 function load(type,params,file){
  suggestions.hide();mode=type;filename=file
  code.value=params.code||'';code.setSelectionRange(0,0);code.scrollTop=code.scrollLeft=0
  const draft=testInputs(params)
  bindings=draft.bindings
  boundPeriod=reference(params.dtMs)?params.dtMs:undefined
  const raw=JSON.stringify(draft.values,null,2)
  inputs.value=raw.length<=72?raw.replace(/\n */g,' '):raw
  if(period)period.value=boundPeriod?100:params.dtMs??100
  if(scans){$('#stWatch').open=type==='block';$('.stData').classList.remove('stExpanded')}
  dirty=false;symbols=[]
  pending(true);caption();editor.render();lint()
 }
 code.oninput=e=>{
  dirty=true;mode='custom';pending(true);caption();editor.render()
  if(!e.isComposing&&e.inputType==='insertText')suggestions.show()
  else suggestions.hide()
 }
 inputs.oninput=()=>{dirty=true;pending()}
 $('#stRun').onclick=()=>test()
 if(!tour){
  $('#stAuto').onclick=()=>{playback(!cyclic);if(cyclic)loop()}
  period.oninput=()=>{if(cyclic)playback(false)}
  $('#stMonitor').onchange=e=>{
   const name=e.target.dataset.input
   if(!name)return
   try{
    const data=parseInputs(inputs.value)
    const key=Object.keys(data).find(k=>k.toUpperCase()===name.toUpperCase())??name
    data[key]=e.target.checked
    inputs.value=JSON.stringify(data,null,2)
    lastInputs=data;dirty=true
    if(!cyclic){pending();lint()}
   }catch(error){report(error)}
  }
 }
 if(scans){
  $('#stWatch').ontoggle=()=>{
   if(!$('#stWatch').open)$('.stData').classList.remove('stExpanded')
   monitor()
  }
  $('#stExpandWatch').onclick=e=>{
   e.preventDefault();e.stopPropagation()
   $('#stWatch').open=true
   const enlarged=$('.stData').classList.toggle('stExpanded')
   $('#stExpandWatch').innerHTML=icon(enlarged?'Minimize2':'Maximize2',13)
   monitor()
  }
  $('#stReset').onclick=()=>{pending(true);lint()}
  period.onchange=()=>{try{dtMs()}catch(error){report(error)}}
 }
 if(!tour){
  splitter($('#stHeight'),false,()=>host.offsetHeight,()=>[310,host.parentElement.clientHeight*.85],
   n=>host.style.setProperty('--st-height',n+'px'))
  $('#stHeight').ondblclick=()=>host.style.removeProperty('--st-height')
  $('#stMax').onclick=()=>{host.classList.toggle('max');sizeButton()}
  const replace=()=>!dirty||confirm(tr('¿Reemplazar el código y las entradas de prueba?','Replace the code and test inputs?'))
  example.onchange=()=>{
   if(!replace()){example.value=mode;return}
   const k=example.value
   load(k,sample(k),k==='block'?'block.st':'control.st')
  }
  $('#stOpen').onclick=()=>$('#stImport').click()
  $('#stImport').onchange=async e=>{
   const file=e.target.files[0];e.target.value=''
   if(!file)return
   try{
    const text=file.size<=262144?await file.text():null
    if(text===null||text.length>65536)throw Error(tr('El archivo supera el límite de 65 536 caracteres.','File exceeds the 65,536-character limit.'))
    if(!panel.isConnected||!replace())return
    load('custom',{code:text},file.name.replace(/\.txt$/i,'.st'))
    code.focus()
   }catch(error){report(error)}
  }
  $('#stInsert').onclick=saveNode
  $('#stDownload').onclick=()=>{download(code.value,filename);dirty=false}
  $('#stClose').onclick=()=>close()
 }
 panel.onkeydown=e=>{
  if((e.ctrlKey||e.metaKey)&&!e.altKey){
   const button={enter:'#stRun',...tour?{}:{s:'#stDownload',o:'#stOpen'}}[e.key.toLowerCase()]
   if(button){e.preventDefault();e.stopPropagation();$(button).click();return}
  }
  if(!tour&&e.key==='Escape'){e.stopPropagation();close()}
 }
 load(mode,node?.params||sample(mode),filename)
 language()
 return {panel,language,example:initial,hide(){if(cyclic)playback(false);clearTimeout(timer);navigation?.close();suggestions.hide()}}
}
