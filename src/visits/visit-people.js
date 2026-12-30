import {CircleGeometry,Float32BufferAttribute,Group,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {visitorAvatar} from './avatar.js'
import {visitLocale} from './language.js'

// Keep the room protocol independent from the renderer. The room only carries
// a predefined body and a height in centimetres, never assets or camera poses.
export function appearance(p){
 if((p?.avatar==='male'||p?.avatar==='female')&&Number.isInteger(p.height)&&p.height>=140&&p.height<=215)
  return {avatar:p.avatar,height:p.height}
 return {avatar:'robot'}
}
export const eyeHeight=profile=>profile.avatar==='robot'?1.64:profile.height*.00935

export function avatarForm(icon){
 return `<fieldset id="visitAppearance"><legend>Mi avatar</legend>
  <div class="visitChoices">
   <label><input id="visitRobot" type="radio" name="visitLook" value="robot" checked><span>${icon('Bot',18)}Robot</span></label>
   <label><input id="visitMale" type="radio" name="visitLook" value="male"><span>${icon('Mars',18)}Hombre</span></label>
   <label><input id="visitFemale" type="radio" name="visitLook" value="female"><span>${icon('Venus',18)}Mujer</span></label>
  </div>
  <div id="visitSize" hidden>
   <div><label for="visitHeight">Altura del avatar</label><output id="visitMetres" for="visitHeight"></output></div>
   <input id="visitHeight" type="range" min="140" max="215" step="1" value="175">
   <div><span>1,40 m</span><span>2,15 m</span></div>
  </div>
  <small id="visitLookHelp"></small>
 </fieldset>`
}
export function avatarEditor(dialog){
 const choices=['Robot','Male','Female'].map(name=>[name.toLowerCase(),dialog.querySelector('#visit'+name)])
 const slider=dialog.querySelector('#visitHeight'),size=dialog.querySelector('#visitSize')
 const read=()=>appearance({avatar:choices.find(([,input])=>input.checked)?.[0],height:Number(slider.value)})
 function update(){
  const metres=(Number(slider.value)/100).toLocaleString(visitLocale(),{minimumFractionDigits:2,maximumFractionDigits:2})+' m'
  size.hidden=read().avatar==='robot'
  dialog.querySelector('#visitMetres').textContent=metres
  slider.setAttribute('aria-valuetext',metres)
  dialog.querySelector('#visitLookHelp').textContent=size.hidden
   ?'El otro visitante verá un robot con tu nombre.'
   :'El otro visitante verá tu avatar con esta altura. Tu punto de vista también se ajustará.'
 }
 for(const [,input] of choices)input.onchange=update
 slider.oninput=update
 return {read,open(profile){
  for(const [key,input] of choices)input.checked=profile.avatar===key
  slider.value=String(profile.height??175)
  update()
 }}
}

function release(body,pass){
 body.removeFromParent()
 const materials=new Set()
 body.traverse(o=>{
  if(!o.isMesh)return
  o.geometry.dispose()
  for(const m of [].concat(o.material))materials.add(m)
 })
 for(const m of materials){pass?.decorated?.delete(m);m.dispose()}
}

// Only the small pavement group is queried. Paint and raised markings
// have real thickness and would otherwise cut through the visitor's boots.
function floorContact(view){
 const pavement=view.root?.getObjectByName('Pavimento')
 const ray=new Raycaster(new Vector3(),new Vector3(0,0,-1),0,.08),hits=[]
 let x=Infinity,y=Infinity,z=0
 return p=>{
  if(pavement&&Math.hypot(p.x-x,p.y-y)>.025){
   x=p.x;y=p.y
   ray.ray.origin.set(x,y,.075);hits.length=0
   ray.intersectObject(pavement,true,hits)
   z=Math.max(0,hits[0]?.point.z||0)
  }
  return z
 }
}
function shadow(){
 const g=new CircleGeometry(1,28)
 const colors=new Float32Array(g.attributes.position.count*4).fill(1)
 for(let i=7;i<colors.length;i+=4)colors[i]=0
 g.setAttribute('color',new Float32BufferAttribute(colors,4))
 const m=new MeshBasicMaterial({color:0x101920,transparent:true,opacity:.35,vertexColors:true,depthWrite:false})
 const mesh=new Mesh(g,m);mesh.visible=false
 return mesh
}

// GLBs load only when the other person actually chooses one. Keep the
// articulated robot visible during the first fetch or on a load error.
export function roomAvatar(slot,view,tell,load=()=>import('../people/person.js')){
 const root=new Group(),robot=visitorAvatar(slot,view.software)
 const floor=floorContact(view),shade=view.software?null:shadow()
 const bodies=new Map(),pending=new Set()
 let profile=appearance(),body=null,runtime,closed=false,pass
 let lastX,lastY,time=0,speed=0,turn=0
 root.name='Visitante '+slot;root.visible=false;root.add(robot.root)
 if(shade)root.add(shade)
 function select(){
  const next=bodies.get(profile.avatar)||null
  if(next!==body){
   if(body)body.visible=false
   body=next
   robot.root.visible=!body
   if(shade)shade.visible=!!body
   lastX=undefined
  }
  if(body){
   if(body.userData.person.height!==profile.height/100)runtime.setPerson(body,{height:profile.height/100})
   body.visible=true
  }
 }
 async function prepare(sex){
  pending.add(sex)
  try{
   const api=await load()
   if(closed)return
   const group=await api.createPerson({sex,height:(profile.height??175)/100,axis:'Z',unit:1,distance:0})
   if(closed){release(group,pass);return}
   runtime=api
   group.visible=false
   group.traverse(o=>{if(o.isMesh){o.castShadow=!view.software;o.receiveShadow=true}})
   bodies.set(sex,group);root.add(group)
   if(profile.avatar===sex){select();view.invalidate()}
  }catch{
   if(!closed&&profile.avatar===sex)tell('No se pudo cargar el avatar. Se mostrará el robot.')
  }finally{pending.delete(sex)}
 }
 function change(p){
  const next=appearance(p)
  if(closed||profile.avatar===next.avatar&&profile.height===next.height)return
  profile=next
  select()
  if(!body&&profile.avatar!=='robot'&&!pending.has(profile.avatar))prepare(profile.avatar)
 }
 function pose(p,dt,waveSeconds){
  const reset=!root.visible||lastX===undefined
  root.visible=true
  if(!body){robot.pose(p,dt,waveSeconds);return}
  const angle=p.yaw*Math.PI/180
  const dx=p.x-lastX,dy=p.y-lastY,d=Math.hypot(dx,dy)
  lastX=p.x;lastY=p.y
  const cfg=body.userData.person,previous=cfg.action
  // Align steps with interpolated travel rather than network update times.
  // A teleport between camera stops does not count as a stride.
  if(reset||!(dt>0)||dt>.5||d>1){
   runtime.transitionPerson?.(body,0)
   speed=time=turn=0;cfg.action='idle'
  }else{
   const blend=1-Math.exp(-dt*15)
   speed+=(Math.min(d/dt,4)-speed)*blend
   const run=speed>(cfg.action==='run'?2.08:2.55)
   const next=run?'run':speed>(previous==='idle'?.20:.09)?'walk':'idle'
   if(previous!==next){
    runtime.transitionPerson?.(body,.18)
    cfg.action=next
    if(previous==='idle')time=0
   }
   const forward=dx*Math.sin(angle)+dy*Math.cos(angle)
   const side=dx*Math.cos(angle)-dy*Math.sin(angle)
   const reverse=forward< -d*.1
   const heading=d>.0001?Math.atan2(side,Math.abs(forward))*(reverse?-1:1):0
   turn+=(heading-turn)*blend
   if(cfg.action==='idle')time+=dt
   else time+=(reverse?-1:1)*d/Math.max(.1,runtime.personSpeed(body,cfg.action))
  }
  const ground=floor(p)
  body.position.set(p.x,p.y,ground)
  // MakeHuman faces -Y in a Z-up scene, while pose yaw 0 points to +Y.
  body.rotation.z=Math.PI-angle-turn
  runtime.posePerson(body,time,waveSeconds>=0&&waveSeconds<=2.2?waveSeconds:-1,Math.min(.18,Math.max(0,dt||0)))
  for(const part of body.children)body.position.z=Math.max(body.position.z,ground-(part.geometry?.boundingBox?.min.z||0))
  if(shade){
   shade.position.set(p.x,p.y,ground+.002)
   shade.scale.set(.23*cfg.height,.185*cfg.height,1)
   shade.rotation.z=body.rotation.z
  }
 }
 function dispose(livePass){
  closed=true;pass=livePass;root.removeFromParent()
  robot.dispose(pass)
  if(shade)release(shade,pass)
  for(const group of bodies.values())release(group,pass)
  bodies.clear()
 }
 return {slot,root,pose,change,dispose,get tagZ(){return body?profile.height/100+.08+Math.min(.08,body.position.z):1.851}}
}
