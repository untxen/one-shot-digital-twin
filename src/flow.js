import {template,catalog,check,identifier} from './commands.js'
import {normalize,Flow} from './flow-engine.js'
import {parseST} from './structured-text.js'
import deposit from '../examples/deposito.axisflow.json' with {type:'json'}
import line from '../examples/linea.axisflow.json' with {type:'json'}
const palette=['simulation.start','robot.axis','robot.ik','flow.wait','simulation.stop','flow.st','flow.monitor','signal.read','model.reset','model.step','model.read','flow.repeat','flow.if','flow.set','flow.add','object.create','object.transform','object.material','light.create','light.set','light.studio']
const available=[...new Set([...palette,...Object.keys(catalog).filter(k=>!k.startsWith('workflow.'))])]
const branch=n=>['flow.repeat','flow.if'].includes(n.command)
export function mountFlow({$,esc,icon,execute,notice,download,closeCatalog,simulating,stopSim}){
 const host=$('#flow'),toggle=$('#openFlow')
 let graph=normalize(template),selected='',port=null,run=null,playing=false,owned=false,prior='',zoom=1,tx=0,ty=0,statusText='Preparado',moving=null
 let ownsPlayback=false,report={},samples={},previous=null
 try{const data=localStorage.getItem('axis.flow.v1');if(data)graph=normalize(JSON.parse(data))}catch{}
 try{const data=localStorage.getItem('axis.flow.previous');if(data)previous=normalize(JSON.parse(data))}catch{}
 const bt=(id,g,title,text='',cls='')=>`<button data-f="${id}" class="${cls}" title="${title}" aria-label="${title}">${icon(g,15)}${text?'<span>'+text+'</span>':''}</button>`
 host.innerHTML=`<div class="flowbar">${icon('Workflow',17,'#ff934c')}<input id="flowName" aria-label="Nombre del flujo" maxlength="100"><i></i>
 ${bt('line','Factory','Cargar ciclo de fábrica · Nova Cola','Línea 07','btn muted')+bt('add','Plus','Añadir nodo','Nodo','muted')+bt('run','Play','Ejecutar flujo','Ejecutar','btn accent')+bt('step','StepForward','Ejecutar un paso')+bt('stop','Square','Detener flujo')}<div class="grow"></div>
 ${bt('menu','Ellipsis','Archivo de flujo')+bt('size','Maximize2','Ampliar o reducir el editor')+bt('hide','X','Cerrar editor')}</div>
 <div id="board" tabindex="0" aria-label="Grafo de simulación"><div id="world"><svg id="edges"></svg><div id="boxes"></div></div></div>
 <div class="flowfoot"><span id="flowStatus" role="status"></span><div class="grow"></div>${bt('minus','Minus','Alejar')}<small id="pct"></small>${bt('plus','Plus','Acercar')+bt('fit','Scan','Encuadrar flujo')}</div>
 <div id="flowPop" hidden></div><input hidden type="file" id="flowFile" accept=".json,.axisflow"></input>`
 const board=$('#board'),world=$('#world'),pop=$('#flowPop'),by=id=>graph.nodes.find(n=>n.id===id)
 const quick=host.querySelector('[data-f="line"]')
 quick.style.color='#ffb277'
 quick.style.border='1px solid #ed995b55'
 $('#flowName').style.minWidth='32px'
 const save=()=>{try{localStorage.setItem('axis.flow.v1',JSON.stringify(graph))}catch{notice('No hay espacio local. Descarga el flujo.')}}
 function status(text=statusText){
  statusText=text;$('#flowStatus').textContent=text
  $('#flowStatus').title=text
  for(const k of ['run','add','step','menu','line'])host.querySelector('[data-f="'+k+'"]').disabled=playing
  host.querySelector('[data-f="stop"]').disabled=!run
 }
 function layout(){
  world.style.transform=`translate(${tx}px,${ty}px) scale(${zoom})`
  board.style.backgroundPosition=tx+'px '+ty+'px';board.style.backgroundSize=zoom*20+'px '+zoom*20+'px'
  $('#pct').textContent=Math.round(zoom*100)+'%'
 }
 function fit(){
  if(!board.clientWidth||!graph.nodes.length){zoom=1;tx=ty=0;layout();return}
  const xs=graph.nodes.map(n=>n.x),ys=graph.nodes.map(n=>n.y),x=Math.min(...xs),y=Math.min(...ys)
  const w=Math.max(...xs)+168-x,h=Math.max(...ys)+74-y
  zoom=Math.max(.35,Math.min(1.13,(board.clientWidth-48)/w,(board.clientHeight-32)/h))
  tx=(board.clientWidth-w*zoom)/2-x*zoom;ty=(board.clientHeight-h*zoom)/2-y*zoom
  layout()
 }
 function scale(n,x=board.clientWidth/2,y=board.clientHeight/2){
  const z=Math.max(.25,Math.min(2,zoom*n));tx=x-(x-tx)*z/zoom;ty=y-(y-ty)*z/zoom;zoom=z;layout()
 }
 function open(show=true){
  if(show)closeCatalog()
  host.hidden=!show;toggle.classList.toggle('on',show);$('article').classList.toggle('programming',show)
  if(show){draw();fit()}else host.classList.remove('max')
 }
 function backward(n){
  if(branch(n))return false
  const q=by(n.next)
  return q&&q.x<n.x&&Math.abs(q.y-n.y)<50||(!q||Math.abs(q.y-n.y)>=50)&&graph.nodes.some(a=>a.next===n.id&&a.x>n.x&&Math.abs(a.y-n.y)<50)
 }
 function wires(){
  const defs=`<defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6" fill="#adb6c8"/></marker></defs>`
  let paths=''
  for(const n of graph.nodes)for(const k of ['next','otherwise']){
   const q=by(n[k]);if(!q)continue
   const from=backward(n)?-1:1,to=backward(q)?1:-1
   const x=n.x+(from>0?169:-1),y=n.y+(branch(n)?k==='next'?23:53:37),a=q.x+(to>0?177:-9),b=q.y+37
   const d=from===to?31:Math.min(105,Math.max(15,Math.abs(a-x)*.35))
   const mid=Math.abs(b-y)>90?(y+b)/2:Math.min(b,y)-55
   const path=from===to||(a-x)*from>0?`M${x} ${y} C${x+d*from} ${y} ${a+d*to} ${b} ${a} ${b}`:
    `M${x} ${y} C${x+28*from} ${y} ${x+28*from} ${mid} ${x} ${mid} L${a} ${mid} C${a+28*to} ${mid} ${a+28*to} ${b} ${a} ${b}`
   paths+=`<path d="${path}" stroke="${k==='otherwise'?'#d6986d':'#8996ae'}" fill="none" stroke-width="2" marker-end="url(#arrow)"/><path d="${path}" stroke="transparent" stroke-width="11" fill="none" data-cut="${n.id}" data-key="${k}"><title>Pulsa para desconectar</title></path>`
  }
  $('#edges').innerHTML=defs+paths
 }
 function draw(){
  $('#flowName').value=graph.name
  $('#boxes').innerHTML=graph.nodes.map(n=>{
   const spec=catalog[n.command],p=n.params,active=run?.id===n.id
   const detail=n.command==='robot.axis'?`Eje ${p.index}  ·  ${p.value}  ·  ${p.seconds||0} s`:n.command==='flow.wait'?p.seconds+' s':n.command==='simulation.start'?p.free?'Física libre':'Control de ejes':n.command==='simulation.stop'?p.keep?'Aplicar pose':'Restaurar pose':n.command==='flow.st'?Object.keys(p.inputs||{}).join(' · ')||'Structured Text':n.command==='flow.monitor'?'Máx. '+p.seconds+' s':n.command==='factory.camera'?'Cámara '+p.index:n.command==='robot.tool'?p.id?.split('/').pop():Object.values(p).join(' · ')||n.command
   const sub=Object.hasOwn(samples,n.id)?samples[n.id]:detail
   const output=(k,y,title)=>`<button class="port out ${port?.id===n.id&&port.k===k?'linking':''}" style="top:${y}px" data-port="${k}" title="${title}">${branch(n)?'<small>'+(k==='next'?'Sí':'No')+'</small>':''}</button>`
   return `<div class="node ${active?'executing':selected===n.id?'picked':''}" data-node="${n.id}" style="left:${n.x}px;top:${n.y}px;--tone:${n.command.startsWith('robot')?'#8aafff':n.command.startsWith('flow')?'#cf9bff':n.command.startsWith('simulation')?'#77d7aa':'#ffaf6c'}">
   <button class="port inlet" data-port="in" title="Entrada de ${esc(spec.title)}"></button>
   <div title="${esc(spec.title)}">${icon(spec.icon,17)}<strong>${esc(n.label||(n.command==='simulation.stop'?'Detener':spec.title))}</strong></div><small title="${esc(sub)}" ${Object.hasOwn(samples,n.id)?'style="color:#89d6af"':''}>${esc(sub)}</small>
   ${graph.start===n.id?'<em>INICIO</em>':''}
   ${output('next',branch(n)?23:37,'Conectar salida')+(branch(n)?output('otherwise',53,'Conectar alternativa'):'')}</div>`
  }).join('')
  for(const el of $('#boxes').children)el.classList.toggle('back',!!backward(by(el.dataset.node)))
  wires();layout();status()
 }
 function invalidate(){
  if(run&&!playing)halt()
  report={};samples={}
  port=null;save();draw()
 }
 function editNode(n){
  selected=n.id;draw()
  const spec=catalog[n.command]
  pop.hidden=false;pop.className='nodeEdit'
  pop.innerHTML=`<div class="flowbar">${icon(spec.icon)}<strong>${esc(spec.title)}</strong><div class="grow"></div>${bt('remove','Trash2','Eliminar nodo')+bt('close','X','Cerrar')}</div>
  <div class="formnode"><label>Comando<select id="changeKind">${available.map(k=>`<option ${k===n.command?'selected':''}>${k}</option>`).join('')}</select></label>
  <label>Etiqueta<input id="nodeLabel" maxlength="54" placeholder="${esc(spec.title)}" value="${esc(n.label)}"></label><div id="nodeForm"></div>
  <details id="rawParams"><summary>Editar parámetros JSON</summary><textarea spellcheck="false" id="nodeArgs">${esc(JSON.stringify(n.params,null,2))}</textarea></details>
  <label>Guardar resultado en<input id="nodeAs" placeholder="Variable opcional" value="${esc(n.as)}"></label>
  <label><input type="checkbox" id="entryNode" ${graph.start===n.id?'checked':''}> Iniciar aquí</label>
  <div class="info orange" id="nodeErr"></div>${bt('apply','Check','Aplicar nodo','Aplicar','btn accent')}</div>`
  const names={id:'Objeto',value:'Valor',left:'Comparar',operator:'Condición',right:'Con',name:'Nombre',seconds:'Duración (s)',index:'Índice',count:'Repeticiones',position:'Posición XYZ',rotation:'Giro XYZ',scale:'Escala XYZ',color:'Color',intensity:'Intensidad',aim:'Objetivo XYZ',temperature:'Temperatura (K)',exposure:'Exposición',keep:'Aplicar pose',free:'Física libre',type:'Tipo',frame:'Fotograma',gravity:'Gravedad',ground:'Suelo',offset:'Desplazamiento',query:'Buscar',action:'Acción',visible:'Visible',shadow:'Sombras',roughness:'Rugosidad',metalness:'Metálico',mode:'Modo',mass:'Masa',min:'Mínimo',max:'Máximo',drive:'Motor',contact:'Colisión',enabled:'Activa',axis:'Eje',preset:'Preajuste',angle:'Ángulo',softness:'Suavidad',radius:'Radio',width:'Ancho',height:'Alto',a:'Cuerpo A',b:'Cuerpo B'}
  function form(key,p){
   const spec=catalog[key],fields=spec.fields
   const html=Object.entries(fields).sort(([a],[b])=>Number(Object.hasOwn(p,b))-Number(Object.hasOwn(p,a))).map(([k,f])=>{
    if(key==='flow.st'&&k==='code')return `<label style="display:block">Structured Text<textarea data-param="code" aria-label="Código Structured Text" spellcheck="false" style="display:block;width:100%;height:174px;line-height:1.55;font-family:monospace;white-space:pre;tab-size:2;margin:5px 0">${esc(p.code)}</textarea></label>
    <div style="display:flex;gap:6px"><input type="file" id="stFile" accept=".st,.txt" hidden>${bt('loadST','FolderOpen','Importar ST','Abrir .st','muted')+bt('saveST','Download','Guardar ST','Guardar .st','muted')}</div>`
    if(key==='flow.st'&&k==='inputs')return `<label style="display:block">Entradas JSON<textarea data-param="inputs" aria-label="Entradas de Structured Text" spellcheck="false" style="display:block;width:100%;height:86px;font-family:monospace;margin-top:5px">${esc(JSON.stringify(p.inputs||{},null,2))}</textarea></label>`
    const type=f.replace('!',''),v=p[k]??'',opts=type==='bool'?['true','false']:type.includes('|')?type.split('|'):null
    const title=key==='robot.axis'&&k==='index'?'Eje':names[k]||k
    const value=typeof v==='object'?JSON.stringify(v):String(v)
    if(value.startsWith('$')||value==='null')opts?.push(value)
    const field=opts?`<select data-param="${k}"><option value="">—</option>${opts.map(s=>`<option value="${esc(s)}" ${s===value?'selected':''}>${esc(s==='true'?'Sí':s==='false'?'No':s)}</option>`).join('')}</select>`:
     `<input data-param="${k}" placeholder="${type==='vec'?'[x, y, z]':type==='color'?'#ff9900':esc(type)}" value="${esc(value)}">`
    return `<label>${esc(title)}${f.startsWith('!')?' *':''}${field}</label>`
   }).join('')
   $('#nodeForm').innerHTML=`<div class="info">${esc(spec.note)}</div>${html}`
   if($('#stFile'))$('#stFile').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return
    try{
     if(f.size>32768)throw Error('El archivo ST supera los 32 KB.')
     const code=await f.text();parseST(code)
     const input=$('#nodeForm [data-param="code"]')
     input.value=code;input.dispatchEvent(new Event('input',{bubbles:true}))
    }catch(error){$('#nodeErr').textContent=error.message}
   }
   $('#nodeForm').oninput=e=>{
    if(!e.target.dataset.param)return
    const k=e.target.dataset.param,f=fields[k].replace('!',''),text=e.target.value.trim()
    let value=text
    if(!['text','color'].includes(f)&&!f.includes('|')&&!text.startsWith('$'))try{value=JSON.parse(f==='vec'&&!text.startsWith('[')?'['+text+']':text)}catch{}
    if(!text)delete p[k];else p[k]=value
    $('#nodeArgs').value=JSON.stringify(p,null,2)
   }
  }
  const refresh=(key,p)=>{form(key,structuredClone(p));$('#nodeArgs').value=JSON.stringify(p,null,2)}
  refresh(n.command,n.params)
  $('#changeKind').onchange=e=>refresh(e.target.value,catalog[e.target.value].sample)
  $('#nodeArgs').onchange=e=>{try{form($('#changeKind').value,JSON.parse(e.target.value))}catch{}}
 }
 function erase(){
  graph.nodes=graph.nodes.filter(n=>n.id!==selected)
  for(const n of graph.nodes)for(const k of ['next','otherwise'])if(n[k]===selected)delete n[k]
  if(graph.start===selected)graph.start=graph.nodes[0]?.id||''
  selected='';pop.hidden=true;invalidate();fit()
 }
 function add(k){
  const id='n'+crypto.randomUUID().slice(0,8),last=by(selected)||graph.nodes.at(-1)
  let x=last?last.x+212:24,y=last?last.y:24
  while(graph.nodes.some(n=>Math.abs(n.x-x)<170&&Math.abs(n.y-y)<80))y+=110
  const n={id,x,y,command:k,params:structuredClone(catalog[k].sample)}
  if(last){n.next=last.next;last.next=id}else graph.start=id
  graph.nodes.push(n);invalidate();fit();editNode(n)
 }
 function pauseOwned(){
  if(ownsPlayback)execute('timeline.set',{playing:false}).catch(e=>notice(e.message))
  ownsPlayback=false
 }
 function halt(){
  run?.stop();run=null
  if(owned&&simulating())stopSim()
  pauseOwned()
  owned=false;playing=false;status('Detenido');draw()
 }
 function follow(n){
  if(host.hidden||graph.nodes.length<10)return
  const width=board.clientWidth,height=board.clientHeight
  if(zoom<.74)zoom=.84
  const ensure=(a,size,max,v)=>a*zoom+v<14?14-a*zoom:(a+size)*zoom+v>max-14?max-14-(a+size)*zoom:v
  tx=ensure(n.x,168,width,tx);ty=ensure(n.y,74,height,ty)
 }
 function record(n,result){
  if(n.command==='factory.impact'||['factory.cnc','factory.curtain','factory.process'].includes(n.command)&&n.params.play||n.command==='factory.pallets'&&n.params.replay||n.command==='factory.open'&&result.playing||n.command==='timeline.set'&&n.params.playing===true)ownsPlayback=true
  if(n.command==='timeline.set'&&result.playing===false||n.command==='simulation.start')ownsPlayback=false
  const num=v=>typeof v==='number'?Number(v.toFixed(3)):v
  if(n.command==='flow.st'){
   samples[n.id]=Object.entries(result).map(([k,v])=>k+' = '+num(v)).join(' · ')
   if(n.as)report[n.as]=result
  }else if(n.command==='flow.monitor'){
   samples[n.id]=result.hits+' impactos · '+num(result.elapsed)+' s'
   if(n.as)report[n.as]=result
  }else if(['model.step','model.read','model.reset'].includes(n.command)){
   samples[n.id]=num(result.time)+' s';if(n.as)report[n.as]=result
  }else if(n.command==='signal.read'){
   samples[n.id]=num(result.value)+' · '+result.quality
  }else if(n.command==='flow.if')samples[n.id]=result?'Sí':'No'
  else if(n.command==='flow.set'&&n.params.name==='resultado'&&typeof result==='string')report.resultado=result.slice(0,200)
 }
 async function start(step){
  if(playing)throw Error('El flujo ya se está ejecutando.')
  if(!run){run=new Flow(graph,execute);owned=false;ownsPlayback=false;report={};samples={}}
  pop.hidden=true;port=null;playing=true
  const engine=run
  try{
   do{
    const n=by(run.id);prior=n.id;follow(n)
    status('Paso '+(run.steps+1)+' · '+(n.label||catalog[n.command].title));draw()
    const before=simulating()
    let result
    try{result=await run.step()}finally{
     if(run!==engine&&!before&&simulating()&&n.command==='simulation.start')stopSim()
     if(!run&&(n.command==='factory.impact'||['factory.cnc','factory.curtain','factory.process'].includes(n.command)&&n.params.play||n.command==='factory.pallets'&&n.params.replay||n.command==='factory.open'&&n.params.play||n.command==='timeline.set'&&n.params.playing===true)){
      ownsPlayback=true;pauseOwned()
     }
    }
    if(run!==engine)return
    record(n,result)
    if(!before&&simulating())owned=true
    if(!simulating())owned=false
    if(step)break
    await new Promise(r=>setTimeout(r,36))
   }while(run===engine&&run.id)
   if(run!==engine)return
   if(!run.id){
    const summary=report.resultado?report.resultado+(Number.isFinite(report.control?.Contactos)?' · '+report.control.Contactos+' contactos':''):'Completado'
    status(summary+' · '+run.steps+' pasos');run=null;owned=false;ownsPlayback=false
    if(report.resultado)notice(summary,4200)
   }else{const next=by(run.id);follow(next);status('Siguiente · '+(next.label||catalog[next.command].title))}
  }catch(e){
   if(run!==engine)return
   if(owned&&simulating())stopSim()
   pauseOwned()
   owned=false;run=null;selected=prior;status('Error en '+prior+' · '+e.message);notice(statusText,6000)
  }finally{if(run===engine||!run){playing=false;draw()}}
 }
 const state=()=>({name:graph.name,running:playing,next:run?.id||null,status:statusText,report})
 function action(k,p={}){
  if(k==='get')return {graph,...state()}
  if(k==='stop'){halt();return state()}
  if(playing&&k!=='open')throw Error('Detén antes el flujo.')
  if(k==='line'||k==='deposit'||k==='previous'){
   const next=k==='line'?line:k==='deposit'?deposit:previous
   if(!next)throw Error('No hay otro flujo guardado.')
   if(JSON.stringify(graph)!==JSON.stringify(normalize(next))){
    previous=graph
    try{localStorage.setItem('axis.flow.previous',JSON.stringify(previous))}catch{notice('La copia del flujo anterior solo estará disponible en esta sesión.')}
   }
   action('set',{graph:next})
   if(k==='deposit')status('Pulsa Ejecutar y abre Modelos FMI para consultar la curva.')
   if(k==='line')status('Pulsa Ejecutar para iniciar la fábrica o avanza paso a paso.')
   return state()
  }
  if(k==='set'){
   const next=normalize(p.graph);if(run)halt()
   graph=next;selected='';port=null;report={};samples={};pop.hidden=true;save();status('Preparado')
  }
  if(['open','set','run','step'].includes(k))open()
  if(k==='run'||k==='step')start(k==='step').catch(e=>{status(e.message);notice(e.message)})
  if(k==='save')download(JSON.stringify(graph,null,2),graph.name.replace(/[\\/:*?"<>|]/g,'_')+'.axisflow.json')
  if(k==='load')$('#flowFile').click()
  return state()
 }
 function handle(k){
  if(k==='hide')return open(false)
  if(k==='size'){host.classList.toggle('max');fit();return}
  if(k==='fit')return fit()
  if(k==='minus'||k==='plus')return scale(k==='minus'?.83:1.2)
  if(k==='close'){pop.hidden=true;return}
  if(playing&&k!=='stop')return
  if(k==='loadST')return $('#stFile').click()
  if(k==='saveST')return download($('#nodeForm [data-param="code"]').value,selected+'.st')
  if(k==='remove')return erase()
  if(k==='apply'){
   const n=by(selected),as=$('#nodeAs').value.trim(),command=$('#changeKind').value
   try{
    const params=JSON.parse($('#nodeArgs').value);check(command,params,true)
    if(command==='flow.st'){
     parseST(params.code)
     if(params.inputs!=null&&(Array.isArray(params.inputs)||typeof params.inputs!=='object'))throw Error('Revisa el objeto JSON de entradas.')
    }
    if(as&&!identifier(as))throw Error('Nombre de variable incorrecto.')
    Object.assign(n,{params,as,command,label:$('#nodeLabel').value.trim()});if(!branch(n))delete n.otherwise
    if($('#entryNode').checked)graph.start=selected
    pop.hidden=true;invalidate()
   }catch(e){$('#nodeErr').textContent=e.message}
   return
  }
  if(k==='add'||k==='menu'){
   pop.hidden=false;pop.className=k==='add'?'palette':'fileMenu'
   pop.innerHTML=k==='add'?`<input id="filterNode" placeholder="Buscar acción…" type="search">${available.map(c=>`<button data-new="${c}">${icon(catalog[c].icon,15)}${esc(catalog[c].title)}</button>`).join('')}`:
    bt('line','Factory','Cargar ciclo de fábrica','Línea 07 · Fábrica')+bt('deposit','ChartSpline','Cargar modelo y control de nivel','Depósito · FMI y ST')+(previous?bt('previous','Undo2','Recuperar el flujo anterior','Recuperar anterior'):'')+bt('blank','FilePlus2','Nuevo flujo','Nuevo flujo')+bt('example','Bot','Ejemplo del robot','Ejemplo del robot')+bt('load','FolderOpen','Abrir flujo','Abrir flujo…')+bt('save','Download','Guardar flujo','Guardar flujo')
   if(k==='add'){$('#filterNode').focus();$('#filterNode').oninput=e=>pop.querySelectorAll('button').forEach(b=>b.hidden=!(b.textContent+' '+b.dataset.new).toLowerCase().includes(e.target.value.toLowerCase()))}
   return
  }
  pop.hidden=true
  if(k==='blank'||k==='example')return action('set',{graph:k==='blank'?{version:1,name:'Nuevo flujo',nodes:[]}:template})
  action(k)
 }
 host.onclick=e=>{
  const b=e.target.closest('button')
  if(b?.dataset.f)handle(b.dataset.f)
  if(b?.dataset.new&&!playing)add(b.dataset.new)
 }
 board.onpointerdown=e=>{
  if(e.button!==0)return
  e.preventDefault();pop.hidden=true;board.focus()
  const box=e.target.closest('.node'),n=by(box?.dataset.node),k=e.target.closest('[data-port]')?.dataset.port
  if(!playing&&e.target.dataset.cut){delete by(e.target.dataset.cut)[e.target.dataset.key];invalidate();return}
  if(!playing&&k){
   if(k==='in'&&port){by(port.id)[port.k]=n.id;status('Conectado');invalidate()}
   else if(k!=='in'){port={id:n.id,k};status('Pulsa la entrada de otra caja');draw()}
   else status('Elige primero un conector de salida.')
   return
  }
  if(!n){port=null;selected='';draw()}
  const obj=playing?null:n
  moving={n:obj,x:e.clientX,y:e.clientY,a:obj?.x??tx,b:obj?.y??ty,box}
  board.setPointerCapture(e.pointerId)
 }
 board.onpointermove=e=>{
  if(!moving)return
  const {n,x,y,a,b,box}=moving,dx=e.clientX-x,dy=e.clientY-y
  if(Math.abs(dx)+Math.abs(dy)<4&&!moving.drag)return
  moving.drag=true
  if(n){n.x=Math.round((a+dx/zoom)/4)*4;n.y=Math.round((b+dy/zoom)/4)*4;box.style.left=n.x+'px';box.style.top=n.y+'px';wires()}
  else{tx=a+dx;ty=b+dy;layout()}
 }
 board.onpointerup=()=>{if(moving?.n&&!playing){if(moving.drag){save();draw()}else editNode(moving.n)}moving=null}
 board.onpointercancel=()=>moving=null
 board.onwheel=e=>{e.preventDefault();const r=board.getBoundingClientRect();scale(e.deltaY>0?.89:1.12,e.clientX-r.left,e.clientY-r.top)}
 board.onkeydown=e=>{if(e.key==='Escape'){port=null;pop.hidden=true;draw()}if(e.key==='Delete'&&selected&&!playing)erase()}
 $('#flowName').onchange=e=>{graph.name=e.target.value.trim()||'Mi flujo';save()}
 $('#flowFile').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return
  try{if(f.size>1000000)throw Error('El flujo supera 1 MB.');action('set',{graph:JSON.parse(await f.text())})}catch(err){notice(err.message)}
 }
 toggle.onclick=()=>open(host.hidden)
 new ResizeObserver(()=>{if(!host.hidden)fit()}).observe(board)
 return {open,action,status:state}
}
