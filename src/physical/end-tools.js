import * as T from 'three'
import {createGripper} from './grippers.js'
import {handFactory,loadHand} from './hand-e.js'
import {applyVacuum,previewVacuum} from './vacuum-head.js'

const en=()=>document.documentElement.lang==='en'
const t=(es,eng)=>en()?eng:es
const options={
 parallel:['Pinza paralela','Parallel gripper','Dos mordazas rígidas para caras opuestas.','Two rigid jaws for opposite faces.'],
 flex:['Pinza flexible','Soft gripper','Los dedos se ajustan al contorno al cerrar.','The fingers conform to the part as they close.'],
 'hand-e':['Robotiq Hand-E','Robotiq Hand-E','Dos correderas con apertura adaptada a la escena.','Two slides with opening adapted to the scene.'],
 vacuum:['Ventosa doble','Twin suction cups','Dos copas para piezas con apoyo superior.','Two cups for parts with a top contact surface.'],
 pad4:['Ventosas ×4','Suction cups ×4','Cuatro apoyos en los extremos de la caja.','Four cups near the corners of the carton.'],
 pad6:['Ventosas ×6','Suction cups ×6','Seis apoyos repartidos en tres pares.','Six cups arranged in three pairs.'],
 empty:['Brida libre','Empty flange','Desmonta la herramienta de esta brida.','Remove the tool from this flange.']
}
const title=id=>t(...options[id])
const presets={panda:['parallel','flex','hand-e','vacuum'],arm:['parallel','flex','hand-e','vacuum'],flange:['empty','parallel','flex','hand-e','vacuum'],fanuc:['pad4','pad6']}
const dimensions={mount:.125,open:.05,grip:.028,height:.03}
const fallback=type=>presets[type][0]
const current=({type,object})=>presets[type].includes(object.userData.endTool)?object.userData.endTool:fallback(type)
function make(id){
 return id==='hand-e'?handFactory(dimensions):createGripper(id,dimensions)
}
const thumbs=new Map()
async function loadPreviews(ids){
 const missing=ids.filter(id=>!thumbs.has(id)&&id!=='empty')
 if(!missing.length)return
 // Render a small product view from the actual mesh once per browser tab.
 // The existing graphics context and camera of the editor are never changed.
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
 renderer.setSize(400,220)
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,.55,-.55,.01,12)
 camera.up.set(0,0,1)
 scene.add(new T.HemisphereLight(0xf6faff,0xd4e1f8,2))
 for(const [x,y,z,power] of [[2,-1,3,2.4],[-1,3,1,2.6],[1,1,-2,.75]]){
  const light=new T.DirectionalLight(0xffffff,power)
  light.position.set(x,y,z);scene.add(light)
 }
 try{
  for(const id of missing){
   if(id==='hand-e')try{await loadHand()}catch{continue}
   const pad=id.startsWith('pad')
   const item=pad?{root:previewVacuum(id)}:make(id)
   const {root}=item
   const frame=new T.Group();frame.add(root);scene.add(frame)
   const box=new T.Box3().setFromObject(root)
   const size=box.getSize(new T.Vector3())
   const ratio=(pad?.98:.96)/Math.max(size.x,size.y,size.z)
   frame.scale.setScalar(ratio)
   frame.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-ratio)
   camera.position.set(2.9,-1.7,pad?-1.35:-.78);camera.lookAt(0,0,0)
   renderer.render(scene,camera)
   thumbs.set(id,renderer.domElement.toDataURL())
   frame.removeFromParent()
   if(pad)root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})
   else item.dispose()
  }
 }finally{renderer.dispose();renderer.forceContextLoss()}
}
function identify(o){
 if(o.userData.pandaCell)return {object:o,type:'panda'}
 if(o.userData.aiStation||o.name.includes('_FANUC_M710iC_50E')&&o.getObjectByName('Pad4'))return {object:o,type:'fanuc'}
 if(o.name==='Pinza'&&o.parent?.name==='Brazo_robotico')return {object:o,type:'arm'}
 // A free, explicitly named attachment is unambiguous. Never replace
 // geometry on arbitrary imported links or on an occupied TCP.
 if(!o.isMesh&&!o.children.length&&/^(flange|tool0|tool_frame|ee_link)$/i.test(o.name))return {object:o,type:'flange'}
}
export function mountTools({view,doc,objects,selected,select,dialog,modal,icon,esc,edit,blocked,panda,flow,notice,addPanda,activeR03,reopen}){
 let robots=[]
 const mounts=new Map(),root=view.effectorRoot=new T.Group()
 root.name='End_effectors';view.scene.add(root)
 function robotOf(o){
  if(!o)return
  for(let p=o;p;p=p.parent){
   const item=robots.find(r=>r.object===p||r.type==='arm'&&r.object.parent===p)
   if(item)return item
  }
  const children=robots.filter(r=>o.getObjectById(r.object.id))
  if(children.length===1)return children[0]
 }
 function info(o){
  const r=robotOf(o)
  if(!r)return ''
  return `<button type="button" class="endToolButton" data-act="effectors" translate="no" title="${t('Cambiar herramienta','Change tool')}">
  ${icon('Grab',19)}<span><small>${t('Herramienta del robot','End effector')}</small>${title(current(r))}</span><b>${t('Cambiar','Change')}</b>${icon('ChevronRight',13)}</button>`
 }
 function track(o,entry){
  if(!entry.frame)return
  let visible=true
  for(let p=o;p;p=p.parent)if(!p.visible){visible=false;break}
  o.updateWorldMatrix(true,false)
  const frame=entry.frame
  if(frame.visible===visible&&frame.matrix.equals(o.matrixWorld))return
  frame.visible=visible;frame.matrix.copy(o.matrixWorld)
  frame.updateMatrixWorld(true);view.invalidate()
 }
 function tick(){for(const [o,e] of mounts)track(o,e)}
 async function attach(item,id){
  const o=item.object,entry={id};mounts.set(o,entry)
  try{
   if(id==='hand-e')await loadHand()
   if(mounts.get(o)!==entry)return
   const tool=make(id),frame=new T.Group()
   const arm=item.type==='arm'
   // The educational arm is oversized and uses a local -Z tool axis.
   // Imported empty flanges use the outward +Z convention.
   const scale=(arm?.89/dimensions.mount:1)/doc().unit
   tool.root.scale.multiplyScalar(scale)
   tool.root.position.multiplyScalar(scale)
   const tcp=new T.Group()
   tcp.position.z=(arm?-1:1)*dimensions.mount*scale
   if(arm)tcp.rotation.z=Math.PI/2
   else tcp.rotation.x=Math.PI
   tcp.add(tool.root);frame.add(tcp);frame.matrixAutoUpdate=false
   Object.assign(entry,{frame,tool})
   root.add(frame);track(o,entry);view.invalidate()
  }catch(error){mounts.delete(o);notice(error.message)}
 }
 function refresh(){
  robots=[]
  for(const o of objects().values()){
   const r=identify(o)
   if(r)robots.push(r)
  }
  const wanted=new Map()
  for(const r of robots){
   if(r.type==='arm'||r.type==='flange'){
    if(current(r)!==fallback(r.type))wanted.set(r.object,r)
   }
  }
  for(const [o,e] of mounts){
   if(wanted.has(o)&&current(wanted.get(o))===e.id)continue
   e.frame?.removeFromParent();e.tool?.dispose();mounts.delete(o)
  }
  for(const [o,r] of wanted)if(!mounts.has(o))attach(r,current(r))
  tick()
 }
 async function install(r,id){
  if(blocked()||flow.status().running)throw Error(t('Detén antes la simulación y el flujo.','Stop simulation and the workflow first.'))
  const o=r.object
  if(!presets[r.type].includes(id)||objects().get(o.uuid)!==o)throw Error(t('Vuelve a seleccionar el robot.','Select the robot again.'))
  if(id===current(r))return
  const reopenStation=activeR03()&&robotOf(selected())?.object===o
  if(r.type==='panda')await panda.change(o,id)
  else{
   if(id==='hand-e')await loadHand()
   if(blocked()||objects().get(o.uuid)!==o||flow.status().running)throw Error(t('La escena ha cambiado.','Scene changed.'))
   if(flow.status().next)flow.action('stop')
   edit(()=>{
    if(r.type==='fanuc'&&!o.userData.aiStation&&!applyVacuum(o,id))throw Error('FANUC · TCP')
    if(r.type==='arm')for(const child of o.children)if(child.isMesh)child.visible=id==='parallel'
    if(id===fallback(r.type))delete o.userData.endTool
    else o.userData.endTool=id
   })
  }
  select(o);view.invalidate()
  if(reopenStation)await reopen()
  notice(t('Herramienta montada · ','Tool mounted · ')+title(id))
 }
 function open(){
  if(!robots.length)return addPanda()
  let r=robotOf(selected())||robots.find(i=>i.type==='panda')||robots.find(i=>i.object.name.startsWith('R03_'))||robots[0]
  let choice=current(r)
  dialog(t('Herramientas del robot','End effectors'),'<div id="effectorPicker" translate="no"></div>',t('Montar herramienta','Mount tool'),()=>install(r,choice),true)
  const host=modal.querySelector('#effectorPicker')
  const ok=modal.querySelector('[data-act=ok]')
  function mark(){
   ok.disabled=choice===current(r)
   for(const b of host.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===choice))
  }
  function draw(){
   const ids=presets[r.type]
   const robotName=o=>o.userData.label||o.name
   const name=item=>item.type==='arm'?robotName(item.object.parent):item.type==='flange'?robotName(item.object.parent)+' / '+robotName(item.object):robotName(item.object)
   const hint=r.type==='fanuc'?t('Ambos cabezales conservan el punto de agarre de la caja. Al cambiar, R03 reinicia su ciclo y la conexión GPU.','Both heads keep the carton pickup point. Changing tools resets the R03 cycle and GPU connection.'):
    r.type==='panda'?t('El cambio conserva la cámara. Toma una nueva foto antes de volver a recoger.','The camera stays attached. Take a new photo before the next pick.'):
    r.type==='arm'?t('Montaje visual a escala del brazo de ejemplo.','Visual attachment scaled to the example arm.'):
    t('Montaje visual sobre la brida libre, en su eje local +Z.','Visual attachment along the free flange’s local +Z axis.')
   host.innerHTML=`<label class="effRobot">Robot<select id="effRobot">${robots.map((o,i)=>`<option value="${i}" ${o===r?'selected':''}>${esc(name(o))}</option>`).join('')}</select></label>
    <div class="effOptions">${ids.map(id=>`<button type="button" data-tool="${id}">
     <span class="effImage">${icon(id==='empty'?'Unplug':'Grab',32)}${current(r)===id?`<small>${t('Montada','Mounted')}</small>`:''}</span>
     <span class="effDesc"><strong>${title(id)}</strong><small>${id==='hand-e'?'NVIDIA · SimReady':id==='parallel'&&r.type==='panda'?'Franka · Panda':'Easy Twin'}</small><span>${t(...options[id].slice(2))}</span></span>
     <span class="effCheck">${icon('Check',14)}</span></button>`).join('')}</div>
    <p class="effNote">${icon('Info',15)}<span>${hint} ${ids.includes('hand-e')?`<a href="https://huggingface.co/datasets/nvidia/isaacsim-assets/tree/c74182d26508a5dcc5fffe8c0915d95f01a19947/robotiq_hand_e_robotiq_hand_e_base" target="_blank" rel="noopener noreferrer">Hand-E · CC BY 4.0 ↗</a>`:''}</span></p>`
   mark()
   function paint(){
    for(const b of host.querySelectorAll('[data-tool]')){
     const url=thumbs.get(b.dataset.tool)
     if(!url)continue
     const img=new Image();img.alt='';img.src=url
     b.querySelector('.effImage svg')?.replaceWith(img)
    }
   }
   paint();loadPreviews(ids).then(paint).catch(()=>{})
   host.querySelector('select').onchange=e=>{r=robots[+e.target.value];choice=current(r);draw();host.querySelector('select').focus()}
   host.onclick=e=>{
    const button=e.target.closest('[data-tool]')
    if(button){choice=button.dataset.tool;mark()}
   }
  }
  draw()
 }
 document.addEventListener('easy-twin-language',()=>{
  const button=document.querySelector('#inspector .endToolButton')
  if(button)button.outerHTML=info(selected())
 })
 return {info,open,tick,refresh}
}
