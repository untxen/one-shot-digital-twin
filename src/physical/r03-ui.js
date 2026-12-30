import {createR03Rig} from './r03-rig.js'
import {rememberStep} from './step-details.js'
import {analyzePhoto} from './camera-analysis.js'
import {showMarkdown} from '../copilot/markdown.js'
import {webCodex,createWebGPU} from '../copilot/web-codex.js'

const names=['prepare','capture','analyze','plan','pick','place']
const glyphs=['RadioTower','Camera','ScanEye','Route','Grab','PackageCheck']
const tr=(a,b)=>document.documentElement.lang==='en'?b:a
const labels=()=>tr(['Esperar caja','Tomar foto','Analizar con IA','Calcular movimiento','Recoger','Depositar'],['Wait for box','Take photo','AI analysis','Plan motion','Pick up','Place'])
const defaults=()=>tr('Localiza la caja de cartón sobre los rodillos.','Locate the cardboard box on the rollers.')
const phaseNames={approach:['Aproximación','Approach'],pick:['Vacío activo','Vacuum on'],lift:['Elevación','Lift'],transfer:['Traslado','Transfer'],place:['Liberación','Release'],retreat:['Retirada','Retreat']}
const key='easy-twin.r03.v1'
const guide='https://github.com/untxen/one-shot-digital-twin/blob/main/tools/physical-ai/README.md'
const gpuErrors={
 R03_SESSION_EXPIRED:['Pulsa «Conectar GPU» para usar Cosmos y cuRobo.','Click “Connect GPU” to use Cosmos and cuRobo.'],
 R03_GPU_BUSY:['La GPU está ocupada. Inténtalo en unos segundos.','The GPU is busy. Try again in a few seconds.'],
 R03_INVALID_REQUEST:['Comprueba los datos del paso de R03.','Check the R03 step inputs.'],
 R03_STATUS_FAILED:['No se ha podido comprobar la GPU.','Could not check the GPU.'],
 R03_VISION_FAILED:['Cosmos no pudo analizar la foto. Comprueba el modelo local.','Cosmos could not analyze the photo. Check the local model.'],
 R03_PLAN_FAILED:['cuRobo no pudo calcular la ruta. Comprueba la pose y los obstáculos.','cuRobo could not plan a path. Check the pose and obstacles.']
}
function localError(e){
 if(e.message==='R03_NOT_INSTALLED')return webCodex?
  tr('Prepara el motor de R03 en la carpeta del conector de este PC.','Set up R03 in the connector folder on this PC.'):
  tr('Abre «Iniciar R03 local» en este PC para usar la GPU.','Run “Iniciar R03 local” on this PC to use the GPU.')
 return Object.hasOwn(gpuErrors,e.message)?tr(...gpuErrors[e.message]):e.message
}

export async function localGPU(op,data,signal){
 if(location.protocol!=='http:'||location.hostname!=='127.0.0.1')throw Error('R03_NOT_INSTALLED')
 const r=await fetch('/api/r03/'+op,{method:'POST',headers:{'Content-Type':'application/json','X-EasyTwin':'R03'},
  body:JSON.stringify(data),redirect:'error',signal})
 if(!r.headers.get('content-type')?.includes('application/json'))throw Error('R03_NOT_INSTALLED')
 const reply=await r.json()
 if(!r.ok||!reply.ok)throw Error(reply.error||'GPU')
 return reply
}

export function mountR03({$,icon,esc,flow,view,notice,acquire,tools}){
 const button=document.createElement('button')
 button.id='r03Button';button.textContent='R03 · AI';button.title='Physical AI · FANUC'
 $('#station').after(button)
 const section=(id,parent)=>{
  const el=document.createElement('section')
  el.id=id;el.hidden=true;el.setAttribute('translate','no');parent.append(el);return el
 }
 const panel=section('r03Panel',$('#right')),dock=section('r03Dock',$('article'))
 const pop=section('r03Pop',$('#view'))
 const config={speed:1,prompt:'',retry:true,yawDeg:0}
 try{
  const c=JSON.parse(localStorage.getItem(key))
  if([.5,1,1.5,2].includes(c?.speed))config.speed=c.speed
  if(typeof c?.prompt==='string')config.prompt=c.prompt.slice(0,500)
  if(typeof c?.retry==='boolean')config.retry=c.retry
 }catch{}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(config))}catch{}}
 let rig,owner,mode='robot',status,probe,checking,controller,op='',reason='',phase='',next=0,inspect=0
 let gpu
 const requestGPU=(op,data,signal)=>gpu?gpu.request(op,data,signal):localGPU(op,data,signal)
 let captured,detection,target,plan,attempts=0,split=0,planMs=0,showPath=true,failed=false,analysis,firstPhoto
 const act=(id,g,text,disabled=false,cls='')=>`<button type="button" class="${cls}" data-r="${id}" ${disabled?'disabled':''} title="${esc(text)}" aria-label="${esc(text)}">${icon(g,15)}<span>${esc(text)}</span></button>`
 function photo(){
  const b=inspect!==1&&detection?.found&&detection.bbox
  const frame=inspect===1&&firstPhoto?firstPhoto:captured
  return frame?`<div class="r03Photo"><img alt="R03 · RGB" src="${frame.image}">${b?`<i style="left:${b[0]*100}%;top:${b[1]*100}%;width:${(b[2]-b[0])*100}%;height:${(b[3]-b[1])*100}%"><span>${tr('Caja','Box')} 01</span></i>`:''}</div>`:
   `<div class="r03Photo waiting">${icon('Camera',25)}${tr('Cámara de muñeca','Wrist camera')} · RGB-D</div>`
 }
 function message(){
  if(gpu&&checking)return gpu.linked?tr('Comprobando Cosmos y cuRobo…','Checking Cosmos and cuRobo…'):tr('Autoriza la conexión en el navegador y en Windows.','Allow the connection in your browser and in Windows.')
  if(reason)return reason
  if(phase)return tr(...phaseNames[phase])
  if(op==='vision')return tr('Cosmos está analizando la foto…','Cosmos is analyzing the photo…')
  if(op==='plan')return tr('cuRobo está calculando la ruta…','cuRobo is planning a path…')
  if(next===6)return tr('Caja depositada · CV-03 lista','Box placed · CV-03 ready')
  if(next===4)return tr('Trayectoria validada','Trajectory validated')
  if(gpu&&!gpu.linked&&next>=2)return tr(...gpuErrors.R03_SESSION_EXPIRED)
  return tr('Siguiente · ','Next · ')+labels()[next]
 }
 const row=(k,v)=>`<div class="r03Row"><span>${esc(k)}</span><b>${esc(v)}</b></div>`
 function draw(){
  if(!rig)return
  const working=!!controller,ready=!!plan,txt=message()
  const offline=gpu&&!gpu.linked
  const runDisabled=working||next===6||failed||!!(gpu&&checking)
  const link=!gpu?'':checking?act('cancel','X',tr('Cancelar','Cancel'),working):
   offline?act('connect','Cpu',tr('Conectar GPU','Connect GPU'),working,'accent'):
   act('disconnect','Unplug',tr('Desconectar GPU','Disconnect GPU'),working,'r03Icon r03Linked')
  const warning=status?.error||status?.vision?.error||status?.planning?.error
  const state=`<div role="status" class="r03State ${reason?'r03Error':''}">${esc(txt)}</div>`
  const fps=plan?.steps?.at(-1)?.t
  const coords=target?row('X / Y / Z · mm',target.pick.map(x=>Math.round(x*1000)).join(' / '))+row(tr('Giro','Yaw'),target.yaw.toFixed(1)+'°'):''
  const facts=(detection?row('Cosmos',detection.elapsedMs+' ms'):'')+coords+(ready?row('cuRobo',planMs+' ms')+row(tr('Trayectoria','Path'),plan.steps.length+' · '+fps.toFixed(2)+' s'):'')
  const controls=act('path','Route',showPath&&ready?tr('Ocultar ruta','Hide path'):tr('Ver ruta','Show path'),!ready)
  const portable=owner?.doc?.station
  const resume=next===6?(portable?act('reset','RotateCcw',tr('Repetir ensayo','Repeat test'),working,'accent'):act('resume','Play',tr('Reanudar línea','Resume line'),working,'accent')):''
  const statusLine=(name,ok)=>`<span class="${ok?'yes':status?'no':''}">${icon(ok?'CircleCheck':status?'CircleAlert':'Clock3',13)} ${name}</span>`
  panel.innerHTML=`<div class="r03Head">${icon('ScanEye',17)} R03 · Physical AI ${act('close','X',tr('Cerrar','Close'),false,'r03Icon')}</div>
   <div class="r03Scroll">
    <div class="r03Sub">FANUC M-710iC/50E · CV-03</div>
    ${tools?`<div class="r03Tool"><span>${tr('Ventosas','Suction cups')} ×${owner.doc.root.getObjectByName('R03_Descarga_FANUC_M710iC_50E')?.getObjectByName('Pad6')?.visible?6:4}</span>${act('tools','Grab',tr('Cambiar herramienta','Change tool'),working||next>3&&next<6)}</div>`:''}
    <div class="r03PhotoBar">${tr('Cámara de muñeca','Wrist camera')} <small>${captured?captured.width+' × '+captured.height:'RGB-D'}</small></div>
    ${photo()}${state}
    ${analysis&&inspect!==1?`<details class="r03Answer" ${inspect===2||next===3?'open':''}><summary>${tr('Resultado de la IA','AI result')} · ${analysis.elapsedMs} ms</summary><b>${esc(analysis.model)}</b><small>Prompt</small><p>${esc(analysis.prompt)}</p><small>${tr('Respuesta','Response')}</small><div class="r03Reply"></div></details>`:''}
    <div class="r03Details">${facts}</div>
    ${ready?`<div class="r03Key"><span>${tr('Plan','Plan')}</span><span>${tr('Recorrido','Actual path')}</span></div>`:''}
    <div class="r03Config">
    <label>${tr('Instrucción de visión','Vision prompt')}
    <textarea id="r03Prompt" maxlength="500" rows="2" ${working||next>3?'disabled':''}>${esc(config.prompt||defaults())}</textarea></label>
    <label class="r03Row"><span>${tr('Giro inicial de la caja','Initial box angle')}</span><select id="r03Angle" ${working||next>=5?'disabled':''}>${[-18,-9,0,9,18].map(n=>`<option value="${n}" ${config.yawDeg===n?'selected':''}>${n>0?'+':''}${n}°</option>`).join('')}</select></label>
    <label class="r03Row"><span>${tr('Reintentar una vez','Retry once')}</span><input id="r03Retry" type="checkbox" ${config.retry?'checked':''} ${working?'disabled':''}></label>
    <label class="r03Row"><span>${tr('Velocidad','Speed')}</span><select id="r03Speed" ${working?'disabled':''}>${[.5,1,1.5,2].map(n=>`<option value="${n}" ${config.speed===n?'selected':''}>${n}×</option>`).join('')}</select></label>
    </div>
    <div class="r03Health">${statusLine('Cosmos 2B',status?.vision?.ok)}${statusLine('cuRobo',status?.planning?.available)}${offline?'':act('check','RefreshCw',tr('Comprobar','Check'),working||!!probe,'r03Icon')}</div>
    <small>${offline?tr('La foto se analiza en tu PC.','The photo is analyzed on your PC.'):esc(status?.vision?.gpu||status?.planning?.gpu||tr('Inferencia local','Local inference'))}</small>
    ${gpu&&(offline||warning)?`<a class="r03Guide" href="${guide}" target="_blank" rel="noopener noreferrer">${tr('Configurar GPU','GPU setup')}</a>`:''}
    ${warning?`<div class="r03Warning">${esc(localError({message:warning}))}</div>`:''}
    <small class="r03Credit">Built on NVIDIA Cosmos · ${tr('Solo simulación','Simulation only')}</small>
   </div>`
  const reply=panel.querySelector('.r03Reply')
  if(reply)showMarkdown(reply,analysis.response)
  pop.hidden=mode!=='floor'&&innerWidth>850
  pop.innerHTML=`<div class="r03Head">${icon('Camera',15)} R03 · CV-03 ${act('close','X',tr('Cerrar','Close'),false,'r03Icon')}</div>${photo()}${state}${coords}`
  dock.innerHTML=`<div class="r03Bar">
    <div class="r03Tabs">${[['robot','Bot',tr('Robot','Robot')],['line','Workflow',portable?tr('Flujo','Workflow'):tr('Línea 07','Line 07')],['floor','Box',tr('Supervisión','Monitor')]].map(([m,g,title])=>act(m,g,title,false,m===mode?'selected':'')).join('')}</div>
    <div class="grow"></div>${controls}${act('reset','RotateCcw',tr('Reiniciar','Reset'),working,'r03Icon')}
    ${resume||(working?act('stop','Square',tr('Detener','Stop'),false,'danger'):
      act('step','StepForward',tr('Paso a paso','Step'),runDisabled||offline&&next>=2&&!ready)+
      ((offline||gpu&&checking)&&!ready?'':act('run','Play',tr('Ejecutar','Run'),runDisabled,'accent')))}
    ${link}
    ${act('close','X',tr('Cerrar','Close'),false,'r03Icon')}
   </div>
   <div class="r03Steps">${names.map((n,i)=>`<button data-r="node-${i}" class="${i===next?'current':''} ${i<next?'done':''} ${i===inspect?'focused':''}" ${working||i>next||failed?'disabled':''}><b>${icon(glyphs[i],15)} <small>${i<next?'✓':'0'+(i+1)}</small></b>${labels()[i]}</button>`).join('')}</div>
   <div class="r03Foot"><span>R03 · ${tr('Simulación','Simulation')} · ${mode==='line'?'CV-03':tr('Solo GPU local','Local GPU only')}</span>${esc(txt)}</div>`
 }
 function refresh(connect=false){
  if(probe||!rig||gpu&&!gpu.linked&&!connect)return
  const task=checking=new AbortController()
  const {signal}=task
  if(gpu){reason='';status=null}
  probe=(async()=>{
   if(connect)await gpu.connect(signal)
   signal.throwIfAborted()
   const reply=await requestGPU('status',{},signal)
   if(!signal.aborted)status=reply.data
  })().catch(e=>{
   if(signal.aborted)return
   status={error:localError(e)}
   if(gpu)reason=status.error
  }).finally(()=>{if(task===checking){probe=checking=null;draw()}})
  draw()
 }
 function disconnect(){
  checking?.abort();probe=checking=null
  gpu?.disconnect()
  status=null
 }
 function switchMode(m,fromFlow=false){
  mode=m;document.body.dataset.r03=m
  if(m==='line'){
   if(!fromFlow&&!flow.status().running&&!flow.action('get').graph.nodes.some(n=>n.command.startsWith('r03.')))flow.action('r03')
   flow.open()
  }else if(!fromFlow)flow.open(false)
  draw()
 }
 function clear(){
  next=0;inspect=0;attempts=0;phase=reason=op='';failed=false
  captured=detection=target=plan=analysis=firstPhoto=null
 }
 function close(restore=true){
  if(!rig)return
  controller?.abort();controller=null
  disconnect();gpu=null
  const release=owner.release,old=rig
  rig=owner=null
  if((flow.status().running||flow.status().next)&&flow.action('get').graph.nodes.some(n=>n.command.startsWith('r03.')))flow.action('stop')
  if(mode==='line')flow.open(false)
  document.body.classList.remove('r03Active');delete document.body.dataset.r03
  for(const el of [panel,dock,pop]){el.hidden=true;el.replaceChildren()}
  old.dispose();clear();release(restore)
 }
 function open(m='robot',fromFlow=false){
  if(!rig){
   if(!fromFlow&&flow.status().running)throw Error(tr('Detén antes el flujo activo.','Stop the active workflow first.'))
   const session=acquire()
   try{rig=createR03Rig({doc:session.doc,view,yawDeg:config.yawDeg})}catch(e){session.release(true);throw e}
   owner=session
   if(webCodex)gpu=createWebGPU()
   clear();next=1;inspect=1
   document.body.classList.add('r03Active')
   panel.hidden=dock.hidden=false
   refresh()
  }
  switchMode(m,fromFlow)
 }
 function reset(){
  if(!rig||controller)return
  const session=owner
  rig.dispose();clear()
  try{rig=createR03Rig({doc:session.doc,view,yawDeg:config.yawDeg});next=inspect=1}
  catch(e){close();throw e}
  draw()
 }
 const check=signal=>{if(signal.aborted||!rig)throw new DOMException('R03','AbortError')}
 function take(){
  detection=target=plan=analysis=null
  captured=rig.capture();attempts++
  return rememberStep({width:captured.width,height:captured.height,attempts},{image:captured.image})
 }
 async function perform(i,p,signal){
  check(signal)
  if(i!==next)throw Error(tr('Orden de nodos incorrecto. Reinicia R03.','Invalid step order. Reset R03.'))
  op=names[i];inspect=i;phase=reason='';draw()
  let result
  if(i===1){result=take();firstPhoto=captured}
  if(i===2){
   op='vision';draw()
   await probe;check(signal)
   const prompt=p.prompt||config.prompt||defaults()
   let fail
   for(let j=0;j<((p.retry??config.retry)?2:1);j++){
    if(j)take()
    const {data,ms}=await requestGPU('vision',{image:captured.image,prompt},signal)
    check(signal);detection=data
    analysis={image:captured.image,prompt,model:data.model||'Cosmos Reason2 2B',elapsedMs:data.elapsedMs??ms,
     response:data.response??JSON.stringify({found:data.found,bbox:data.bbox}),attempts}
    if(data.found){
     try{target=rig.locate(data);break}catch(e){fail=e.message}
    }
   }
   if(!target){
    reason=fail||tr('Sin detección. CV-03 detenida.','No detection. CV-03 stopped.')
    next=1;return rememberStep({found:false,attempts,model:analysis.model,elapsedMs:analysis.elapsedMs},analysis)
   }
   result=rememberStep({found:true,attempts,...target,model:detection.model,bbox:detection.bbox,elapsedMs:analysis.elapsedMs},analysis)
  }
  if(i===3){
   const reply=await requestGPU('plan',rig.request(target),signal)
   check(signal);const data=reply.data
   if(data.provider!=='cuRobo'||!data.gpu||!Array.isArray(data.steps))throw Error('cuRobo · Invalid plan')
   const n=data.steps.findLastIndex(s=>s.phase==='lift')
   if(n<=data.pickIndex||n>=data.placeIndex)throw Error('cuRobo · Invalid lift')
   rig.preview(data);rig.showPath(showPath)
   plan=data;split=n;planMs=reply.ms
   result={gpu:plan.gpu,steps:plan.steps.length,ms:planMs}
  }
  if(i===4||i===5){
   await rig.execute(plan,{signal,speed:config.speed,fromIndex:i===4?0:split,toIndex:i===4?split:plan.steps.length-1,
    onStage:name=>{phase=name;draw()}})
   check(signal);result={deposited:i===5}
  }
  next=inspect=i+1;phase=op='';draw()
  return result
 }
 async function run(stop,p={},external){
  if(controller)throw Error(tr('R03 está ocupado.','R03 is busy.'))
  if(!rig||failed||next>=6||stop<next)throw Error(tr('Reinicia R03.','Reset R03.'))
  if(!external&&(flow.status().running||flow.status().next))throw Error(tr('Detén o completa el flujo activo de la línea.','Stop or finish the active line workflow.'))
  controller=new AbortController()
  const current=controller,signal=external?AbortSignal.any([external,controller.signal]):controller.signal
  try{
   let result
   while(next<=stop){
    result=await perform(next,p,signal)
    if(result?.found===false)break
    if(next===4&&stop>3)await new Promise(r=>setTimeout(r,700))
   }
   return result
  }catch(e){
   if(current===controller){
    reason=signal.aborted?tr('Detenido. Reinicia R03.','Stopped. Reset R03.'):localError(e)
    failed=next>=4||signal.aborted
   }
   throw e
  }finally{if(current===controller){controller=null;phase=op='';draw()}}
 }
 async function resume(){
  if(next!==6||!rig||controller)throw Error(tr('Confirma el depósito antes de reanudar.','Confirm placement before resuming.'))
  if(!owner.resume)return reset()
  const handoff=owner.resume
  close(false)
  await handoff()
 }
 async function command(name,p,signal){
  if(controller)throw Error(tr('R03 está ocupado.','R03 is busy.'))
  if(name==='prepare'||name==='cycle'){
   if(!rig)open($('#flow').hidden?'robot':'line',true)
   else reset()
   if(name==='prepare')return {robot:'R03',conveyor:'CV-03',ready:true}
   const result=await run(5,p,signal)
   return analysis?rememberStep(result,analysis):result
  }
  const i=names.indexOf(name)
  if(i!==next||!rig||i<1)throw Error(tr('Inicia el flujo con R03 · Esperar caja.','Start with R03 · Wait for box.'))
  return run(i,p,signal)
 }
 async function click(e){
  const k=e.target.closest('button[data-r]')?.dataset.r
  if(!k)return
  try{
   if(k==='close')close()
   else if(k==='tools')tools?.()
   else if(k==='resume')await resume()
   else if(k==='stop'){controller?.abort();if(flow.status().running)flow.action('stop')}
   else if(k==='reset'){if(mode==='line')flow.action('stop');reset()}
   else if(k==='check')refresh()
   else if(k==='connect'&&gpu&&!controller&&e.isTrusted)refresh(true)
   else if((k==='disconnect'||k==='cancel')&&gpu&&!controller){disconnect();reason='';draw()}
   else if(k==='path'){showPath=!showPath;rig.showPath(showPath);draw()}
   else if(['line','robot','floor'].includes(k))switchMode(k)
   else if(k==='run'||k==='step')await run(k==='run'?5:next)
   else if(k.startsWith('node-')){
    const i=Number(k.slice(5))
    if(i===next)await run(next)
    else if(i===2||i===1){inspect=i;switchMode('robot');panel.querySelector('.r03Scroll').scrollTop=0}
    else if(i===3&&plan){showPath=!showPath;rig.showPath(showPath);draw()}
    else {inspect=i;draw()}
   }
  }catch(e){if(!reason&&e.name!=='AbortError')notice(e.message)}
 }
 for(const s of [dock,panel,pop])s.addEventListener('click',click)
 panel.addEventListener('input',e=>{
  if(e.target.id==='r03Prompt'){
   config.prompt=e.target.value
   if(next===3){target=detection=analysis=null;next=inspect=2}
  }else if(e.target.id==='r03Angle'){
   config.yawDeg=+e.target.value
   if(mode==='line')flow.action('stop')
   reset()
  }else if(e.target.id==='r03Retry')config.retry=e.target.checked
  else if(e.target.id==='r03Speed')config.speed=+e.target.value
  save()
 })
 button.onclick=()=>{try{open()}catch(e){notice(e.message)}}
 document.addEventListener('easy-twin-language',draw)
 window.addEventListener('resize',()=>{if(rig)pop.hidden=mode!=='floor'&&innerWidth>850})
 return {open,close,command,analyzePhoto,get active(){return !!rig}}
}
