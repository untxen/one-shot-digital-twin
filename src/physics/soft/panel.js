import {Group,Vector3,MathUtils} from 'three'
import {configuration,limits,experiments,isSoftMode} from './config.js'
import {createRig as stackRig} from './stack.js'
import {createRig as isolationRig} from './isolation.js'
import {makeMotion,duration,hz} from './motion.js'
import {createSoftRig} from './scene.js'
import {plot,plotTime} from './plot.js'

const t=(es,en)=>document.documentElement.lang==='en'?en:es
const number=(n,d=1)=>n.toFixed(d).replace('.',t(',','.'))
const fields=()=>({
 height:[t('Altura de caída','Drop height'),'m',.01],
 mass:[t('Masa en caída','Falling mass'),'kg',.05],
 stiffness:[t('Rigidez','Stiffness'),'%',.01],
 damping:[t('Amortiguación','Damping'),'%',.01]
})
const labels=()=>({ball:t('Pelota','Ball'),bumper:t('Tope de goma','Rubber bumper'),stack:t('Apilado de cajas','Carton stack'),isolation:t('Amortiguadores','Vibration mounts')})
const starts=()=>({stack:t('Apilar','Stack'),isolation:t('Arrancar','Start')})
const localize=table=>Object.fromEntries(Object.entries(table).map(([k,[es,en,unit]])=>[k,[t(es,en),unit]]))
function reading(c,v,unit,step){
 return (unit==='%'&&c.mode!=='isolation'?Math.round(v*100):number(v,step>=1?0:2))+' '+unit
}
function measurement(e){
 const result=e.motion.display.read()
 if(e.config.mode!=='stack')return result
 // Workflow percentages retain the 0..1 convention of soft.run.
 return {...result,compression:result.compression/100,peakCompression:result.peakCompression/100,permanent:result.permanent/100}
}
const metrics=()=>({compression:[t('Compresión','Compression'),'%'],force:[t('Fuerza de contacto','Contact force'),'N'],dissipated:[t('Energía disipada','Dissipated energy'),'J']})
const presets={rubber:[.48,.18],silicone:[.55,.55],foam:[.19,.88]}
const up=new Vector3(0,0,1)

export function mountSoftBodies({$,icon,esc,view,doc,selected,select,notice,edit,add,prepare,blocked}){
 const bank=new Map(),root=view.softRoot=new Group()
 root.name='SoftBodies';view.scene.add(root)
 function section(parent,id){
  const el=document.createElement('section');el.id=id;el.hidden=true;el.translate=false;$(parent).append(el);return el
 }
 const panel=section('#right','softPanel'),dock=section('article','softDock')
 let current,active=false,strain=false,rate=.5,metric='compression',curve,reference,run,wasSim=false
 const find=o=>bank.get(o)
 const text=(id,value)=>{const el=document.getElementById('soft-'+id);if(el)el.textContent=value}
 const act=(k,g,label,style='',pressed)=>`<button type="button" class="${style}" data-soft="${k}" title="${esc(label)}" aria-label="${esc(label)}" ${pressed==null?'':`aria-pressed="${pressed}"`}>${icon(g,15)}<span>${esc(label)}</span></button>`
 function tracking(entry){
  const {object,rig}=entry
  let visible=true
  for(let o=object;o;o=o.parent)if(!o.visible){visible=false;break}
  object.updateWorldMatrix(true,false)
  const moved=!rig.root.matrix.equals(object.matrixWorld)||rig.root.visible!==visible
  if(moved){
   rig.root.visible=visible;rig.root.matrix.copy(object.matrixWorld);rig.root.matrixWorldNeedsUpdate=true
   rig.root.updateMatrixWorld(true);view.invalidate()
  }
 }
 function advance(entry,seconds){
  entry.seconds=MathUtils.clamp(seconds,0,duration)
  if(entry.motion.seek(entry.seconds)){entry.rig.render();view.invalidate()}
  if(active&&current===entry)paint()
 }
 function refresh(){
  const live=new Set()
  doc().root.traverse(o=>{if(o.userData.softBody)live.add(o)})
  let changed=false
  for(const [object,e] of bank)if(!live.has(object)||e.key!==JSON.stringify(configuration(object.userData.softBody))){
   if(run?.entry===e)stop(true)
   view.selectionProxy?.delete(object)
   e.rig.dispose();bank.delete(object)
   if(e===current){current=undefined;changed=true}
  }
  for(const object of live)if(!bank.has(object)){
   const config=configuration(object.userData.softBody)
   const make=config.mode==='stack'?stackRig:config.mode==='isolation'?isolationRig:createSoftRig
   const motion=makeMotion(config),rig=make(motion.display,config)
   rig.root.matrixAutoUpdate=false;root.add(rig.root)
   view.selectionProxy?.set(object,rig.root)
   const entry={object,motion,rig,config,seconds:0,key:JSON.stringify(config)}
   bank.set(object,entry);tracking(entry)
   view.invalidate()
  }
  if(active&&(changed||!current)){
   const e=find(selected())||bank.values().next().value
   if(e)choose(e)
   else draw()
  }else if(active)draw()
 }
 function focus(entry=current){
  if(!entry)return
  const {object,config:c}=entry
  if(view.camera.isOrthographicCamera){view.setCamera('perspective');$('#vname').textContent=t('Perspectiva','Perspective')}
  const camera=view.camera,bumper=c.mode==='bumper'
  const fit=experiments[c.mode]?.camera(c)
  const center=object.localToWorld(fit?new Vector3(...fit.center):new Vector3(-.03,0,.44*(c.height+.24)-.06+(bumper?.08:0)))
  const scale=object.getWorldScale(new Vector3()).toArray().map(Math.abs)
  const span=Math.max(fit?.span??(c.height+.69+(bumper?.17:0)),1.2/Math.max(.25,camera.aspect))*Math.max(...scale)
  const dir=new Vector3(.3,-.96,.28).transformDirection(object.matrixWorld)
  camera.zoom=1;camera.near=Math.max(.00001,.001*span);camera.far=Math.max(camera.far,span*100)
  camera.position.copy(center).addScaledVector(dir,span/(2*Math.tan(MathUtils.degToRad(camera.fov/2))))
  view.orbit.target.copy(center);camera.updateProjectionMatrix();view.orbit.update();view.invalidate()
 }
 function stop(interrupt=false){
  if(!run)return
  const job=run;run=null
  job.clean?.()
  if(interrupt)job.reject?.(new DOMException(t('Ensayo detenido.','Test stopped.'),'AbortError'))
  else job.resolve?.(measurement(job.entry))
  transport()
 }
 function close(){
  if(!active)return
  if(run&&!run.resolve)stop(true)
  current?.rig.setStrain(false);current=curve=reference=null
  active=false;strain=false
  document.body.classList.remove('softOpen')
  for(const el of [panel,dock]){el.hidden=true;el.replaceChildren()}
  view.invalidate()
 }
 function choose(e){
  if(current!==e){
   if(run&&!run.resolve)stop(true)
   current?.rig.setStrain(false)
   current=e;curve=e.motion.curve()
   const curves=experiments[e.config.mode]?.curves||Object.keys(metrics())
   if(!curves.includes(metric))metric=curves[0]
   if(reference&&reference.mode!==e.config.mode)reference=null
   e.rig.setStrain(strain)
  }
  draw()
  view.invalidate()
 }
 function onSelect(o){
  if(!active)return
  const e=find(o)
  if(e&&e!==current)choose(e)
  else if(o&&!e)close()
 }
 function create(mode,params={}){
  const scene=doc(),o=new Group(),cfg=configuration({...params,mode})
  o.name={ball:'Pelota',bumper:'Tope_goma',stack:'Apilado',isolation:'Antivibratorios'}[cfg.mode]
  o.userData={kind:'Xform',softBody:cfg}
  o.quaternion.setFromUnitVectors(up,view.up)
  o.scale.setScalar(1/scene.unit)
  const pos=o.position
  if(params.position)pos.fromArray(params.position)
  else{
   pos.copy(view.orbit.target)
   if(scene.factory&&!current)pos.set(2.4,-8.25,0)
   if(scene.demo&&!current)pos.x+=1.35/scene.unit
   pos[scene.axis.toLowerCase()]=((cfg.bench?.135:0)+(scene.factory?.03:.002))/scene.unit
   const gap=1.25/scene.unit
   for(let i=0;i<bank.size;i++){
    if(!Array.from(bank.keys()).some(o=>o.getWorldPosition(new Vector3()).distanceTo(pos)<gap*.95))break
    pos.x+=gap
   }
  }
  add(o)
  return bank.get(o)
 }
 function open(mode,insert=false){
  prepare()
  const e=insert?create(mode):find(selected())||bank.values().next().value
  active=true;panel.hidden=false;document.body.classList.add('softOpen')
  view.setTool('select')
  if(e){
   if(selected()!==e.object)select(e.object)
   choose(e)
   requestAnimationFrame(()=>focus())
  }else draw()
 }
 function patch(e,p){
  if(blocked())throw Error(t('Detén la simulación para editar.','Stop simulation to edit.'))
  const next=configuration({...e.config,...p})
  if(JSON.stringify(next)===e.key)return
  if(run?.entry===e)stop(true)
  edit(()=>{e.object.userData.softBody=next})
 }
 function draw(){
  if(!active)return
  const c=current?.config
  const name=labels(),spec=experiments[c?.mode],options=spec?localize(spec.fields):fields()
  const series=spec?localize(spec.metrics):metrics()
  const tiles=()=>`<div class="softTiles">${Object.entries(name).map(([k,label])=>act(k,'Plus',label)).join('')}</div>`
  const presetsUI={rubber:t('Caucho','Rubber'),silicone:t('Silicona','Silicone'),foam:t('Espuma','Foam')}
  const head=`<div class="softHead">${icon('Orbit',17)}<strong>${t('Cuerpos blandos','Soft bodies')}</strong>${act('close','X',t('Cerrar','Close'),'solo')}</div>`
  if(!current){
   dock.hidden=true
   panel.innerHTML=head+`<div class="softScroll"><p>${t('Añade un ensayo a esta escena.','Add a test to this scene.')}</p>${tiles()}</div>`
   return
  }
  dock.hidden=false
  const selectedPreset=Object.keys(presets).find(k=>c.stiffness===presets[k][0]&&c.damping===presets[k][1])
  const part=(title,k,unit)=>`<div><span>${title}</span><b id="soft-${k}"></b> <small>${unit}</small></div>`
  const scroll=panel.querySelector('.softScroll')?.scrollTop||0
  panel.innerHTML=head+`<div class="softScroll">
   <div class="softRow softObject"><select id="soft-object" aria-label="${t('Objeto','Object')}">${[...bank.keys()].map(o=>`<option value="${o.uuid}" ${o===current.object?'selected':''}>${esc(o.name)}</option>`).join('')}</select>
    ${act('focus','Scan',t('Encuadrar','Frame object'),'solo')}${act('reset','RotateCcw',t('Restablecer parámetros','Reset settings'),'solo')}</div>
   ${spec?`<h3>${name[c.mode]}</h3>`:`<div class="softRow softKinds">${act('as-ball','Circle',name.ball,'',c.mode==='ball')}${act('as-bumper','Cylinder',name.bumper,'',c.mode==='bumper')}</div>
   <h3>${t('Material','Material')}</h3>
   <div class="softRow softMats">${Object.entries(presetsUI).map(([k,label])=>`<button data-soft="${k}" aria-pressed="${k===selectedPreset}">${label}</button>`).join('')}</div>
   `}
   ${(spec?Object.keys(options):['stiffness','damping','height','mass']).map(k=>{
    const [label,unit]=options[k],v=c[k],limitsOf=(spec?.limits||limits)[k],step=limitsOf[2]??options[k][2]
    return `<label class="softField">${label}<output id="soft-${k}">${reading(c,v,unit,step)}</output>
     <input type="range" min="${limitsOf[0]}" max="${limitsOf[1]}" step="${step}" value="${v}" data-field="${k}" aria-label="${label}"></label>`
   }).join('')}
   <label class="softCheck"><input id="soft-bench" type="checkbox" ${c.bench?'checked':''}>${t('Mostrar banco de ensayo','Show test rig')}</label>
   <h3>${spec?t('Resultados','Results'):t('Resultados del impacto','Impact results')}</h3>
   ${strain?`<div class="softLegend">${c.mode==='isolation'?t('Extensión','Extension'):t('Deformación baja','Low strain')}<i></i>${c.mode==='isolation'?t('Compresión','Compression'):t('Alta','High')}</div>`:''}
   <div class="softData">${spec?spec.summary.map(k=>part(series[k][0],k,series[k][1])).join(''):part(t('Compresión máx.','Peak compression'),'peak','%')+part(t('Fuerza máxima','Peak force'),'force','N')+part(t('Energía disipada','Dissipated energy'),'lost','J')+part(t('Rebote','Rebound'),'bounce','cm')}</div>
   <p class="softNote">${spec?t(...spec.note):t('Impacto axial sobre un plano local. Valores de material orientativos.','Axial impact on a local plane. Illustrative material values.')}</p>
   ${tiles()}
  </div>`
  panel.querySelector('.softScroll').scrollTop=scroll
  dock.innerHTML=`<div class="softRow softBar">
   ${act('play','Play',t('Soltar','Drop'),'primary')}${act('rewind','RotateCcw',t('Volver al inicio','Rewind'),'solo')}
   <select id="soft-rate" aria-label="${t('Velocidad','Speed')}">${[.1,.25,.5,1,2].map(n=>`<option value="${n}" ${rate===n?'selected':''}>${n}×</option>`).join('')}</select>
   <output id="soft-time"></output><div class="grow"></div>
   ${act('heat','Grid3x3',t('Deformación','Strain'),'',strain)}
   ${act('peak','StepForward',t('Ir al máximo','Jump to peak'))}
   ${act('csv','Download',t('Exportar CSV','Export CSV'),'solo')}
  </div>
  <div class="softRow softChartBar"><select aria-label="${t('Gráfica','Chart')}" id="soft-metric">${(spec?.curves||Object.keys(series)).map(k=>`<option value="${k}" ${metric===k?'selected':''}>${series[k][0]} (${series[k][1]})</option>`).join('')}</select>
   <output id="soft-value"></output><span class="grow"></span>
   ${reference?`<span class="softRef">${esc(reference.label)}</span>`:''}
   ${act('pin',reference?'X':'Pin',reference?t('Quitar','Clear'):t('Fijar curva','Pin curve'))}
  </div>
  <canvas id="soft-plot" role="slider" tabindex="0" aria-label="${t('Tiempo del ensayo','Test timeline')}" aria-valuemin="0" aria-valuemax="3"></canvas>`
  transport()
  paint()
 }
 function transport(){
  const b=dock.querySelector('[data-soft=play]')
  if(!b)return
  const playing=run?.entry===current
  const label=playing?t('Pausa','Pause'):current?.seconds>=duration?t('Repetir','Replay'):current?.seconds?t('Continuar','Resume'):starts()[current?.config.mode]||t('Soltar','Drop')
  b.title=label;b.setAttribute('aria-label',label)
  b.innerHTML=icon(playing?'Pause':'Play',15)+'<span>'+label+'</span>'
 }
 function paint(){
  if(!active||!current||!curve)return
  const r=current.motion.display.read(),canvas=$('#soft-plot')
  if(!canvas)return
  const spec=experiments[current.config.mode],scale=metric==='compression'&&!spec?100:1
  if(spec)for(const k of spec.summary)text(k,number(r[k],Math.abs(r[k])<1?3:1))
  else{
   text('peak',number(100*r.peakCompression));text('force',number(r.peakForce))
   text('lost',number(r.dissipated,2));text('bounce',number(100*r.rebound))
  }
  text('time',number(r.time,2)+' s')
  text('value',number(r[metric]*scale,spec&&Math.abs(r[metric])<1?3:metric==='dissipated'?2:1)+' '+(spec?.metrics[metric][2]??metrics()[metric][1]))
  canvas.setAttribute('aria-valuenow',r.time.toFixed(3))
  plot(canvas,curve,reference?.data,metric,r.time,number,scale)
 }
 function download(){
  const spec=experiments[current.config.mode]
  const keys=spec?['time',...Object.keys(spec.metrics)]:['time','compression','force','speed','dissipated','rebound']
  const header=spec?keys.map(k=>k+'_'+(spec.metrics[k]?.[2]||'s')).join(','):'time_s,compression_ratio,force_N,speed_m_s,dissipated_J,rebound_m'
  const rows=curve.map(r=>keys.map(k=>r[k].toFixed(6)).join(','))
  const url=URL.createObjectURL(new Blob([[header,...rows].join('\n')],{type:'text/csv'}))
  const a=document.createElement('a');a.href=url;a.download=current.object.name+'.csv';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),4000)
 }
 function manual(at){
  if(!current||blocked())return
  prepare();stop(true);advance(current,at);transport()
 }
 function handle(k){
  if(!k)return
  if(k==='close')return close()
  if(isSoftMode(k))return open(k,true)
  if(!current)return
  if(k==='focus')return focus()
  if(k==='csv')return download()
  if(k==='play'){
   if(run)return stop(true)
   prepare()
   if(current.seconds>=duration)advance(current,0)
   run={entry:current};transport()
  }
  if(k==='rewind')manual(0)
  if(k==='pin'){
   const c=current.config
   const tag=c.mode==='isolation'?c.rpm+' rpm · '+c.stiffness+' kN/m · '+c.damping+'%':c.mode==='stack'?c.count+' × '+c.mass+' kg':labels()[c.mode]+' · '+Math.round(c.stiffness*100)+' / '+Math.round(c.damping*100)+'%'
   reference=reference?null:{label:tag,mode:c.mode,data:curve}
   draw()
  }
  if(k==='peak')manual(curve.reduce((best,p)=>p[metric]>best[metric]?p:best).time)
  if(k==='heat'){
   strain=!strain;current.rig.setStrain(strain);view.invalidate();draw()
  }
  if(k==='as-ball'||k==='as-bumper'||k==='reset'){
   const mode=k==='reset'?current.config.mode:k.slice(3)
   patch(current,configuration({mode,bench:current.config.bench}));manual(0);focus()
  }
  if(Object.hasOwn(presets,k)){
   const [stiffness,damping]=presets[k];patch(current,{stiffness,damping})
  }
 }
 for(const host of [panel,dock]){
  host.addEventListener('click',e=>{
   try{handle(e.target.closest('[data-soft]')?.dataset.soft)}catch(err){notice(err.message)}
  })
  host.addEventListener('change',e=>{
   const el=e.target,k=el.dataset.field
   try{
    if(k){patch(current,{[k]:+el.value});if(k==='height'||k==='count')focus()}
    else if(el.id==='soft-bench')patch(current,{bench:el.checked})
    else if(el.id==='soft-object'){select([...bank.keys()].find(o=>o.uuid===el.value));focus()}
    else if(el.id==='soft-rate')rate=+el.value
    else if(el.id==='soft-metric'){metric=el.value;paint()}
   }catch(err){notice(err.message);draw()}
  })
 }
 panel.addEventListener('input',e=>{
  const k=e.target.dataset.field
  if(!k)return
  const c=current.config,spec=experiments[c.mode]
  text(k,reading(c,+e.target.value,spec?.fields[k][2]??fields()[k][1],+e.target.step))
 })
 dock.addEventListener('pointerdown',e=>{
  const el=e.target
  if(el.id!=='soft-plot'||e.button!==0)return
  el.setPointerCapture(e.pointerId)
  el.onpointermove=ev=>manual(plotTime(el,ev.clientX))
  el.onlostpointercapture=()=>el.onpointermove=null
  manual(plotTime(el,e.clientX))
 })
 dock.addEventListener('keydown',e=>{
  if(e.target.id!=='soft-plot'||!current)return
  const v={Home:0,End:duration,ArrowLeft:current.seconds-1/hz,ArrowRight:current.seconds+1/hz}[e.key]
  if(v!=null){e.preventDefault();manual(v)}
 })
 document.addEventListener('easy-twin-language',draw)
 new ResizeObserver(paint).observe(dock)
 function seek(frame){
  if(!bank.size)return
  if(run)stop(true)
  for(const entry of bank.values())advance(entry,(frame-doc().start)/doc().fps)
  transport()
 }
 function tick(dt,{sim,play}){
  if(!bank.size)return
  if(sim&&!wasSim&&!play)for(const e of bank.values())advance(e,0)
  if(sim&&!play)for(const e of bank.values())if(e.seconds<duration)advance(e,e.seconds+dt)
  if(!sim&&wasSim&&!play)for(const e of bank.values())advance(e,0)
  wasSim=sim
  if(run){
   const {entry,speed}=run
   if(sim||play)stop(true)
   else{
    advance(entry,entry.seconds+dt*(speed||rate))
    if(entry.seconds>=duration)stop()
   }
  }
  for(const e of bank.values())tracking(e)
 }
 function pick(event){
  if(!bank.size||!event)return null
  let distance=view.pickedFace?.distance??Infinity,best=null
  for(const e of bank.values()){
   if(!e.rig.root.visible)continue
   const candidates=[]
   e.rig.root.traverseVisible(o=>{if(o.isMesh)candidates.push(o)})
   const hit=view.ray.intersectObjects(candidates,false)[0]
   if(hit&&hit.distance<distance){distance=hit.distance;best=e.object}
  }
  return best
 }
 async function command(name,p={},signal){
  if(name==='add'){
   prepare()
   const e=create(p.mode||'ball',p)
   if(p.focus)focus(e)
   return {id:e.object.uuid,name:e.object.name}
  }
  const found=[...bank.values()].filter(e=>e.object.uuid===p.id||e.object.name===p.id)
  const e=p.id?(found.length===1?found[0]:null):find(selected())||(bank.size===1&&bank.values().next().value)
  if(!e)throw Error(t('Selecciona un cuerpo blando o indica su id.','Select a soft body or specify its ID.'))
  if(name==='read')return measurement(e)
  if(name==='configure'){patch(e,p);return e.object.userData.softBody}
  if(name!=='run')throw Error('soft.'+name)
  signal?.throwIfAborted()
  prepare();stop(true);advance(e,0)
  return new Promise((resolve,reject)=>{
   const cancel=()=>stop(true)
   run={entry:e,resolve,reject,speed:MathUtils.clamp(p.speed??1,.1,2),clean:()=>signal?.removeEventListener('abort',cancel)}
   signal?.addEventListener('abort',cancel,{once:true});transport()
  })
 }
 return {open,close,refresh,tick,seek,onSelect,pick,command,get active(){return active}}
}
