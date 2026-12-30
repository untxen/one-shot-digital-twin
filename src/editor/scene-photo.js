import {PerspectiveCamera} from 'three'
import {frameJPEG} from '../copilot/capture.js'
import {makeSensor} from '../physical/sensor.js'
import {rememberStep} from '../physical/step-details.js'

const width=640,height=480,aspect=width/height

// Use the world transform at exposure time, including motion of the parent
// link. Never alter the lens, orbit controls or target of the main viewport.
export function photoCamera(current,source,fov){
 const pose=source||current
 let camera
 if(!source&&fov==null&&current.isOrthographicCamera){
  camera=current.clone()
  const half=(current.top-current.bottom)*aspect/2,center=(current.right+current.left)/2
  camera.left=center-half
  camera.right=center+half
  camera.updateProjectionMatrix()
 }else{
  const vertical=fov??(source?source.userData.fov:current.getEffectiveFOV())??33
  camera=new PerspectiveCamera(vertical,aspect,current.near,current.far)
 }
 pose.getWorldPosition(camera.position)
 pose.getWorldQuaternion(camera.quaternion).normalize()
 camera.updateMatrixWorld()
 return camera
}

export function mountPhoto({view,icon,notice,openPilot}){
 const panel=document.createElement('section')
 panel.id='scenePhoto'
 panel.hidden=true
 panel.setAttribute('aria-label','Última foto de la escena')
 panel.innerHTML=`<style>
 #scenePhoto{--edge:54px;position:absolute;z-index:5;right:12px;bottom:var(--edge);width:min(268px,calc(100% - 24px));max-height:calc(100% - var(--edge) - 12px);display:flex;flex-direction:column;background:#1a1c22f7;border:1px solid #ffffff32;border-radius:10px;overflow:auto;box-shadow:0 6px 24px #0006;font-size:12px}
 #tour:not([hidden])~#scenePhoto{--edge:min(106px,23%)}
 #scenePhoto.big{width:min(642px,calc(100% - 24px))}
 #scenePhoto>div,#scenePhoto a,#photoPending{display:flex;align-items:center;gap:7px}
 #scenePhoto>div{padding:4px 6px 4px 10px;flex-shrink:0}
 #scenePhoto strong,#photoPending span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 #scenePhoto small{font-size:10px;font-variant-numeric:tabular-nums;color:#bbbfcb;white-space:nowrap}
 #scenePhoto img{display:block;width:100%;object-fit:contain;min-height:60px;background:#101217}
 #scenePhoto a{color:inherit;text-decoration:none;padding:6px;border-radius:5px}
 #scenePhoto a:hover{background:#ffffff12}
 #scenePhoto button:last-child[aria-pressed],#photoPending{color:#ffb07d}
 #scenePhoto>div:last-child{justify-content:space-between;flex-wrap:wrap}
 #photoPending{font-size:11px;padding:2px 6px;background:#ff985411;border-radius:5px}
 </style>
 <div>${icon('Camera',15,'var(--orange)')}<strong aria-live="polite"></strong><small></small>
 <button type="button" title="Ampliar foto" aria-label="Ampliar foto">${icon('Maximize2',14)}</button>
 <button type="button" title="Cerrar foto" aria-label="Cerrar foto">${icon('X',15)}</button></div>
 <img alt="Foto de la cámara">
 <div><a download>${icon('Download',14)}Descargar JPG</a>
 <button type="button" aria-pressed="false">${icon('Sparkles',14)}Usar en Copilot</button></div>`
 view.host.append(panel)
 const [size,close,pilot]=panel.querySelectorAll('button')
 const title=panel.querySelector('strong'),detail=panel.querySelector('small')
 const image=panel.querySelector('img'),save=panel.querySelector('a')
 const enabled=document.querySelector('#cpView')
 const pending=document.createElement('button')
 pending.id='photoPending'
 pending.hidden=true
 pending.title='Quitar la foto de la siguiente pregunta'
 pending.innerHTML=`${icon('Image',13)}<span></span>${icon('X',13)}`
 document.querySelector('#cpEditor').prepend(pending)
 let render,latest,serial=0
 function cancel(){
  pending.hidden=true
  pilot.setAttribute('aria-pressed','false')
 }
 pending.onclick=cancel
 function updateAttachment(){
  pending.querySelector('span').textContent=(document.documentElement.lang==='en'?'Attached photo · ':'Foto adjunta · ')+title.textContent
 }
 document.addEventListener('easy-twin-language',()=>{if(!pending.hidden)updateAttachment()})
 enabled.addEventListener('change',cancel)
 document.querySelector('#cpReset').addEventListener('click',cancel)
 size.onclick=()=>{
  const big=panel.classList.toggle('big')
  size.title=big?'Reducir foto':'Ampliar foto'
  size.setAttribute('aria-label',size.title)
 }
 close.onclick=()=>{panel.hidden=true;cancel()}
 pilot.onclick=()=>{
  if(!pending.hidden)return cancel()
  openPilot()
  if(!enabled.checked){
   enabled.focus()
   return notice('Activa «Enviar vista 3D» y vuelve a pulsar «Usar en Copilot».')
  }
  updateAttachment()
  pending.hidden=false
  pilot.setAttribute('aria-pressed','true')
 }
 function capture({source,name,fov,frame,simulating}){
  const camera=photoCamera(view.camera,source,fov)
  render??=makeSensor(view,width,height)
  const jpeg=frameJPEG(render(camera))
  const handle='foto-'+(++serial)
  const projection=camera.isOrthographicCamera?'ortho':'perspective'
  const data={handle,camera:name,id:source?.uuid??null,width,height,projection,fov:camera.fov??null,
   position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),frame,simulating}
  cancel()
  latest={...jpeg,handle,label:name,description:'Fotografía de la escena en el fotograma '+Math.round(frame)+' · '+width+' × '+height}
  title.translate=!source
  title.textContent=name
  title.title=name
  detail.textContent=width+' × '+height+' · F'+Math.round(frame)
  image.src=save.href=jpeg.image
  image.alt='Fotografía de '+name
  save.download=handle+'.jpg'
  panel.hidden=false
  // Only metadata reaches workflow variables, the tool log or external MCP.
  return rememberStep(data,{image:jpeg.image})
 }
 function reset(){
  close.onclick()
  latest=null
  image.removeAttribute('src')
  save.removeAttribute('href')
 }
 function takePending(){
  if(pending.hidden||!enabled.checked)return null
  cancel()
  return latest
 }
 return {capture,reset,cancel,takePending,latest:()=>latest,show(){if(latest)panel.hidden=false},available:()=>!!latest}
}
