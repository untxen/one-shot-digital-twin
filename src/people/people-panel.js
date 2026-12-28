import * as T from 'three'
import {SoftwareViewer} from '../rendering/software.js'

const bodies=[['male','Hombre','Mars'],['female','Mujer','Venus']]
const actions=[
 ['idle','De pie','PersonStanding'],['walk','Caminar','Footprints'],['run','Correr','ChevronsRight'],
 ['wave','Saludar','Hand'],['inspect','Inspeccionar','ScanSearch'],['lift','Levantar','Package']
]
const fields={
 height:['Altura con casco','cm',140,215,1],
 speed:['Velocidad','×',.25,2,.01],
 distance:['Recorrido','m',0,20,.01]
}
const travelling=action=>action==='walk'||action==='run'
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n))
const defaultValue={sex:'male',height:1.75,action:'idle',speed:1,distance:0}

// Keep the scale fixed across heights. A smaller preview must still fit a
// raised hand and the longest stride when the viewer turns the figure.
export function peopleFraming(width,height,metres){
 const aspect=Math.max(.01,width/Math.max(1,height))
 const span=Math.max(2.72,1.94/aspect)
 const tilt=.105
 return {span,aspect,tilt,feet:90,ruler:100*metres*Math.cos(tilt)/span}
}

function disposeObject(root){
 if(!root)return
 root.removeFromParent()
 const assets=new Set()
 root.traverse(o=>{
  if(o.geometry)assets.add(o.geometry)
  if(o.material)for(const m of [o.material].flat())assets.add(m)
 })
 for(const a of assets)a.dispose()
}

// The preview owns a small, isolated scene. No GL context or model exists
// before the dialog is opened. Replacing the body cannot mutate the editor.
function preview(container,software,icon){
 const find=s=>container.querySelector(s)
 const target=find('.ppTarget'),state=find('.ppState'),play=find('.ppPlay'),mode=find('.ppMode')
 const camera=new T.OrthographicCamera(-1,1,1,-1,.1,12),scene=new T.Scene()
 const pivot=new T.Group()
 const sun=(color,intensity,x,y,z)=>{
  const l=new T.DirectionalLight(color,intensity)
  l.position.set(x,y,z)
  scene.add(l)
  return l
 }
 const key=sun(0xffe6ce,2.1,3,5,4),fill=sun(0xc9dfff,1.15,-3,1,2),rim=sun(0xffedda,2.95,-1,3,-4)
 scene.add(pivot,new T.HemisphereLight(0xfffaff,0x8292ae,1.18))
 pivot.rotation.y=-.37
 let renderer,root,api,observer,cpu=software,disposed=false,requested='',serial=0
 let config,applied,raf=0,stamp=0,elapsed=0,redraw=true,playing=false,drag=null
 const focused=()=>!disposed&&!document.hidden
 const clean=()=>{
  cancelAnimationFrame(raf);raf=0
  observer?.disconnect()
  disposeObject(root);root=null
  renderer?.dispose?.()
  renderer?.forceContextLoss?.()
  renderer?.domElement.remove()
  renderer=null
 }
 const error=()=>{
  clean()
  mode.textContent='Vista 3D'
  play.hidden=true
  state.hidden=false
  state.textContent='Vista previa no disponible. Puedes ajustar la persona y añadirla a la escena.'
 }
 function schedule(){
  if(!raf&&focused()&&root&&renderer)raf=requestAnimationFrame(draw)
 }
 function draw(t){
  raf=0
  if(!focused()||!root||!renderer)return
  if(t-stamp<1000/(cpu?8:24)-1){schedule();return}
  try{
   const next=applied!==config
   if(next){
    if(applied?.action!==config.action)elapsed=0
    // Keep the worker centred while previewing walking or running.
    api.setPerson(root,{action:config.action,height:config.height,speed:config.speed,distance:0})
    applied=config
   }
   if(playing&&stamp)elapsed+=Math.min(.2,(t-stamp)/1000)
   stamp=t
   if(playing||next||redraw){
    api.posePerson(root,elapsed)
    renderer.render(scene,camera)
    redraw=false
   }
   if(playing)schedule()
  }catch{error()}
 }
 function frame(){
  if(!renderer||!config)return
  const w=Math.max(1,target.clientWidth),h=Math.max(1,target.clientHeight)
  const {span,aspect,tilt,feet,ruler}=peopleFraming(w,h,config.height)
  container.style.setProperty('--ppFoot',feet+'%')
  container.style.setProperty('--ppRuler',ruler+'%')
  const focus=span*(feet/100-.5)/Math.cos(tilt)
  camera.position.set(0,focus+5*Math.sin(tilt),5*Math.cos(tilt))
  camera.lookAt(0,focus,0)
  camera.left=-span*aspect*.5;camera.right=-camera.left
  camera.top=span*.5;camera.bottom=-camera.top
  camera.updateProjectionMatrix()
  redraw=true;schedule()
 }
 function resize(){
  if(!renderer)return
  const w=Math.max(1,target.clientWidth),h=Math.max(1,target.clientHeight)
  const ratio=Math.min(1,370/w,450/h)
  if(cpu)renderer.setSize(Math.round(w*ratio),Math.round(h*ratio))
  else renderer.setSize(w,h,false)
  frame()
 }
 function rotate(d){
  pivot.rotation.y+=d;redraw=true;schedule()
 }
 function syncPlay(){
  const name=playing?'Pausar vista previa':'Reproducir vista previa'
  play.setAttribute('aria-label',name);play.title=name
  play.innerHTML=icon(playing?'Pause':'Play',15)
  stamp=0;schedule()
 }
 function visible(){
  if(!focused()){cancelAnimationFrame(raf);raf=0;stamp=0}
  else schedule()
 }
 function init(){
  if(!cpu){
   try{
    const canvas=document.createElement('canvas')
    const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
    if(context){
     renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
     renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5))
     renderer.toneMapping=T.ACESFilmicToneMapping
     renderer.toneMappingExposure=1.13
    }
   }catch{renderer?.dispose?.();renderer=null}
  }
  if(!renderer){
   cpu=true
   scene.environmentIntensity=.69
   renderer=new SoftwareViewer({root:pivot,grid:{visible:false},key,fill,rim,lighting:{units:new Map()}})
   renderer.toneMappingExposure=1.08
  }
  target.append(renderer.domElement)
  mode.textContent=cpu?'Vista CPU':'Vista 3D'
  playing=!cpu&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches
  syncPlay()
  resize()
  observer=new ResizeObserver(resize)
  observer.observe(target)
 }
 async function replace(sex){
  const id=++serial
  requested=sex;play.hidden=true
  state.hidden=false;state.textContent='Cargando modelo…'
  disposeObject(root);root=null;applied=null
  if(renderer)renderer.domElement.hidden=true
  try{
   api=await import('./person.js')
   if(disposed||id!==serial)return
   const body=await api.createPerson({...config,axis:'Y',unit:1,distance:0})
   if(disposed||id!==serial){disposeObject(body);return}
   root=body;pivot.add(root)
   if(!renderer)init()
   renderer.domElement.hidden=false
   state.hidden=true;play.hidden=false
   frame()
  }catch{if(!disposed&&id===serial)error()}
 }
 play.onclick=()=>{playing=!playing;syncPlay()}
 target.onpointerdown=e=>{
  if(e.button!==0||!root)return
  target.setPointerCapture(e.pointerId)
  drag=e.clientX
 }
 target.onpointermove=e=>{
  if(drag===null||!target.hasPointerCapture(e.pointerId))return
  rotate((e.clientX-drag)*.016);drag=e.clientX
 }
 target.onlostpointercapture=()=>{drag=null}
 target.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault();rotate(e.key==='ArrowLeft'?-.25:.25)
  }else if(e.key==='Home'){e.preventDefault();rotate(-.37-pivot.rotation.y)}
 }
 document.addEventListener('visibilitychange',visible)
 return {
  update(value){
   if(disposed)return
   const changed=!config||Object.keys(value).some(k=>k!=='distance'&&config[k]!==value[k])
   if(!changed)return
   config={...value}
   if(requested!==config.sex)replace(config.sex)
   else frame()
  },
  dispose(){
   disposed=true;clean()
   document.removeEventListener('visibilitychange',visible)
   play.onclick=target.onpointerdown=target.onpointermove=target.onlostpointercapture=target.onkeydown=null
  }
 }
}

export function mountPeople({icon,read,apply,software},createPreview=preview){
 const dialog=document.createElement('dialog')
 dialog.id='peoplePanel'
 dialog.setAttribute('aria-labelledby','ppTitle')
 function options(key,title,list){
  return `<fieldset class="ppChoices pp${key}"><legend>${title}</legend>${list.map(([value,name,ic])=>
   `<label><input type="radio" name="${key}" value="${value}" id="pp-${value}"><span>${icon(ic,17)}${name}</span></label>`
  ).join('')}</fieldset>`
 }
 function slider(key){
  const [name,unit,min,max,step]=fields[key]
  const limits=`min="${min}" max="${max}" step="${step}"`
  return `<div class="ppSlider pp${key}">
   <label for="pp-${key}">${name}<span aria-hidden="true">${String(min).replace('.',',')}–${max} ${unit}</span></label>
   <span class="ppNumber"><input type="number" id="pp-${key}" ${limits} required inputmode="${step===1?'numeric':'decimal'}" aria-label="${name} en ${unit==='×'?'veces':unit}">${unit}</span>
   <input type="range" id="pp-${key}-range" ${limits} aria-label="Ajustar ${name.toLowerCase()}">
   </div>`
 }
 dialog.innerHTML=`
  <form>
   <div class="ppHead">${icon('HardHat',21)}<h2 id="ppTitle"></h2>
    <button class="ppClose" type="button" aria-label="Cerrar" title="Cerrar (Esc)">${icon('X',18)}</button></div>
   <div class="ppBody">
    <div class="ppScene">
     <div class="ppTarget" tabindex="0" role="img" aria-label="Vista previa de la persona"></div>
     <div class="ppRuler" aria-hidden="true"><span></span></div>
     <span class="ppMode">Vista 3D</span><button type="button" class="ppPlay" hidden></button>
     <span class="ppTip">${icon('Rotate3d',14)}Arrastra para girar</span>
     <p class="ppState" role="status"></p>
    </div>
    <fieldset class="ppForm">
     ${options('sex','Modelo',bodies)}
     ${slider('height')}
     ${options('action','Animación',actions)}
     ${slider('speed')}
     ${slider('distance')}
     <p class="ppHint"></p>
    </fieldset>
   </div>
   <div class="ppBottom">
    <p class="ppError" role="alert" hidden></p>
    <div class="ppButtons">
     <button class="btn ppCancel" type="button">Cancelar</button>
     <button class="btn accent ppSave" type="submit"></button>
     <button class="btn muted ppCopy" type="submit" hidden>${icon('UserRoundPlus',15)}Añadir otra</button>
    </div>
   </div>
  </form>`
 document.body.append(dialog)
 const get=s=>dialog.querySelector(s)
 const form=get('form'),panel=get('.ppScene'),save=get('.ppSave'),copy=get('.ppCopy'),error=get('.ppError')
 let state,editing=false,saving=false,viewer
 const update=()=>{
  const move=travelling(state.action)
  get('#pp-distance').disabled=get('#pp-distance-range').disabled=!move
  get('.ppdistance').hidden=!move
  get('.ppRuler span').textContent=Math.round(state.height*100)+' cm'
  const body=bodies.find(([sex])=>sex===state.sex)[1]
  const action=actions.find(([key])=>key===state.action)[1]
  get('.ppTarget').setAttribute('aria-label',`${body} de ${Math.round(state.height*100)} cm. ${action}. Gira con las flechas y pulsa Inicio para restablecer la vista.`)
  get('.ppHint').textContent=move
   ?state.distance?'En la escena recorre la distancia indicada, gira y vuelve. La vista previa muestra el paso en el sitio.':'Aumenta el recorrido para que se desplace en la escena.'
   :state.action==='lift'?'El gesto de levantar se reproduce sin carga.':'Pulsa reproducir en la línea de tiempo para ver el movimiento en la escena.'
  viewer?.update({...state})
 }
 function showRatio(k,value){
  const [,unit,min,max]=fields[k]
  const range=get('#pp-'+k+'-range')
  range.value=String(value)
  range.style.setProperty('--ppRatio',100*(value-min)/(max-min)+'%')
  range.setAttribute('aria-valuetext',String(value).replace('.',',')+' '+unit)
 }
 for(const [k,list] of [['sex',bodies],['action',actions]]){
  for(const [v] of list)get('#pp-'+v).onchange=e=>{
   if(!e.target.checked||saving)return
   state[k]=v;update()
  }
 }
 for(const k of Object.keys(fields)){
  const input=get('#pp-'+k),range=get('#pp-'+k+'-range')
  input.oninput=range.oninput=e=>{
   if(saving||!e.target.validity.valid)return
   const value=e.target.valueAsNumber
   if(!Number.isFinite(value))return
   if(e.target===range)input.value=range.value
   state[k]=k==='height'?value/100:value
   showRatio(k,value);update()
  }
 }
 function lock(active){
  saving=active
  for(const item of [get('.ppForm'),save,copy,get('.ppCancel'),get('.ppClose')])item.disabled=active
  form.setAttribute('aria-busy',String(active))
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(saving||!dialog.open||!form.reportValidity())return
  const replace=editing&&e.submitter!==copy
  const value={...state,distance:travelling(state.action)?state.distance:0}
  lock(true);error.hidden=true
  try{
   await apply(value,replace)
   dialog.close()
  }catch(reason){
   error.textContent=reason?.message||'No se pudo añadir la persona.'
   error.hidden=false
  }finally{lock(false)}
 }
 get('.ppClose').onclick=get('.ppCancel').onclick=()=>{if(!saving)dialog.close()}
 dialog.addEventListener('cancel',e=>{if(saving)e.preventDefault()})
 dialog.addEventListener('close',()=>{if(!dialog.open){viewer?.dispose();viewer=null}})
 dialog.addEventListener('keydown',e=>e.stopPropagation())
 for(const type of ['dragenter','dragover','drop'])dialog.addEventListener(type,e=>{e.preventDefault();e.stopPropagation()})
 return function openPeople(){
  if(dialog.open||saving)return
  viewer?.dispose()
  const selected=read()
  editing=!!selected
  state={...defaultValue}
  if(bodies.some(([s])=>s===selected?.sex))state.sex=selected.sex
  if(actions.some(([a])=>a===selected?.action))state.action=selected.action
  for(const [k,[,,min,max,step]] of Object.entries(fields)){
   const scale=k==='height'?100:1
   const raw=(Number.isFinite(selected?.[k])?selected[k]:defaultValue[k])*scale
   const value=+clamp(Math.round(raw/step)*step,min,max).toFixed(2)
   state[k]=value/scale
   get('#pp-'+k).value=String(value);showRatio(k,value)
  }
  for(const [k,list] of [['sex',bodies],['action',actions]]){
   for(const [v] of list)get('#pp-'+v).checked=state[k]===v
  }
  get('#ppTitle').textContent=editing?'Editar persona':'Añadir persona'
  copy.hidden=!editing
  save.innerHTML=icon(editing?'Check':'Plus',16)+(editing?'Guardar cambios':'Añadir a la escena')
  error.hidden=true
  dialog.showModal()
  get('.ppBody').scrollTop=0
  get('#pp-'+state.sex).focus({preventScroll:true})
  viewer=createPreview(panel,software,icon)
  update()
 }
}
