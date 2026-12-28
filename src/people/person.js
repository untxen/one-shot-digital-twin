import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'

// Keep bones and GPU resources outside the structured-cloneable undo metadata.
const files={male:'operario.glb',female:'operaria.glb'}
const actions=['idle','walk','wave','inspect','lift','run']
const templates=new Map(),loading=new Map(),instances=new WeakMap()
const zUp=new T.Matrix4().makeRotationX(Math.PI/2)

async function load(sex){
 if(templates.has(sex))return templates.get(sex)
 if(loading.has(sex))return loading.get(sex)
 const pending=(async()=>{
  const url=new URL(files[sex],import.meta.url)
  const bytes=url.protocol==='file:'&&typeof window==='undefined'?
   (await import('node:fs/promises')).readFile(new URL('../../assets/people/'+files[sex],import.meta.url)).then(b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)):
   fetch(url).then(r=>{if(!r.ok)throw Error('No se pudo cargar '+files[sex]+'.');return r.arrayBuffer()})
  const [data,{GLTFLoader},{makeMotion}]=await Promise.all([bytes,import('three/addons/loaders/GLTFLoader.js'),import('./person-motion.js')])
  const {scene}=await new GLTFLoader().parseAsync(data,'')
  const parts=[]
  scene.updateMatrixWorld(true)
  let slot=0
  scene.traverse(m=>{if(m.isSkinnedMesh)parts.push(...splitColors(m,slot++))})
  if(!parts.length)throw Error('El modelo no tiene esqueleto.')
  const template={scene,parts,makeMotion}
  templates.set(sex,template)
  return template
 })()
 loading.set(sex,pending)
 try{return await pending}finally{loading.delete(sex)}
}

// The CPU renderer and USD preview consume one material per mesh. Cluster
// face colours once, retaining the exact per-vertex modulation in WebGL.
function palette(g,c,material){
 const histogram=new Map(),faces=[]
 const size=g.index?.count||g.attributes.position.count
 const rgb=new T.Color(),tmp=new T.Color()
 const vertex=i=>g.index?g.index.getX(i):i
 const distance=(a,b)=>{
  const r=a.r-b.r,g=a.g-b.g,k=a.b-b.b
  return r*r+g*g+k*k-.19*(r+g+k)**2
 }
 for(let i=0;i<size;i+=3){
  rgb.setRGB(0,0,0)
  if(c){
   for(let j=0;j<3;j++)rgb.add(tmp.fromBufferAttribute(c,vertex(i+j)))
   rgb.multiplyScalar(1/3)
  }else rgb.setRGB(1,1,1)
  rgb.multiply(material.color).convertLinearToSRGB()
  const k=(Math.round(rgb.r*63)<<12)+(Math.round(rgb.g*63)<<6)+Math.round(rgb.b*63)
  let bin=histogram.get(k)
  if(!bin){bin={mean:new T.Color(0,0,0),count:0,distance:Infinity};histogram.set(k,bin)}
  bin.mean.add(rgb);bin.count++;faces.push(bin)
 }
 const bins=[...histogram.values()]
 for(const b of bins)b.mean.multiplyScalar(1/b.count)
 const buckets=[]
 if(!bins.length)return buckets
 let best=bins.reduce((a,b)=>a.count>b.count?a:b)
 // Farthest-first seeding keeps small accents (eyes, strips) visible.
 while(best&&buckets.length<22){
  const center=best.mean,bucket={color:new T.Color(0,0,0),count:0,map:new Map(),indices:[]}
  buckets.push(bucket)
  best=null
  for(const b of bins){
   const d=distance(b.mean,center)
   if(d<b.distance){b.distance=d;b.bucket=bucket}
   if(b.distance>.002&&(!best||b.distance>best.distance))best=b
  }
 }
 // Refine the seeds in perceived colour space. Otherwise a shadow on the
 // cheek may share the same bucket as an off-white reflective stripe.
 for(let pass=0;pass<6;pass++){
  for(const b of buckets){b.color.setRGB(0,0,0);b.count=0}
  for(const b of bins){
   b.bucket.color.add(tmp.copy(b.mean).multiplyScalar(b.count))
   b.bucket.count+=b.count
  }
  for(const b of buckets)if(b.count)b.color.multiplyScalar(1/b.count)
  if(pass===5)break
  let changed=false
  for(const b of bins){
   const c=b.mean,prev=b.bucket
   b.distance=Infinity
   for(const bucket of buckets){
    if(!bucket.count)continue
    const d=distance(c,bucket.color)
    if(d<b.distance){b.distance=d;b.bucket=bucket}
   }
   if(b.bucket!==prev)changed=true
  }
  if(!changed)break
 }
 for(const b of buckets)b.color.convertSRGBToLinear()
 for(let i=0;i<faces.length;i++){
  const b=faces[i].bucket
  for(let j=0;j<3;j++){
   const v=vertex(3*i+j)
   if(!b.map.has(v))b.map.set(v,b.map.size)
   b.indices.push(b.map.get(v))
  }
 }
 return buckets.filter(b=>b.count)
}

function splitColors(mesh,slot){
 const g=mesh.geometry,mat=mesh.material
 if(!g.attributes.normal)g.computeVertexNormals()
 const {position,normal,color,skinWeight,skinIndex}=g.attributes
 const v=new T.Vector3(),w=new T.Vector4(),idx=new T.Vector4()
 const nm=new T.Matrix3().getNormalMatrix(mesh.bindMatrix)
 const c=new T.Color()
 return palette(g,color,mat).map(({color:tint,map,indices})=>{
  const n=map.size,source=new Float32Array(6*n),joints=new Uint16Array(4*n),weights=new Float32Array(4*n)
  const colors=color?new Float32Array(3*n):null
  tint.r=Math.max(.0001,tint.r);tint.g=Math.max(.0001,tint.g);tint.b=Math.max(.0001,tint.b)
  for(const [a,i] of map){
   v.fromBufferAttribute(position,a).applyMatrix4(mesh.bindMatrix).toArray(source,i*6)
   v.fromBufferAttribute(normal,a).applyNormalMatrix(nm).toArray(source,i*6+3)
   w.fromBufferAttribute(skinWeight,a)
   idx.fromBufferAttribute(skinIndex,a)
   const total=w.x+w.y+w.z+w.w
   if(!(total>0))throw Error('Hay vértices sin pesos en el personaje.')
   for(let j=0;j<4;j++){
    weights[4*i+j]=w.getComponent(j)/total
    joints[4*i+j]=idx.getComponent(j)*16
   }
   if(color){
    c.fromBufferAttribute(color,a).multiply(mat.color)
    colors[3*i]=c.r/tint.r;colors[3*i+1]=c.g/tint.g;colors[3*i+2]=c.b/tint.b
   }
  }
  return {slot,n,source,joints,weights,colors,indices,tint,roughness:mat.roughness,metalness:mat.metalness}
 })
}

function makePart(p,i){
 const geometry=new T.BufferGeometry()
 for(const key of ['position','normal'])geometry.setAttribute(key,new T.BufferAttribute(new Float32Array(3*p.n),3).setUsage(T.DynamicDrawUsage))
 if(p.colors)geometry.setAttribute('color',new T.BufferAttribute(p.colors.slice(),3))
 geometry.setIndex(p.indices)
 geometry.boundingBox=new T.Box3()
 geometry.boundingSphere=new T.Sphere()
 const material=new T.MeshStandardMaterial({color:p.tint,roughness:p.roughness,metalness:p.metalness,vertexColors:!!p.colors,side:T.DoubleSide})
 material.name='Uniforme_'+(i+1)
 const mesh=new T.Mesh(geometry,material)
 mesh.castShadow=mesh.receiveShadow=true
 mesh.name='Malla_'+(i+1)
 mesh.userData={kind:'Mesh',personPart:i}
 return mesh
}

function state(group){
 const cached=instances.get(group)
 if(cached)return cached
 const template=templates.get(group.userData.person?.sex)
 if(!template)throw Error('El personaje no está cargado.')
 return init(group,template,true)
}

function init(group,template,copy=false){
 const rig=clone(template.scene),pose=template.makeMotion(rig)
 const skins=[],bindings=[]
 rig.traverse(m=>{if(m.isSkinnedMesh)skins.push(m.skeleton)})
 for(let i=0;i<template.parts.length;i++){
  const part=template.parts[i]
  let mesh
  if(copy){
   mesh=group.children.find(m=>m.userData.personPart===i)
   if(!mesh)continue
   // Object3D.clone() shares geometry. Never let a duplicate deform its source.
   mesh.geometry=mesh.geometry.clone()
  }else{
   mesh=makePart(part,i)
   group.add(mesh)
  }
  bindings.push({part,mesh,geometry:mesh.geometry})
 }
 const s={rig,pose,bindings,skins,...group.userData.personBasis,time:0,height:template.height||1,floor:template.floor||0,
  world:new T.Matrix4(),bone:new T.Matrix4(),scale:new T.Vector3(),matrices:skins.map(s=>new Float32Array(s.bones.length*16))}
 instances.set(group,s)
 if(!template.height){
  pose(0,'idle');rig.updateMatrixWorld(true)
  matrices(s)
  const bounds=new T.Box3()
  for(const b of bindings){
   skin(b,s.matrices[b.part.slot])
   bounds.union(b.geometry.boundingBox)
  }
  s.height=template.height=bounds.max.y-bounds.min.y
  s.floor=template.floor=bounds.min.y
  if(!(s.height>0))throw Error('La altura del personaje no es válida.')
 }
 return s
}

// Skin directly into regular BufferGeometry attributes. A single posed copy
// serves interactive rendering, picking, software, ray tracing and USD export.
function matrices(s){
 for(let k=0;k<s.skins.length;k++){
  const skeleton=s.skins[k],target=s.matrices[k]
  for(let i=0;i<skeleton.bones.length;i++){
   s.bone.multiplyMatrices(skeleton.bones[i].matrixWorld,skeleton.boneInverses[i])
    .premultiply(s.world).toArray(target,i*16)
  }
 }
}

function skin({geometry,part},m,source=part.source){
 const {joints,weights,n}=part
 const {position,normal}=geometry.attributes,p=position.array,r=normal.array
 let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
 for(let i=0;i<n;i++){
  const j=i*6,x=source[j],y=source[j+1],z=source[j+2],a=source[j+3],b=source[j+4],c=source[j+5]
  let X=0,Y=0,Z=0,A=0,B=0,C=0
  for(let k=i*4;k<i*4+4;k++){
   const w=weights[k]
   if(!w)continue
   const h=joints[k]
   X+=w*(x*m[h]+y*m[h+4]+z*m[h+8]+m[h+12])
   Y+=w*(x*m[h+1]+y*m[h+5]+z*m[h+9]+m[h+13])
   Z+=w*(x*m[h+2]+y*m[h+6]+z*m[h+10]+m[h+14])
   A+=w*(a*m[h]+b*m[h+4]+c*m[h+8])
   B+=w*(a*m[h+1]+b*m[h+5]+c*m[h+9])
   C+=w*(a*m[h+2]+b*m[h+6]+c*m[h+10])
  }
  const u=i*3,q=1/(Math.sqrt(A*A+B*B+C*C)||1)
  p[u]=X;p[u+1]=Y;p[u+2]=Z
  r[u]=q*A;r[u+1]=q*B;r[u+2]=q*C
  x0=Math.min(x0,X);y0=Math.min(y0,Y);z0=Math.min(z0,Z)
  x1=Math.max(x1,X);y1=Math.max(y1,Y);z1=Math.max(z1,Z)
 }
 position.needsUpdate=normal.needsUpdate=true
 const bounds=geometry.boundingBox
 bounds.min.set(x0,y0,z0);bounds.max.set(x1,y1,z1)
 bounds.getBoundingSphere(geometry.boundingSphere)
}

function deform(s,config,t,group,targets){
 const factor=config.height/s.height,scale=factor/s.unit
 const {action,distance}=config
 let progress=0,yaw=0
 if(distance>0&&(action==='walk'||action==='run')){
  // Reach each endpoint at zero speed, pivot, then walk the same path back.
  // Use motion speed in model metres, independent of document units.
  const velocity=s.pose.speed(action)*factor
  const duration=distance/velocity,brake=Math.min(duration,.25)
  const travel=duration+brake,turn=.6*s.pose.period(action)
  const leg=travel+turn,half=Math.floor(t/leg),u=t-half*leg
  const reverse=!!(half%2)
  const h=T.MathUtils.clamp((u-travel)/turn,0,1)
  yaw=Math.PI*((reverse?1:0)+h*h*(3-2*h))
  const arc=u<brake?u*u/(2*brake):u<duration?u-brake/2:duration-Math.max(0,travel-u)**2/(2*brake)
  progress=reverse?distance-arc*velocity:arc*velocity
 }
 // During a cross-fade the interpolated knees need not satisfy the endpoint
 // foot constraints exactly. Keep the low heel/toe on or above the floor.
 let floor=s.floor
 if(s.transition)for(const foot of s.transition.contacts)floor=Math.min(floor,foot.matrixWorld.elements[13])
 s.world.makeRotationY(yaw).scale(s.scale.setScalar(scale)).setPosition(0,-floor*scale,progress/s.unit)
 if(s.axis==='Z')s.world.premultiply(zUp)
 if(targets)applyTargets(group,s,targets)
 else s.reached=false
 drawSkin(s)
}

function drawSkin(s){
 matrices(s)
 for(const b of s.bindings){
  if(b.mesh.geometry!==b.geometry)continue
  const materialPose=s.reached&&s.mode==='grip'&&s.gripWeight>0?gripSource(s,b):b.part.source
  skin(b,s.matrices[b.part.slot],materialPose)
 }
}

// Cache the two grip keys once per fitted template. The weighted result is
// per instance, so manipulating a second copy cannot open the first hand.
function gripSource(s,b){
 const part=b.part
 let source=part.source
 for(const side of ['left','right']){
  if(!s[side])continue
  if(part.grip?.clearance!==s.clearance||part.grip.palmClearance!==s.palmClearance||part.grip.baseClearance!==s.baseClearance)
   part.grip={clearance:s.clearance,palmClearance:s.palmClearance,baseClearance:s.baseClearance}
  if(!(side in part.grip)){
   const name=side==='left'?'LeftHand':'RightHand'
   const index=s.skins[part.slot].bones.findIndex(bone=>bone.name===name)
   part.grip[side]=s.pose.gripShape(side,index,part,s)
  }
  const shape=part.grip[side]
  if(!shape)continue
  if(source===part.source){
   if(!b.grasp)b.grasp=new Float32Array(source.length)
   b.grasp.set(source);source=b.grasp
  }
  for(let i=0;i<shape.length;i+=7){
   const start=shape[i]
   for(let j=0;j<6;j++)source[start+j]+=(shape[i+1+j]-source[start+j])*s.gripWeight
  }
 }
 return source
}

function poseSpace(group,s){
 group.updateWorldMatrix(true,false)
 return new T.Matrix4().multiplyMatrices(group.matrixWorld,s.world)
}

function validateTargets(targets){
 if(targets.mode!==undefined&&!['touch','carry','grip'].includes(targets.mode))throw Error('Modo de mano desconocido.')
 for(const p of [targets.left,targets.right,targets.look]){
  if(p!=null&&![p.x,p.y,p.z].every(Number.isFinite))throw Error('El punto de trabajo no es válido.')
 }
 for(const key of ['weight','lookWeight','lean','gait','sidestep','clearance','palmClearance','baseClearance']){
  if(targets[key]!==undefined&&!Number.isFinite(targets[key]))throw Error('Parámetro de postura no válido.')
 }
}

function applyTargets(group,s,targets){
 const {mode='grip',left,right,look,weight,lookWeight,lean}=targets
 const inverse=poseSpace(group,s).invert()
 const local=v=>v?new T.Vector3().copy(v).applyMatrix4(inverse):null
 s.pose.reach({mode,left:local(left),right:local(right),look:local(look),weight,lookWeight,lean})
 s.left=!!left;s.right=!!right
 s.clearance=T.MathUtils.clamp(targets.clearance??0,0,.015)
 s.baseClearance=T.MathUtils.clamp(targets.baseClearance??0,0,.015)
 s.palmClearance=T.MathUtils.clamp(targets.palmClearance??0,0,.015)
 s.gripWeight=T.MathUtils.clamp(weight??1,0,1)
 s.reached=true;s.mode=mode
}

// World-space landmarks refer to the invisible skeleton that also drives
// the CPU geometry. This includes scene units, walking offsets and parents.
function landmarkState(group,side){
 if(side!=='left'&&side!=='right')throw Error('Elige la mano izquierda o derecha.')
 const s=state(group)
 if(s.action===undefined)posePerson(group,0)
 return s
}
export function handPoint(group,side='right',mode){
 const s=landmarkState(group,side)
 return s.pose.hand(side,mode??(s.reached?s.mode:'grip')).applyMatrix4(poseSpace(group,s))
}
export function handPose(group,side='right'){
 const position=handPoint(group,side)
 const s=state(group),orientation=new T.Matrix4().extractRotation(s.world)
 const quaternion=new T.Quaternion().setFromRotationMatrix(orientation).multiply(s.pose.handOrientation(side))
 for(let o=group;o;o=o.parent)quaternion.premultiply(o.quaternion)
 quaternion.normalize()
 return {position,quaternion}
}
export function shoulderPoint(group,side='right'){
 const s=landmarkState(group,side)
 return s.pose.shoulder(side).applyMatrix4(poseSpace(group,s))
}
export function reachPerson(group,targets={}){
 const s=state(group)
 if(s.action===undefined||s.reached||targets.gait!==undefined||targets.sidestep!==undefined){
  return posePerson(group,s.time,s.wave/24,0,targets)
 }
 validateTargets(targets)
 applyTargets(group,s,targets)
 drawSkin(s)
 return true
}

function check(c){
 if(!Object.hasOwn(files,c.sex))throw Error('Elige hombre o mujer.')
 if(!actions.includes(c.action))throw Error('Animación de persona desconocida.')
 for(const [name,value,min,max] of [['Altura',c.height,.9,2.3],['Velocidad',c.speed,.25,2],['Recorrido',c.distance,0,20]]){
  if(!Number.isFinite(value)||value<min||value>max)throw Error(name+' fuera del intervalo '+min+' a '+max+'.')
 }
 return c
}

export async function createPerson({sex='male',height=1.75,action='idle',speed=1,distance=0,axis='Z',unit=1}={}){
 const settings=check({sex,height,action,speed,distance})
 if(!['Y','Z'].includes(axis)||!Number.isFinite(unit)||unit<=0)throw Error('Eje o unidad de escena inválidos.')
 const template=await load(sex)
 const group=new T.Group()
 group.name=sex==='female'?'Operaria':'Operario'
 group.userData={kind:'Xform',part:true,person:settings,personBasis:{axis,unit},
  provenance:{author:'MakeHuman Community',license:'CC0-1.0',
   url:'https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data'}}
 init(group,template)
 posePerson(group,0)
 return group
}

export function setPerson(group,patch){
 const old=group.userData.person
 if(!old)throw Error('Selecciona una persona.')
 if(patch.sex!==undefined&&patch.sex!==old.sex)throw Error('Para cambiar de cuerpo hay que cargar el otro esqueleto.')
 const config={...old}
 for(const key of ['height','action','speed','distance'])if(patch[key]!==undefined)config[key]=patch[key]
 group.userData.person=check(config)
 posePerson(group,instances.get(group)?.time||0)
 return group
}

export function personSpeed(group,action=group.userData.person.action){
 const s=state(group),config=group.userData.person
 return s.pose.speed(action)*config.height/s.height*config.speed
}

// Visitors may abruptly stop, resume or start running. Blend the current
// skeleton, not its vertices, so limb lengths survive these transitions.
// The timeline never calls this and remains exactly seekable.
export function transitionPerson(group,duration=.18){
 const s=state(group)
 if(!(Number.isFinite(duration)&&duration>0)){s.transition=null;s.tick=undefined;return}
 const bones=[],contacts=[]
 s.rig.traverse(o=>{
  if(!o.isBone)return
  bones.push({bone:o,p:o.position.clone(),q:o.quaternion.clone()})
  if(/(Heel|ToeTip)$/.test(o.name))contacts.push(o)
 })
 s.transition={duration,elapsed:0,bones,contacts}
}

export function posePerson(group,tSeconds,waveSeconds=-1,dt=1/24,targets){
 const s=state(group),config=group.userData.person
 if(!Number.isFinite(tSeconds))throw Error('Tiempo de animación inválido.')
 s.time=tSeconds
 const tick=Math.round(tSeconds*24),wave=waveSeconds>=0&&waveSeconds<=2.2?Math.round(waveSeconds*24):-1
 if(!s.transition&&!targets&&!s.reached&&s.tick===tick&&s.wave===wave&&s.action===config.action&&s.speed===config.speed&&s.distance===config.distance&&s.size===config.height)return false
 check(config)
 if(targets)validateTargets(targets)
 const t=tick*config.speed/24
 s.pose(t,config.action,wave>=0?wave/24:-1,targets?.gait,targets?.sidestep)
 const mix=s.transition
 if(mix){
  mix.elapsed+=Number.isFinite(dt)?Math.max(0,dt):1/24
  if(mix.elapsed>=mix.duration)s.transition=null
  else{
   const k=1-T.MathUtils.smoothstep(mix.elapsed,0,mix.duration)
   for(const {bone,p,q} of mix.bones){
    bone.position.lerp(p,k)
    bone.quaternion.slerp(q,k)
   }
  }
 }
 s.rig.updateMatrixWorld(true)
 deform(s,config,t,group,targets)
 s.tick=tick;s.wave=wave;s.action=config.action;s.speed=config.speed;s.distance=config.distance;s.size=config.height
 return true
}
