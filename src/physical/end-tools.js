import * as T from 'three'
import {createGripper} from './grippers.js'
import {lookupTool} from '../catalog/effectors.js'
import {prepareTool,originalTool} from './tool-source.js'
import {chooseTool} from './effector-picker.js'
import {applyVacuum,previewVacuum} from './vacuum-head.js'

const en=()=>document.documentElement.lang==='en'
const t=(es,eng)=>en()?eng:es
const options={
 parallel:['Pinza paralela','Parallel gripper','Dos mordazas rígidas para caras opuestas.','Two rigid jaws for opposite faces.'],
 flex:['Pinza flexible','Soft gripper','Los dedos se ajustan al contorno al cerrar.','The fingers conform to the part as they close.'],
 vacuum:['Ventosa doble','Twin suction cups','Dos copas para piezas con apoyo superior.','Two cups for parts with a top contact surface.'],
 pad4:['Ventosas ×4','Suction cups ×4','Cuatro apoyos en los extremos de la caja.','Four cups near the corners of the carton.'],
 pad6:['Ventosas ×6','Suction cups ×6','Seis apoyos repartidos en tres pares.','Six cups arranged in three pairs.'],
 empty:['Brida libre','Empty flange','Desmonta la herramienta de esta brida.','Remove the tool from this flange.']
}
const title=id=>lookupTool(id)?.name||t(...options[id])
const presets={panda:['parallel','flex','vacuum'],arm:['parallel','flex','vacuum'],flange:['empty','parallel','flex','vacuum'],fanuc:['pad4','pad6']}
const dimensions={mount:.125,open:.05,grip:.028,height:.03}
const fallback=type=>presets[type][0]
const allowed=(type,id)=>presets[type].includes(id)||!!lookupTool(id)
const current=({type,object})=>allowed(type,object.userData.endTool)?object.userData.endTool:fallback(type)
function make(id){
 return lookupTool(id)?originalTool(id,dimensions):createGripper(id,dimensions)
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
export function mountTools({view,doc,objects,selected,select,dialog,modal,icon,esc,edit,blocked,panda,station,flow,notice,addPanda,activeR03,reopen}){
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
  ${icon('Grab',19)}<span><small>${t('Herramienta del robot','End effector')}</small>${esc(title(current(r)))}</span><b>${t('Cambiar','Change')}</b>${icon('ChevronRight',13)}</button>`
 }
 function track(o,entry){
  if(!entry.frame)return
  if(o.userData.aiStation)o=station.wrist(o)
  else if(entry.fanuc)o=o.getObjectByName('J6_link')
  if(!o){entry.frame.visible=false;return}
  let visible=true
  for(let p=o;p;p=p.parent)if(!p.visible){visible=false;break}
  o.updateWorldMatrix(true,false)
  const frame=entry.frame
  // Follow the flange's rigid pose, never an inherited scale or shear.
  const pose=entry.metric?entry.metric.extractRotation(o.matrixWorld).copyPosition(o.matrixWorld):o.matrixWorld
  if(frame.visible===visible&&frame.matrix.equals(pose))return
  frame.visible=visible;frame.matrix.copy(pose)
  frame.updateMatrixWorld(true);view.invalidate()
 }
 function tick(){for(const [o,e] of mounts)track(o,e)}
 async function attach(item,id){
  const o=item.object,entry={id};mounts.set(o,entry)
  try{
   await prepareTool(id)
   if(mounts.get(o)!==entry)return
   const tool=make(id),frame=new T.Group()
   const arm=item.type==='arm',fanuc=item.type==='fanuc',native=!!lookupTool(id)
   const scale=(arm&&!native?.89/dimensions.mount:1)/doc().unit
   const tcp=new T.Group()
   const reach=tool.mount??dimensions.mount
   tcp.scale.setScalar(scale)
   tcp.position.z=(arm?-1:1)*reach*scale
   if(arm)tcp.rotation.z=Math.PI/2
   else if(fanuc){tcp.position.set((.17+reach)*scale,0,0);tcp.rotation.y=-Math.PI/2}
   else tcp.rotation.x=Math.PI
   tcp.add(tool.root);frame.add(tcp);frame.matrixAutoUpdate=false
   Object.assign(entry,{frame,tool,fanuc,metric:native?new T.Matrix4():null})
   root.add(frame);track(o,entry);view.invalidate()
  }catch(error){if(mounts.get(o)===entry){mounts.delete(o);notice(error.message)}}
 }
 function refresh(){
  robots=[]
  for(const o of objects().values()){
   const r=identify(o)
   if(r)robots.push(r)
  }
  const wanted=new Map()
  for(const r of robots){
   if(r.type==='arm'||r.type==='flange'||r.type==='fanuc'&&lookupTool(current(r))){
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
 async function install(r,id,signal,progress){
  if(blocked()||flow.status().running)throw Error(t('Detén antes la simulación y el flujo.','Stop simulation and the workflow first.'))
  const o=r.object
  if(!allowed(r.type,id)||objects().get(o.uuid)!==o)throw Error(t('Vuelve a seleccionar el robot.','Select the robot again.'))
  if(id===current(r))return
  const reopenStation=activeR03()&&robotOf(selected())?.object===o
  if(r.type==='panda')await panda.change(o,id,signal,progress)
  else{
   await prepareTool(id,progress,signal)
   signal.throwIfAborted()
   if(lookupTool(id))make(id).dispose()
   if(blocked()||objects().get(o.uuid)!==o||flow.status().running)throw Error(t('La escena ha cambiado.','Scene changed.'))
   if(flow.status().next)flow.action('stop')
   edit(()=>{
    if(r.type==='fanuc'&&!o.userData.aiStation&&!applyVacuum(o,lookupTool(id)?'empty':id))throw Error('FANUC · TCP')
    if(r.type==='arm')for(const child of o.children)if(child.isMesh)child.visible=id==='parallel'
    if(id===fallback(r.type))delete o.userData.endTool
    else o.userData.endTool=id
   })
  }
  select(o);view.invalidate()
  if(reopenStation&&!lookupTool(id))await reopen()
  notice(t('Herramienta montada · ','Tool mounted · ')+title(id))
 }
 function open(){
  if(!robots.length)return addPanda()
  const initial=robotOf(selected())||robots.find(i=>i.type==='panda')||robots.find(i=>i.object.name.startsWith('R03_'))||robots[0]
  chooseTool({initial,robots,current,options,presets,thumbs,loadPreviews,install,dialog,modal,icon,esc})
 }
 document.addEventListener('easy-twin-language',()=>{
  const button=document.querySelector('#inspector .endToolButton')
  if(button)button.outerHTML=info(selected())
 })
 function pathFrame(object){
  const mount=robotOf(object)?.object,entry=mounts.get(mount)
  if(!entry?.frame)return
  track(mount,entry)
  return entry.frame
 }
 const pathTip=object=>pathFrame(object)?.children[0].getWorldPosition(new T.Vector3())
 return {info,open,tick,refresh,pathFrame,pathTip}
}
