import * as T from 'three'
import {t} from './language.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Viewer} from '../rendering/view.js'
import {studio} from '../rendering/lighting.js'
import {createClamp} from '../physics/clamp.js'
import {interpolate} from '../copilot/commands.js'
import {makeArm,graspYaw} from './arm.js'
import {makeSensor} from './sensor.js'
import {ask,expose,markPhoto,mm,inZone,validateSelection} from './perception.js'
import {makeMix} from './mix-bin.js'
import {mode as demoMode,workcellMode} from './mode.js'
import {makeBin} from './bin.js'

const V=T.Vector3, dark='#222832',alu='#9daab6',gun='#47525d'
const slotY=.26,deck=.008
export const lensAngle=2*Math.atan(1.8/2.9553065)*180/Math.PI
const homeLayout=[[.335,-.15],[.345,.036],[.429,-.055],[.515,-.16],[.52,.08]]
const slotX=[.36,.45,.54]
const material=(color,metalness=.1,roughness=.47)=>new T.MeshStandardMaterial({color,metalness,roughness})
function shape(parent,geometry,mat,x,y,z){
 const mesh=new T.Mesh(geometry,typeof mat==='string'?material(mat):mat)
 mesh.position.set(x,y,z);parent.add(mesh)
 return mesh
}
function box(parent,x,y,z,w,d,h,mat,r=0){
 return shape(parent,r?new RoundedBoxGeometry(w,d,h,2,r):new T.BoxGeometry(w,d,h),mat,x,y,z)
}
function bolt(parent,x,y,z,r=.005){
 for(const [rad,h,c,n] of [[r,.002,alu,20],[r*.5,.0022,dark,6]]){
  shape(parent,new T.CylinderGeometry(rad,rad,h,n),c,x,y,z).rotation.x=Math.PI/2
 }
}
function surface(w,h,paint,metal=.12){
 const c=document.createElement('canvas');c.width=w;c.height=h
 paint(c.getContext('2d'),w,h)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return new T.MeshStandardMaterial({map,metalness:metal,roughness:.65})
}
function table(group,colorMode){
 const steel=material(alu,.74,.36),edge=material(gun,.65,.38)
 box(group,.255,0,-.046,.99,.86,.078,edge,.015)
 box(group,.255,0,-.011,.984,.852,.018,steel,.008)
 const mat=surface(1485,1290,(ctx,w,h)=>{
  ctx.fillStyle='#505963';ctx.fillRect(0,0,w,h)
  for(let x=30;x<w;x+=75)for(let y=45;y<h;y+=75){
   ctx.fillStyle='#242931';ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill()
   ctx.strokeStyle='#7d8790';ctx.lineWidth=1.5;ctx.stroke()
  }
  ctx.strokeStyle='#838e99';ctx.lineWidth=1.5;ctx.strokeRect(17,17,w-34,h-34)
 })
 box(group,.255,0,-.003,.971,.837,.006,mat,.002)
 for(const i of [-1,1]){
  for(const z of [-.03,-.056]){
   box(group,.255,i*.43,z,.965,.002,.009,dark)
   box(group,.255+.495*i,0,z,.002,.83,.009,dark)
  }
  for(const j of [-1,1]){
   const x=.255+.445*i,y=.38*j
   box(group,x,y,-.235,.066,.066,.32,edge,.006)
   for(const k of [-1,1])box(group,x+.033*k,y,-.235,.002,.009,.31,dark)
   bolt(group,x,y,.0005,.007)
  }
 }
 box(group,0,0,.005,.264,.252,.01,edge,.005)
 for(const x of [-.112,.112])for(const y of [-.105,.105])bolt(group,x,y,.011,.008)
 if(colorMode)box(group,.43,-.055,.0002,.375,.462,.0004,surface(720,888,(ctx,w,h)=>{
  ctx.fillStyle='#adb5bc';ctx.fillRect(0,0,w,h)
  ctx.strokeStyle='#939da6';ctx.lineWidth=1
  for(let i=0;i<20;i++){
   ctx.beginPath();ctx.moveTo(i*48,0);ctx.lineTo(i*48,h);ctx.moveTo(0,i*48);ctx.lineTo(w,i*48);ctx.stroke()
  }
  ctx.strokeStyle='#f7f9fa';ctx.lineWidth=6
  for(const x of [18,w-18])for(const y of [18,h-18]){
   ctx.beginPath();ctx.moveTo(x,y+(y===18?55:-55));ctx.lineTo(x,y);ctx.lineTo(x+(x===18?55:-55),y);ctx.stroke()
  }
 }))
 // Three slots in a single low-sided aluminium receiver.
 box(group,.45,slotY,.004,.306,.16,deck,edge,.003)
 for(const dir of [-1,1]){
  box(group,.45,slotY+dir*.077,.017,.306,.009,.034,steel,.003)
  box(group,.45+dir*.149,slotY,.017,.009,.15,.034,steel,.003)
 }
 for(const x of slotX){
  box(group,x,slotY,deck,.075,.075,.0004,'#acb7bd')
  box(group,x,slotY,deck+.00025,.072,.072,.0004,dark)
 }
 const warning=surface(512,48,(ctx,w,h)=>{
  ctx.fillStyle='#293038';ctx.fillRect(0,0,w,h);ctx.fillStyle='#ffbf2f'
  for(let x=0;x<w;x+=58){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+28,0);ctx.lineTo(x,48);ctx.lineTo(x-28,48);ctx.fill()}
 })
 for(const x of [-.125,.64])box(group,x,-.431,-.043,.16,.002,.016,warning)
}
function part(parent,color,name){
 const g=new T.Group();parent.add(g)
 g.userData.color=name
 const body=material(color,.09,.43)
 // A narrow seam between the coloured cap and base separates the top face
 // from its side walls, even away from the principal point of the camera.
 box(g,0,0,-.002,.054,.054,.05,body,.004)
 box(g,0,0,.0232,.053,.053,.0014,'#24262b',.0006)
 box(g,0,0,.0252,.043,.043,.0036,material(color,0,.68),.0014)
 return g
}
function installCamera(arm,model,mixed){
 const mount=new T.Group();arm.tcp.add(mount)
 mount.position.set(.085,0,.073)
 mount.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new V(0,-1,0),new V(-1,0,0),new V(0,0,-1)))
 mount.add(model)
 if(mixed)box(arm.tcp,.033,0,.115,.011,.033,.039,gun,.002)
 box(arm.tcp,.057,0,.097,.074,.034,.006,gun,.001)
 bolt(arm.tcp,.044,0,.101,.004);bolt(arm.tcp,.076,0,.101,.004)
 const camera=new T.PerspectiveCamera(lensAngle,4/3,.04,10)
 camera.name='D405 RGB';camera.userData.kind='Camera'
 camera.rotation.x=Math.PI
 camera.position.x=-.009
 mount.add(camera)
 return camera
}
// One independent rig per marker. The host owns the viewer, document,
// animation loop, selection and world placement of the returned group.
export async function createPandaCell(view,mode='mezcla',onPose=()=>{}){
 const {shapes,mixed}=workcellMode(mode)
 const top=mixed ? .018 : shapes ? .032 : .054,grip=mixed ? .017 : shapes ? .036 : .054
 let open=mixed ? .027 : shapes ? .056 : .08
 const start=[.319,-.048,.307,open,0]
 const loader=new GLTFLoader()
 const [{scene:panda},{scene:d405}]=await Promise.all(['panda.glb','d405.glb'].map(file=>loader.loadAsync(file)))
 const root=new T.Group()
 root.name='Panda · '+mode
 root.add(panda);table(root,mode==='color')
 const arm=makeArm(panda,mixed,{open,grip,height:top}),camera=installCamera(arm,d405,mixed)
 const bin=mixed?makeMix(root):shapes?makeBin(root):null
 const blocks=bin?.blocks??[part(root,'#095cfa','azul'),part(root,'#f3292e','roja'),part(root,'#ffaa05','amarilla'),part(root,'#02b363','verde'),part(root,'#095cfa','azul')]
 root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
 const guides=new T.Group(),overlay=new T.Group(),route=new T.Group()
 guides.add(overlay,route);root.add(guides)
 let frustum=false,pending=true,rev=0,pose=start.slice(),layout=bin?.layout??homeLayout,hold,seq=0
 let render,disposed=false,moving=false
 function drawFrustum(){
  for(const o of overlay.children){o.geometry.dispose();o.material.dispose()}
  overlay.clear()
  if(!frustum)return
  camera.updateWorldMatrix(true,false)
  const frame=root.matrixWorld.clone().invert().multiply(camera.matrixWorld)
  const origin=new V().setFromMatrixPosition(frame),lines=[]
  const ends=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,y])=>{
   const d=new V(x,y,0).applyMatrix4(camera.projectionMatrixInverse).applyMatrix4(frame).sub(origin)
   return origin.clone().addScaledVector(d,-origin.z/d.z)
  })
  ends.forEach((v,i)=>lines.push(origin,v,v,ends[(i+1)%4]))
  overlay.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(lines),new T.LineBasicMaterial({color:'#69ebff',transparent:true,opacity:.8})))
 }
 function renderFrame(){
  if(disposed)throw Error(t('La celda se ha eliminado.','The workcell was removed.'))
  render??=makeSensor(view)
  root.updateWorldMatrix(true,false)
  // THREE removes scale from the camera view matrix. Clip in document units.
  const scale=root.matrixWorld.getMaxScaleOnAxis()
  camera.near=.04*scale;camera.far=10*scale;camera.updateProjectionMatrix()
  guides.visible=false
  try{return render(camera)}finally{guides.visible=true}
 }
 function preview(){
  const image=renderFrame()
  pending=false
  return image
 }
 async function analyze(photo,prompt,engine='local',signal,model){
  if(!photo||photo.mode!==mode||photo.cell!==root.uuid)throw Error(t('Toma una foto con esta cámara.','Take a photo with this camera.'))
  signal?.throwIfAborted()
  const result=await ask(photo,prompt,engine,signal,model)
  signal?.throwIfAborted()
  const targets=validateSelection(photo,result,prompt)
  const marked=markPhoto(photo.raw,photo.items,result.ids,mode).toDataURL('image/jpeg',.92)
  return {...result,targets,revision:photo.revision,marked}
 }
 function set(next){
  if(disposed)throw Error(t('La celda se ha eliminado.','The workcell was removed.'))
  const residual=arm.pose(...next)
  if(!(residual<.001))throw Error(t('Objetivo fuera del alcance del Panda.','Target out of reach.'))
  pose=next;hold?.clamp.update()
  onPose([...pose.slice(0,4).map(mm),Math.round(180*pose[4]/Math.PI)])
  if(frustum)drawFrustum()
  view.invalidate();pending=true
 }
 // A preview retains the jaw opening. Only a completed workflow step
 // advances the stored pose used by the next move or photo.
 function pathPose(x,y,z,yaw=pose[4],commit=false){
  if(disposed||hold||moving)return Infinity
  const error=arm.pose(x,y,z,pose[3],yaw)
  if(Number.isFinite(error)){
   if(commit){
    pose=[x,y,z,pose[3],yaw]
    onPose([...pose.slice(0,4).map(mm),Math.round(180*yaw/Math.PI)])
   }
   if(frustum)drawFrustum()
   pending=true;view.invalidate()
  }
  return error
 }
 function reset(mix=false){
  clearPlan()
  hold?.clamp.release();hold=null
  arm.release()
  if(mix&&bin)layout=bin.shuffle()
  else if(mix){
   layout=homeLayout.map(([x,y])=>[x+(Math.random()-.5)*.021,y+(Math.random()-.5)*.035])
   for(let i=layout.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[layout[i],layout[j]]=[layout[j],layout[i]]
   }
  }
  blocks.forEach((b,i)=>{
   const [x,y,a=0]=layout[i]
   b.position.set(x,y,top/2+.0004);b.rotation.set(0,0,a);delete b.userData.slot
  })
  rev++;set(start.slice())
 }
 let speed=1
 function setEffector(id,factory){
  if(disposed)throw Error(t('La celda se ha eliminado.','The workcell was removed.'))
  if(id===arm.effector)return id
  if(hold||moving)throw Error(t('Detén el movimiento y libera la pieza antes de cambiar la herramienta.',
   'Stop motion and release the part before changing tools.'))
  arm.setEffector(id,factory)
  open=start[3]=arm.opening
  set([...pose.slice(0,3),open,pose[4]])
  rev++;pending=true;clearPlan()
  return id
 }
 async function go(to,seconds,signal){
  const from=pose.slice()
  if(to.length===4)to=[...to,0]
  moving=true
  try{await interpolate(seconds/speed,t=>set(to.map((v,i)=>from[i]+(v-from[i])*t)),signal)}
  finally{moving=false}
 }
 async function move(position=[.345,0,.32],seconds=1,signal){
  if(hold)throw Error(t('Deposita primero la pieza que está en la pinza.','Place the part in the gripper first.'))
  const [x,y,z]=position
  if(x<.31||x>.5||Math.abs(y)>.2||z<.16||z>.39)throw Error(t('La pose de observación supera los límites de la celda.','The observation pose exceeds the workcell limits.'))
  await go([x,y,z,open],seconds,signal)
 }
 function clearPlan(){
  for(const item of route.children){item.geometry.dispose();item.material.dispose()}
  route.clear();view.invalidate()
 }
 function plan(target,approach=.17,revision){
  if(!arm.canPick)throw Error(arm.toolWarning)
  if(hold)throw Error(t('La pinza ya está ocupada.','The gripper is already holding a part.'))
  if(revision!==rev)throw Error(t('La mesa ha cambiado. Toma una foto nueva.','The workbench has changed. Take a new photo.'))
  if(!target)throw Error(t('Sin objetivo seleccionado. Revisa la foto y el prompt.','No target selected. Check the photo and prompt.'))
  const {x,y,z}=target
  const yaw=mixed?graspYaw(x,y,target.yaw):0
  if(!inZone(x,y)||z!==top/2||!Number.isFinite(yaw)||approach<.1||approach>.24)throw Error(t('Objetivo fuera de la zona de recogida.','Target outside the pickup zone.'))
  const path=[[x,y,approach,open,0],[x,y,approach,open,yaw],[x,y,z,open,yaw],[x,y,z,grip,yaw]]
  let prev=pose
  for(const endpoint of path){
   for(let j=0;j<=20;j++){
    const sample=endpoint.map((v,k)=>prev[k]+(v-prev[k])*j/20)
    if(!arm.canReach(...sample))throw Error(t('Trayectoria fuera del alcance.','Path out of reach.'))
   }
   prev=endpoint
  }
  clearPlan()
  const line=new T.Line(new T.BufferGeometry().setFromPoints([new V(...pose),new V(...path[0]),new V(...path[2])]),
    new T.LineDashedMaterial({color:'#befa63',dashSize:.014,gapSize:.008,depthTest:false,transparent:true}))
  line.computeLineDistances();line.renderOrder=10;route.add(line)
  const marker=new T.Mesh(new T.RingGeometry(.032,.035,48),new T.MeshBasicMaterial({color:'#bded63',side:T.DoubleSide}))
  marker.position.set(x,y,top+.002);route.add(marker)
  return {target,revision,yaw,path}
 }
 async function pick({target,revision,path,yaw},height=.18,signal){
  if(!arm.canPick)throw Error(arm.toolWarning)
  if(revision!==rev||hold)throw Error(t('Vuelve a calcular el movimiento.','Recalculate the motion plan.'))
  const {x,y,z,color}=target
  arm.prepare(target.form)
  await go(path[0],1.05,signal)
  if(Math.abs(yaw)>.001)await go(path[1],.38+Math.abs(yaw)*.42,signal)
  clearPlan()
  await go(path[2],.95,signal)
  // Contact is checked only after following the visual target. Never snap
  // to the nearest scene object or substitute a ground-truth position.
  const touch=blocks.filter(b=>b.userData.slot==null&&b.position.distanceTo(new V(x,y,z))<.005)
  if(touch.length!==1||touch[0].userData.color!==color||touch[0].userData.form!==target.form||
   (mixed&&(Math.abs(Math.sin(touch[0].rotation.z-yaw))>.16||touch[0].position.distanceTo(new V(x,y,z))>.003)))
   throw Error(t('No hay contacto válido en el punto medido. Reinicia y repite la foto.','No valid contact at the measured position. Reset and take a new photo.'))
  const block=touch[0]
  if(!arm.contact(block))throw Error(t('La herramienta no hace contacto con la superficie. Repite la medición.',
   'The tool does not contact the surface. Measure again.'))
  await go(path[3],arm.effector==='flex'?.66:.38,signal)
  if(!arm.confirm(block)){
   await go(path[2],.3,signal)
   throw Error(t('Las dos mordazas no hacen contacto. Vuelve a medir la pieza.',
    'Both jaws must contact the part. Measure it again.'))
  }
  hold={block,clamp:createClamp({target:block,anchor:arm.tcp})};rev++
  await go([x,y,height,grip,yaw],1.05,signal)
 }
 async function place(index=0,signal){
  if(!hold)throw Error(t('La pinza está vacía.','The gripper is empty.'))
  const free=i=>!blocks.some(b=>b.userData.slot===i)
  const slot=index?index-1:slotX.findIndex((_,i)=>free(i))
  if(slotX[slot]===undefined||!free(slot))throw Error(t('No hay sitio libre en el destino. Reinicia o elige otro hueco.','The destination is occupied. Reset or choose another slot.'))
  const x=slotX[slot],z=deck+top/2
  if(Math.abs(pose[4])>.001)await go([...pose.slice(0,4),0],.4+Math.abs(pose[4])*.36,signal)
  await go([x,slotY,.18,grip],1.35,signal)
  await go([x,slotY,z,grip],.9,signal)
  hold.clamp.release();hold.block.userData.slot=slot;hold=null;rev++
  await go([x,slotY,z,open],.4,signal)
  arm.release()
  await go([x,slotY,.19,open],.8,signal)
  await go([.345,0,.32,open],1.15,signal)
  return slot+1
 }
 function checkSlots(indices){
  const taken=new Set(blocks.map(b=>b.userData.slot).filter(i=>i!=null))
  for(const index of indices){
   const slot=index?index-1:slotX.findIndex((_,i)=>!taken.has(i))
   if(slot<0||taken.has(slot))throw Error(t('Destino ocupado. Elige otro hueco o reinicia la celda.','Destination occupied. Choose another slot or reset the workcell.'))
   taken.add(slot)
  }
 }
 async function photo(){
  // Taking a still cannot consume a pending live update at the end of a move.
  const capture=await expose(renderFrame(),camera,++seq,rev,mode,root)
  capture.cell=root.uuid
  return capture
 }
 function dispose(){
  if(disposed)return
  disposed=true
  hold?.clamp.release();hold=null
  arm.dispose()
  render?.dispose()
  root.removeFromParent()
  const resources=new Set()
  root.traverse(o=>{
   if(o.geometry)resources.add(o.geometry)
   for(const mat of [].concat(o.realMat||o.material||[])){
    resources.add(mat)
    for(const value of Object.values(mat))if(value?.isTexture)resources.add(value)
   }
  })
  for(const resource of resources)resource.dispose()
  root.clear();view.invalidate()
 }
 reset()
 return {view,root,camera,mode,reset,move,plan,pick,place,checkSlots,clearPlan,preview,photo,analyze,dispose,
  setEffector,pathPose,get effector(){return arm.effector},tcp:arm.tcp,
  get canPick(){return arm.canPick},get toolWarning(){return arm.toolWarning},
  get gripController(){return arm.gripController},
  optics(fov){camera.fov=fov;camera.updateProjectionMatrix();drawFrustum();pending=true;view.invalidate()},
  cone(show){frustum=show;drawFrustum();view.invalidate()},
  get pending(){return pending},get pose(){return pose.slice()},
  get rev(){return rev},get held(){return !!hold},
  get count(){return blocks.filter(b=>b.userData.slot!=null).length},
  set speed(x){speed=x},get speed(){return speed}}
}

// Compatibility shell for the original dedicated demo pages. No second
// viewer, render loop, grid or studio is created in the editor.
export async function makeCell(host,onPose){
 const view=new Viewer(host,{})
 const cell=await createPandaCell(view,demoMode,onPose)
 const lighting={...studio('studio'),key:2.05,fill:.75,rim:1.55,environment:.78,ev:-.24}
 view.load({root:cell.root,axis:'Z',unit:1,lighting});view.lock(true)
 view.grid.visible=false;view.floor.position.z=-.4;view.floor.material.opacity=.19
 view.orbit.minDistance=.27;view.orbit.maxDistance=4;view.orbit.maxPolarAngle=Math.PI*.495
 view.key.shadow.normalBias=.0004
 const grid=new T.GridHelper(12,75,0x69717d,0x69717d);grid.rotation.x=Math.PI/2;grid.position.z=-.399
 grid.material.transparent=true;grid.material.opacity=.19;grid.material.depthWrite=false
 view.scene.add(grid)
 const ctx=document.querySelector('#feed').getContext('2d')
 let frame,angle='general'
 function redraw(){
  if(cell.pending)ctx.drawImage(cell.preview(),0,0)
  view.draw()
  frame=requestAnimationFrame(redraw)
 }
 function orient(next=angle){
  angle=next
  const aspect=host.clientWidth/Math.max(1,host.clientHeight)
  const c=view.camera,t=view.orbit.target
  const [offset,size]=angle==='top'?[[0,-.001,1],1.14]:angle==='tool'?[[.8,-1,.44],.56]:[[.74,-1.45,.84],1.125]
  if(angle==='top')t.set(.25,0,.04)
  else if(angle==='tool')t.set(...cell.pose.slice(0,3))
  else t.set(.22,0,.302)
  const radius=size*Math.max(1,1.42/aspect)/(2*Math.tan(c.fov*Math.PI/360))
  c.position.copy(t).add(new V(...offset).setLength(radius))
  view.orbit.update();view.invalidate()
 }
 const dispose=cell.dispose
 cell.dispose=()=>{cancelAnimationFrame(frame);dispose();grid.removeFromParent();grid.dispose()}
 cell.orient=orient
 orient();redraw()
 return cell
}
