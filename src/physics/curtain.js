import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Z up, metres. Each strip has its own anchored chain in the XZ plane.
// The MiR and its cartons are prescribed obstacles. No forces are sent to its drive.
const strips=9,pitch=.145,width=.140,top=2.288,bottom=.052,N=22,ds=(top-bottom)/N
export const curtainPresets={
 pvc:{stiffness:.62,elasticity:.18,damping:.55,thickness:2.5,color:'#55b3d4',opacity:.48},
 fabric:{stiffness:.14,elasticity:.32,damping:.36,thickness:1.2,color:'#de9865',opacity:.96}
}
const bounds={stiffness:[0,1],elasticity:[0,1],damping:[0,1],thickness:[.5,6],opacity:[.2,1]}

function settings(current,patch){
 if(!patch||Array.isArray(patch)||typeof patch!=='object')throw Error('Indica los parámetros de la cortina.')
 const next={...current}
 if(Object.hasOwn(patch,'material')){
  if(!['pvc','fabric'].includes(patch.material))throw Error('Elige pvc o fabric.')
  Object.assign(next,curtainPresets[patch.material])
 }
 for(const [k,v] of Object.entries(patch)){
  if(Object.hasOwn(bounds,k)){
   const [min,max]=bounds[k]
   if(!Number.isFinite(v)||v<min||v>max)throw Error(k+' debe estar entre '+min+' y '+max+'.')
  }else if(k==='enabled'){
   if(typeof v!=='boolean')throw Error('enabled requiere un valor booleano.')
  }else if(k==='color'){
   if(typeof v!=='string'||!/^#[\da-f]{6}$/i.test(v))throw Error('Usa un color #RRGGBB.')
  }else if(k!=='material')throw Error('Parámetro de cortina desconocido · '+k)
  next[k]=v
 }
 return next
}

function gantry(root){
 const batches={Postes:[],Protectores:[],Carril:[],Remaches:[]}
 function part(key,x,y,z,w,d,h){
  batches[key].push(new T.BoxGeometry(w,d,h).translate(x,y,z))
 }
 for(const sign of [-1,1]){
  const y=.696*sign
  part('Postes',0,y,1.202,.09,.078,2.38)
  part('Protectores',0,y,.034,.27,.088,.048)
  part('Protectores',0,y,.422,.096,.082,.685)
  for(let i=0;i<4;i++)part('Postes',0,y,.15+i*.16,.10,.086,.075)
  for(const s of [-1,1]){
   part('Remaches',s*.105,y,.068,.025,.025,.02)
   part('Remaches',s*.071,y,2.38,.009,.025,.025)
  }
 }
 part('Carril',0,0,2.375,.13,1.478,.15)
 part('Protectores',0,0,2.301,.084,1.31,.04)
 for(let i=0;i<strips;i++){
  const y=(i-4)*pitch
  part('Carril',0,y,top,.061,.137,.072)
  for(const s of [-1,1])part('Remaches',0,y+s*.044,top,.074,.016,.018)
 }
 const colors={Postes:0xfbb326,Protectores:0x27323b,Carril:0xb4c4cc,Remaches:0x495966}
 for(const [name,list] of Object.entries(batches)){
  const metal=name==='Carril'||name==='Remaches'
  const mat=new T.MeshStandardMaterial({name:'Portico_'+name,color:colors[name],metalness:metal?.71:.15,roughness:metal?.28:.49})
  const m=new T.Mesh(mergeGeometries(list),mat)
  m.name=name;m.userData.kind='Mesh';root.add(m)
  for(const part of list)part.dispose()
 }
}

function ribbon(parent,material,i){
 const y=(i-4)*pitch,name='Lama_0'+(i+1),indices=[],g=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array((N+1)*4*3),3).setUsage(T.DynamicDrawUsage)
 // Closed, constant topology for ray tracing and USD points.timeSamples.
 for(let row=0;row<N;row++)for(let j=0;j<4;j++){
  const a=row*4+j,b=row*4+(j+1)%4
  indices.push(a,a+4,b,b,a+4,b+4)
 }
 const k=4*N
 indices.push(0,1,2,0,2,3,k,k+2,k+1,k,k+3,k+2)
 g.setAttribute('position',pos);g.setIndex(indices)
 const existing=parent.children.find(n=>n.name===name&&n.isMesh)
 const mesh=existing||new T.Mesh(g,material)
 if(existing){existing.geometry.dispose();existing.geometry=g;existing.material=material}
 else parent.add(mesh)
 mesh.name=name;mesh.userData.kind='Mesh';mesh.userData.flexible=true
 mesh.position.set(0,y,0)
 const array=()=>new Float64Array(N+1)
 const x=array(),z=array(),ox=array(),oz=array(),vx=array(),vz=array()
 function relax(){
  for(let j=0;j<=N;j++){
   x[j]=vx[j]=vz[j]=0
   z[j]=top-j*ds
  }
 }
 function draw(thickness){
  const h=thickness*.0005
  for(let j=0;j<=N;j++){
   const a=Math.max(0,j-1),b=Math.min(N,j+1),dx=x[b]-x[a],dz=z[a]-z[b]
   const inv=h/(Math.hypot(dx,dz)||1),nx=dz*inv,nz=dx*inv
   const edge=width/2-(j===N?.003:0)
   pos.setXYZ(4*j,x[j]+nx,-edge,z[j]+nz)
   pos.setXYZ(4*j+1,x[j]+nx,edge,z[j]+nz)
   pos.setXYZ(4*j+2,x[j]-nx,edge,z[j]-nz)
   pos.setXYZ(4*j+3,x[j]-nx,-edge,z[j]-nz)
  }
  pos.needsUpdate=true
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
 }
 relax()
 return {mesh,y,x,z,ox,oz,vx,vz,draw,relax,active:false,touch:false}
}

// Project onto the exterior of the two-tier vehicle silhouette. A small skin
// keeps the straight triangles between particles clear of the cargo corners.
function collide(s,bot,loaded,pad){
 const {x,z}=s,deck=bot.z+.363+pad,roof=bot.z+.944+pad
 const body=.45+pad,load=.323+pad
 let touching=false
 for(let j=2;j<=N;j++){
  const dx=x[j]-bot.x,ax=Math.abs(dx)
  if(ax>=body||z[j]>=(loaded?roof:deck))continue
  const sign=dx>=0?1:-1
  if(loaded&&ax<load){
   if(roof-z[j]<load-ax)z[j]=roof
   else if(z[j]>=deck)x[j]=bot.x+sign*load
   else if(Math.hypot(load-ax,deck-z[j])<body-ax){
    x[j]=bot.x+sign*load;z[j]=deck
   }else x[j]=bot.x+sign*body
  }else if(z[j]<deck){
   if(body-ax<deck-z[j])x[j]=bot.x+sign*body
   else z[j]=deck
  }else continue
  touching=true
 }
 return touching
}

function solve(s,bot,h,params){
 const {x,z,ox,oz,vx,vz}=s
 const dy=Math.abs(s.y-bot.y),loaded=dy<.216+width*.5
 const near=dy<.303+width*.5&&Math.abs(bot.x)<2.78
 if(!s.active&&(!near||Math.abs(bot.x)>.50))return
 // Edge strips see slightly more air drag than the sheltered centre.
 const air=Math.exp(-(0.22+params.damping*(2.85+Math.abs(s.y)*1.3))*h)
 // Higher gauge resists bending. Elasticity controls compliance of the
 // segment constraints separately from the angular bending force.
 const bend=Math.min(.32,.008+params.stiffness*(params.thickness/3)**2*.30)
 const tight=1-.49*params.elasticity
 const pad=.033+params.thickness*.0005
 ox.set(x);oz.set(z)
 for(let j=2;j<=N;j++){
  x[j]+=h*vx[j]*air
  z[j]+=h*(vz[j]*air-9.81*h)
 }
 s.touch=false
 for(let pass=0;pass<12;pass++){
  if((pass&3)===0){
   // Resist sharp kinks using a discrete curvature constraint.
   for(let j=1;j<N;j++){
    const a=j-1,b=j+1,dx=(x[a]+x[b]-2*x[j])*bend/6,dz=(z[a]+z[b]-2*z[j])*bend/6
    if(a>1){x[a]-=dx;z[a]-=dz}
    if(j>1){x[j]+=2*dx;z[j]+=2*dz}
    x[b]-=dx;z[b]-=dz
   }
  }
  for(let i=2;i<=N;i++){
   const b=pass%2?N+2-i:i,a=b-1,dx=x[b]-x[a],dz=z[b]-z[a]
   const d=Math.sqrt(dx*dx+dz*dz)
   if(d<1e-10)continue
   const w=(d-ds)/d*tight*(a===1?1:.5)
   if(a>1){x[a]+=w*dx;z[a]+=w*dz}
   x[b]-=w*dx;z[b]-=w*dz
  }
  if(near&&collide(s,bot,loaded,pad))s.touch=true
  // The yellow floor marking is 16 mm above the nominal plane.
  z[N]=Math.max(.024,z[N])
 }
 let motion=0
 for(let j=2;j<=N;j++){
  vx[j]=T.MathUtils.clamp((x[j]-ox[j])/h,-5,5)
  vz[j]=T.MathUtils.clamp((z[j]-oz[j])/h,-5,5)
  motion=Math.max(motion,Math.abs(x[j]),Math.abs(vx[j])*.4)
 }
 s.active=s.touch||motion>.001
 if(!s.active)s.relax()
}

export function installCurtain(scene){
 const parent=scene.getObjectByName('02_Logistica')||scene.getObjectByName('_02_Logistica')||scene
 const vehicle=parent.getObjectByName('MiR_100_01')
 const gate=parent.getObjectByName('Cortina_flexible')||new T.Group()
 if(!gate.parent){
  gate.name='Cortina_flexible';gate.position.set(-8.55,-6.832,0)
  gate.userData.part=true;parent.add(gate);gantry(gate)
 }
 let params={material:'pvc',enabled:true,...curtainPresets.pvc}
 const surface=new T.MeshStandardMaterial({side:T.FrontSide})
 const ribbons=Array.from({length:strips},(_,i)=>ribbon(gate,surface,i))
 const meshes=ribbons.map(s=>s.mesh)
 const last=new T.Vector3(),end=last.clone(),intermediate=last.clone()
 let deflection=0,contacts=0,direction=1,rest=0
 function read(){
  return {...gate.userData.curtain,strips,deflection,contacts}
 }
 function paint(){
  params=gate.userData.curtain
  const fabric=params.material==='fabric'
  surface.name=fabric?'Tela_flexible':'PVC_flexible'
  surface.color.set(params.color)
  surface.roughness=fabric?.84:.19
  surface.opacity=params.opacity
  surface.transparent=surface.opacity<1
  surface.depthWrite=!surface.transparent
  surface.needsUpdate=true
  for(const mesh of meshes){
   mesh.visible=params.enabled
   if(mesh.userData.orig){
    mesh.userData.visEdit=true
    mesh.userData.painted=true
   }
  }
 }
 function step(dt=0,reset=false,time){
  if(!gate.parent)return false
  if(params!==gate.userData.curtain){paint();reset=true}
  if(vehicle?.parent&&vehicle.visible)gate.worldToLocal(vehicle.getWorldPosition(end))
  else end.set(10,0,0)
  const dx=end.x-last.x
  const stationary=last.distanceToSquared(end)<1e-14
  if(Math.abs(dx)>.00001)direction=Math.sign(dx)
  if(reset&&Number.isFinite(time)){
   const keys=vehicle?.userData.keys||[]
   const i=keys.findIndex(k=>k.frame>=time)
   if(i>0)direction=Math.sign(keys[i].p[0]-keys[i-1].p[0])||direction
  }
  if(!Number.isFinite(dt)||dt<0)dt=0
  reset=reset||Math.abs(dx)>1.25||dt>.75
  if(reset||!stationary)rest=0
  if(reset){
   for(const s of ribbons){s.relax();s.active=s.touch=false}
   last.copy(end)
   // Scrubbing into contact: replay just the approach from the known side.
   if(end.x*direction>-.54&&end.x*direction<1.50&&params.enabled){
    last.x=-direction*.54
    dt=Math.abs(end.x-last.x)/.95
   }else dt=0
  }
  if(!params.enabled){contacts=deflection=0;last.copy(end);return reset}
  if(rest>.18)return false
  if(!reset&&!ribbons.some(s=>s.active)&&((last.x<-.51&&end.x<-.51)||(last.x>.51&&end.x>.51))){
   last.copy(end);return false
  }
  const count=Math.max(1,Math.ceil(dt*120-1e-8),Math.ceil(Math.abs(end.x-last.x)/.012))
  const h=dt>0?dt/count:1/120
  for(let i=1;i<=count;i++){
   intermediate.lerpVectors(last,end,i/count)
   for(const s of ribbons)solve(s,intermediate,h,params)
  }
  contacts=deflection=0
  let speed=0
  for(const s of ribbons){
   if(s.touch)contacts++
   for(let j=2;j<=N;j++){
    deflection=Math.max(deflection,Math.abs(s.x[j]))
    speed=Math.max(speed,Math.abs(s.vx[j]),Math.abs(s.vz[j]))
   }
   s.draw(params.thickness)
  }
  rest=stationary&&speed<.001?rest+dt:0
  last.copy(end)
  return true
 }
 function reset(time){return step(0,true,time)}
 function configure(patch){
  gate.userData.curtain=settings(gate.userData.curtain,patch)
  paint();reset()
  return read()
 }
 gate.userData.curtain=params
 paint();reset()
 return {root:gate,meshes,step,reset,read,configure}
}
