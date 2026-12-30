import * as T from 'three'
import {clerestory} from '../rendering/daylight.js'
import {extendWarehouse} from './logistics/warehouse-zone.js'
import {palletPlacement} from './logistics/pallet-placement.js'
import {initialPlantLight} from '../visits/walk-lights.js'
import {loadSurfaces,mapFactory} from '../rendering/surfaces.js'
import {shippingLabel} from './logistics/shipping.js'
import {cartonMatrix} from './logistics/carton-placement.js'
import {operatorPanel,instruments} from './instruments.js'
import {fitStructure,fitRacks} from './hall-details.js'
import {installHallFittings,installSamplingTable,inspectionBench} from './realism.js'
import {bottleKit} from './bottling/bottle-finish.js'
import {detailVessels} from './bottling/process-vessels.js'
import {detailMachineRoofs} from './bottling/machine-roofs.js'
import {unzlibSync,strFromU8} from 'fflate'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group} from '../robots/robot.js'
import {makeRobot} from '../robots/kinematics.js'
import {buildCNC,drawBillet,cncView,cncDetail} from './cnc/cnc.js'
import {buildPackaging,feedStart} from './bottling/packaging.js'
import {conveyor,caseSpeed,registerTransfer,rollerDrive} from './logistics/rollers.js'
import {palletDetails} from './logistics/pallet-details.js'
import {g2Camera,buildPallets,stations,ramp,gateOpen,truckRoute,palletStatus,restartPick} from './logistics/pallets.js'
import {strapView} from './bottling/strapping.js'
import {buildBottling,fillView,fillDetail,supplyView,packView} from './bottling/bottling.js'
import {feeders,feedStock,supplyPose} from './bottling/supply.js'
import {installCurtain} from '../physics/curtain.js'
import {installPouring} from '../physics/fluids/pouring.js'
import {tankSurface} from '../physics/fluids/tank-surface.js'
import {waterTank} from '../physics/fluids/water.js'
import {tankRoute} from '../physics/experiments.js'
import {installCables} from '../robots/cables.js'
import {drawVacuum,vacuumReach} from '../physical/vacuum-head.js'
import {cncArm} from './cnc/cnc-arm.js'
import {lamp,studio} from '../rendering/lighting.js'
const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4,pi=Math.PI,zup=new V(0,0,1)
const frames=1200

const mats={
 brushed:['#a4b2be',.87,.275],lacquer:['#244374',.48,.315],
 concrete:['#9ca8af',.09,.55],joint:['#626e75',.2,.7],wall:['#d4d7d2',.08,.72],panel:['#526877',.38,.42],
 floor:['#4b696d',.18,.54],lane:['#3d4c56',.12,.62],walk:['#367f79',.08,.5],wood:['#bb8556',.06,.75],
 steel:['#a6b5c3',.78,.31],polish:['#d4e0ea',.83,.21],zinc:['#687c89',.66,.35],dark:['#293846',.51,.35],tire:['#151c25',.04,.7],
 white:['#edf0e9',.23,.29],red:['#d3202e',.3,.28],wine:['#8e1423',.29,.35],orange:['#f68717',.25,.33],yellow:['#ffbd12',.22,.33],
 blue:['#1666ab',.26,.32],teal:['#038c99',.24,.31],glass:['#244552',.36,.1],paper:['#bc874f',.02,.84],tape:['#dca95e',.02,.34],
 kraft:['#a57040',.01,.91],flute:['#634529',.04,.83],label:['#e9e6d9',.01,.66],ink:['#282422',.03,.8],scarlet:['#c72029',.03,.74],
 soda:['#351919',.15,.12],clear:['#6dabb6',.31,.12],window:['#b5daf2',.12,.2,.43],lamp:['#fff5dc',.2,.24,2.4],
 mint:['#25ff9d',.04,.24,1.3],cyan:['#42e4ff',.1,.22,1.2],stop:['#ff3339',.12,.35,.85],led:['#ffc051',.1,.25,.85],
 grate:['#2a3841',.39,.7],charcoal:['#3b454d',.08,.67],stripe:['#ecddab',0,.55],rubber:['#1b2431',.12,.64]
}
export const views=[
 ['Vista general',[19,-35,23],[2,.1,1.7],40],
 fillView,
 ['Embalaje',[6,-5.7,3.2],[1.45,.25,1.4],47],
 ['Robots',[6.47,-.91,3.08],[8.99,1.09,1.14],48],
 cncView,
 ['Depósitos',[-6.3,-4.8,5.3],[-11.3,3.3,2.5],47],
 ['Logística',[1.9,-9.6,2.4],[-3.3,-5.7,.85],54],
 ['Almacén',[12,-3,4.2],[13.2,7.5,2],58],
 ['Impacto · MiR 100',[-.91,-10.07,1.75],[.98,-6.83,.49],47],
 ['Cambio de palés',[14.79,-9.6,7.6],[9.88,-3.95,.60],52],
 cncDetail,
 ['Cambio de pieza',[-4.78,2.41,2.54],[-6.5,4.76,1.20],49],
 ['Cableado · FANUC',[6.85,-.97,3.17],[8.83,1.03,1.78],39],
 ['Agua · MiR 100',[-4.67,-7.26,1.32],[-5.41,-5.83,.58],40],
 ['Cortina flexible',[-6.15,-9.62,1.66],[-8.55,-6.832,1.08],45],
 fillDetail,
 supplyView,
 ['Carga de preformas',[-13.53,-5.12,3.11],[-11.47,-2.14,1.20],46],
 ['Cartón · Formadora',[.72,5.92,3.64],[2.98,2.06,1.43],47],
 packView,strapView,['Cierre de solapas',[4.12,-.59,2.82],[4.35,0,1.325],39],
 ['Rodillos A05 · Paletizado',[11.82,1.31,1.97],[10.61,0,1.086],44],
 ['G2 OmniPicker · AP03',...g2Camera(534),38],
 ['HMI · Dosificación',[-2.585,-1.563,1.541],[-2.732,-.79,1.391],34],
 ['Pupitre · CNC',[-4.925,3.985,1.945],[-5.136,5.011,1.665],44],
 ['Muestreo QA',[-4.18,-4.29,1.74],[-4.82,-2.36,1.137],38],
 ['Trazabilidad · L07',[10.115,-.853,1.336],[9.958,-.173,1.2],31],
 ['Acero e inspección',[-.7,-3.96,1.84],[-3.444,0,1.31],59],
 ['Madera · Reserva R03',[8.27,-6.49,1.34],[7.024,-5.015,.39],39],
 ['Apilador A01',[12.7,-7.84,1.78],[9.924,-6.04,.845],53],
 ['Acceso de seguridad A01',[6.03,-3.45,1.25],[7.244,-2.95,.953],58],
 ['Entrada PET · A05',[-11.46,-2.655,1.67],[-11.207,-1.23,1.11],43]
]
// Appended after the operator views so saved camera indices keep working.
export const detailViews=[
 ['T01–T04 · Depósitos de proceso',[-4.4,1.05,9.12],[-10.6,4.35,3.54],43,'tanks'],
 ['BLOW · Soplado PET',[-10.9,-3.45,4.76],[-12.28,0,2.38],42,'blow'],
 ['RINSE · Enjuague',[-6.3,-2.95,4.63],[-7.38,0,2.41],41,'rinse'],
 ['FILL · Llenado',[-2.2,-2.87,4.56],[-3.444,0,2.36],42,'fill'],
 ['CAP · Taponado',[-.56,-2.6,4.4],[-1.476,0,2.28],42,'cap'],
 ['LABEL · Etiquetado',[1.58,-2.65,4.23],[.492,0,2.22],42,'label'],
 ['Palés y cajas · Expedición',[7.24,3.32,3.73],[5.32,5.82,.77],46,'loads'],
 ['Botellas · Salida de línea',[2.89,-1.07,1.88],[2.43,0,1.17],37,'bottles']
]
// Follow a single case through both machines, then return to the inlet.
// Interpolate the target and the camera direction separately so the lens
// does not pass through the tooling as it changes elevation.
export function followCase(view,frame){
 const f=frame%300
 const [from,to,t]=f<138?[19,21,ramp(f,99,120)]:f<211?[21,20,ramp(f,138,164)]:[20,19,ramp(f,221,254)]
 const a=views[from],b=views[to],c=view.camera
 if(!c.isPerspectiveCamera)return
 const dir=shot=>new V(...shot[1]).sub(new V(...shot[2]))
 const start=dir(a),finish=dir(b),distance=T.MathUtils.lerp(start.length(),finish.length(),t)
 const target=view.orbit.target.fromArray(a[2]).lerp(new V(...b[2]),t)
 c.position.copy(start.normalize()).lerp(finish.normalize(),t).setLength(distance*Math.max(1,.86/(c.aspect||1))).add(target)
 c.fov=T.MathUtils.lerp(a[3],b[3],t)
 c.updateProjectionMatrix();view.orbit.update()
}
export function factoryCamera(view,id=0,slide=0,frame=0){
 const c=view.camera,[,eye,aim,fov]=id===23?[null,...g2Camera(frame),38]:views[id]||views[0]
 if(!c.isPerspectiveCamera)return
 const dir=new V(...eye).sub(new V(...aim))
 if(!id)dir.multiplyScalar(Math.max(1,1.46/(c.aspect||1)))
 if([3,8,10,11,12,13,14,15,16,17,18,19,20,21,22,23].includes(id))dir.multiplyScalar(Math.max(1,.86/(c.aspect||1)))
 if(id===26)dir.multiplyScalar(Math.max(1,1.4/(c.aspect||1)))
 if(id===9)dir.multiplyScalar(Math.max(1,1.18/(c.aspect||1)))
 dir.applyAxisAngle(zup,slide*.17).multiplyScalar(1-.055*slide)
 view.orbit.target.fromArray(aim);c.position.copy(view.orbit.target).add(dir)
 c.near=.04;c.far=350;c.fov=fov;c.zoom=1;c.updateProjectionMatrix();view.orbit.update();view.invalidate()
}
export async function factory(buildSubset){
 const res=await fetch('./plant.bin?v=1.0.0-r8')
 if(!res.ok)throw Error('Falta el paquete de la planta.')
 return buildPlant(new Uint8Array(await res.arrayBuffer()),buildSubset)
}
// A single instanced decal layer in the viewport. No fake shadow planes enter
// the exported USD stage, body bounds, scene graph, picking or ray tracer.
export function factoryShadows(view){
 if(view.software)return null
 const screens=view.renderer?instruments(view):null,day=view.renderer?clerestory(view):null
 if(view.renderer)view.surfaces=loadSurfaces(view)
 const dim=64,texels=new Uint8Array(dim*dim*4)
 for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
  const u=(x+.5)*2/dim-1,v=(y+.5)*2/dim-1
  const r=Math.pow(u**4+v**4,.25),falloff=Math.max(0,1-r)
  texels.set([9,13,19,Math.round(152*falloff*falloff*(3-2*falloff))],(y*dim+x)*4)
 }
 const texture=new T.DataTexture(texels,dim,dim)
 texture.magFilter=texture.minFilter=T.LinearFilter;texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true
 const mat=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.85,depthWrite:false,toneMapped:false})
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,512)
 mesh.name='Contact shadows';mesh.frustumCulled=false;mesh.renderOrder=1;mesh.count=0
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 view.scene.add(mesh)
 const m=new M(),center=new V(),scale=new V(),rot=new Q()
 function update(f=0){
  day?.update();screens?.update(f)
  mesh.visible=view.shade!=='wire'&&view.doc.lighting.shadows
  if(!mesh.visible)return
  let count=0
  for(const subtree of view.trialRoot?[view.root,view.trialRoot]:[view.root])subtree.traverseVisible(o=>{
   const points=o.userData.contactShadows
   if(!points)return
   o.updateWorldMatrix(true,false)
   const e=o.matrixWorld.elements
   rot.setFromAxisAngle(zup,Math.atan2(e[1],e[0]))
   for(const [x,y,z,w,d] of points){
    if(count===mesh.instanceMatrix.count)break
    center.set(x,y,z).applyMatrix4(o.matrixWorld)
    const height=o.userData.body?.mode==='dynamic' ? .18 : 0
    const close=T.MathUtils.clamp(1-(center.z-height)*1.9,0,1)
    if(!close)continue
    center.z=Math.abs(center.y+5.94)<2.06?.026:(center.x<-8.95&&center.y>.48?.045:.011)
    scale.set(w*Math.hypot(e[0],e[1],e[2])*close,d*Math.hypot(e[4],e[5],e[6])*close,1)
    mesh.setMatrixAt(count++,m.compose(center,rot,scale))
   }
  })
  mesh.count=count;mesh.instanceMatrix.needsUpdate=true
 }
 function dispose(){day?.dispose();screens?.dispose();view.surfaces?.dispose();view.surfaces=null;mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();mat.dispose();texture.dispose()}
 update()
 return {update,dispose}
}
export function buildPlant(data,buildSubset){
 const library=JSON.parse(strFromU8(unzlibSync(data)))
 const root=group(''),world=group('World',root),batches=new Map(),templates=new Map(),paint={}
 for(const [name,[color,metalness,roughness,glow]] of Object.entries(mats)){
  const m=paint[name]=new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
  if(glow){m.emissive.set(color);m.emissiveIntensity=glow}
  m.name='NOVA_'+name
 }
 paint.aluminum=new T.MeshStandardMaterial({name:'Aluminio_6061',color:'#c6d0da',metalness:.74,roughness:.27})
 paint.cncGlass=new T.MeshStandardMaterial({name:'CNC_Resguardo',color:'#8dcee8',metalness:0,roughness:.1,transparent:true,opacity:.105,side:T.DoubleSide,depthWrite:false})
 const cell=(n,x=0,y=0,z=0,p=world,a=0)=>{const o=group(n,p,[x,y,z]);o.rotation.z=a;o.userData.part=true;return o}
 const cache=(key,f)=>{if(!templates.has(key))templates.set(key,f());return templates.get(key)}
 let owner,cartonPose,rackPose
 function shadow(x,y,z,w,d){
  owner.userData.contactShadows??=[]
  owner.userData.contactShadows.push([x,y,z,w,d])
 }
 function put(g,k,x=0,y=0,z=0,w=1,d=1,h=1,rx=0,ry=0,rz=0){
  if(!batches.has(owner))batches.set(owner,new Map())
  const batch=batches.get(owner)
  if(g.userData.surface){
   const native=g.userData.surface,material=k+'_'+native
   if(!paint[material]){
    const m=paint[material]=paint[k].clone()
    m.name='NOVA_'+material
    m.userData.assetMap=native
    m.userData.painted=native==='lift'&&k==='orange'
   }
   k=material
  }
  if(!batch.has(k))batch.set(k,{p:[],n:[],i:[],uv:[]})
  const a=batch.get(k),start=a.p.length/3,m=new M().compose(new V(x,y,z),rx instanceof Q?rx:new Q().setFromEuler(new T.Euler(rx,ry,rz,'ZYX')),new V(w,d,h))
  if(cartonPose)m.premultiply(cartonPose)
  if(rackPose)m.premultiply(rackPose)
  const N=new T.Matrix3().getNormalMatrix(m),{position:p,normal:n}=g.attributes,v=new V()
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m);a.p.push(v.x,v.y,v.z)
   v.fromBufferAttribute(n,i).applyNormalMatrix(N);a.n.push(v.x,v.y,v.z)
  }
  if(g.userData.surface)for(const t of g.attributes.uv.array)a.uv.push(t)
  if(g.index)for(const i of g.index.array)a.i.push(start+i)
  else for(let i=0;i<p.count;i++)a.i.push(start+i)
 }
 const block=new T.BoxGeometry()
 const box=(k,x,y,z,w,d,h,a=0)=>put(block,k,x,y,z,w,d,h,0,0,a)
 const soft=(k,x,y,z,w,d,h,r=.05)=>put(cache([w,d,h,r].join(),()=>new RoundedBoxGeometry(w,d,h,1,r)),k,x,y,z)
 const cyl=(k,x,y,z,r,h,axis='z',sides=20,rat=1)=>put(cache('c'+sides+':'+rat,()=>new T.CylinderGeometry(rat,1,1,sides)),k,x,y,z,r,h,r,axis==='z'?pi/2:0,0,axis==='x'?-pi/2:0)
 function pipe(k,a,b,r,n=10){
  const u=new V(...a),v=new V(...b),dir=v.clone().sub(u),l=dir.length()
  if(!l)return
  u.lerp(v,.5)
  put(cache('tube'+n,()=>new T.CylinderGeometry(1,1,1,n)),k,u.x,u.y,u.z,r,l,r,new Q().setFromUnitVectors(new V(0,1,0),dir.normalize()))
 }
 function ring(k,x,y,z,r,t){
  put(cache('ring'+r+','+t,()=>new T.TorusGeometry(r,t,6,36)),k,x,y,z)
 }
 function lettering(text,x,y,z,width,height,k='white',side='front'){
  const font=library.letters
  const g=cache('letters'+text,()=>{
   const path=new T.ShapePath(),shapes=[]
   let x=0
   for(const c of text){
    const [advance,loops]=font[c]||font[' ']
    if(loops.length){
     const path=new T.ShapePath()
     for(const pts of loops){
      path.moveTo(x+pts[0][0],pts[0][1])
      for(const p of pts.slice(1))path.lineTo(x+p[0],p[1])
      path.currentPath.closePath()
     }
     shapes.push(...path.toShapes(false))
    }
    x+=advance+48
   }
   const a=new T.ShapeGeometry(shapes);a.computeBoundingBox();const s=a.boundingBox.getSize(new V())
   return a.center().scale(1/s.x,1/s.y,1)
  })
  put(g,k,x,y,z,width,height,1,side==='floor'?0:pi/2,0,side==='left'?pi/2:0)
 }
 function source(key,name,x,y,z,angle=0,scale=1,parent=world){
  const before=owner,o=owner=cell(name,x,y,z,parent,angle),item=library[key]
  o.userData.provenance={url:item.meta.url,license:item.meta.license,author:'NVIDIA'}
  parts(key,item,0,0,0,null,scale)
  const footprint={fork:[2.3,4.2],jack:[1.14,2.24],cone:[.31,.31],crate:[.93,.72],safety:[.28,.28]}[key]
  if(footprint)shadow(0,0,0,footprint[0]*scale,footprint[1]*scale)
  if(parent===store||parent===logistics)collider(o,'fixed',20)
  owner=before;return o
 }
 function collider(o,mode,mass,shape='box',half,offset){
  o.userData.body={mode,mass,shape,friction:.57,bounce:.09,half,offset}
  if(mode==='fixed')registerTransfer(o)
 }
 function parts(key,item,x=0,y=0,z=0,tint=null,scale=1){
  const [w,d,h]=Array.isArray(scale)?scale:[scale,scale,scale]
  item.result.forEach(({vertices,triangles,color,kind,uv},i)=>{
   const g=cache(key+'/'+i,()=>{
    const a=new T.BufferGeometry()
    if(kind&&uv){
     a.setAttribute('uv',new T.Float32BufferAttribute(uv.map(x=>x/65536),2))
     a.userData.surface=kind
    }
    a.setAttribute('position',new T.Float32BufferAttribute(vertices.map(v=>v*.00001),3));a.setIndex(triangles);a.computeVertexNormals();return a
   })
   put(g,typeof tint==='function'?tint(color,i):tint||color,x,y,z,w,d,h)
  })
 }
 // The meshes in plant.bin are centred on the horizontal plane with z-min=0.
 function fitted(key,x,y,z,w,d,h,tint){
  const item=library[key]
  if(!item)return false
  const dims=item.size
  owner.userData.provenance??={url:item.meta.url,license:item.meta.license,author:'NVIDIA'}
  parts(key,item,x,y,z,tint,[w/dims[0],d/dims[1],h/dims[2]])
  return true
 }
 function finish(){
  for(const [o,parts] of batches)for(const [k,a] of parts){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));g.setIndex(a.i)
   if(a.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(a.uv,2))
   const m=paint[k];if(!m)throw Error('Acabado desconocido '+k)
   const mesh=new T.Mesh(g,m);mesh.name='Geo_'+k;mesh.userData.kind='Mesh';o.add(mesh)
  }
  batches.clear()
 }
 function animate(o,steps){
  o.userData.keys=steps.map(([frame,x,y,z,a=0])=>({frame,p:[x,y,z],q:new Q().setFromAxisAngle(zup,a).toArray(),s:o.scale.toArray()}))
  const key=o.userData.keys[0];o.position.fromArray(key.p);o.quaternion.fromArray(key.q)
 }
 function rotate(o,turns){
  const n=Math.abs(turns)*12
  animate(o,Array.from({length:n+1},(_,i)=>[frames*i/n,...o.position.toArray(),i/n*turns*pi*2]))
 }
 function beacon(x,y,z){
  cyl('rubber',x,y,z+.008,.051,.016,'z',24)
  for(const a of [-1,1])cyl('steel',x+a*.034,y,z+.016,.005,.006,'z',6)
  cyl('brushed',x,y,z+.084,.013,.149)
  cyl('charcoal',x,y,z+.164,.033,.039,'z',24,1.14)
  for(const [i,k] of ['mint','orange','wine'].entries()){
   const h=z+.211+i*.062
   cyl(k,x,y,h,.033,.057,'z',20)
   cyl('rubber',x,y,h+.03,.034,.005,'z',20)
   for(let j=-1;j<2;j++)cyl(i===0?'teal':i===1?'yellow':'red',x,y,h+.013*j,.0337,.00145,'z',16)
  }
  cyl('charcoal',x,y,z+.381,.034,.026,'z',24,.87)
 }
 function hmi(x,y,z,w=.56,role){
  operatorPanel({parent:owner,own:o=>{owner=o},cell,fitted,box,soft,cyl,pipe,lettering},x,y,z,w,role)
 }
 const details=palletDetails({box,cyl,put,fitted,lettering})
 let lineNo=0
 function fence(x,y,length,side=false,height=1.7,shutter=null){
  const parent=owner,line=cell(shutter?'Puerta_vertical_'+shutter.id:'Resguardo_'+(++lineNo),x,y,0,parent,side?pi/2:0)
  if(shutter)animate(line,Array.from({length:frames/2+1},(_,i)=>[i*2,x,y,gateOpen(i*2-shutter.start)*2.245]))
  const count=Math.ceil(length/2.2),pitch=length/count,half=pitch/2
  for(let i=0;i<count;i++){
   const gate=!shutter&&count>1&&i===0&&height>=1.55
   const outside=gate&&side&&x>0&&x<10?pi:0
   owner=cell((gate?'Puerta_':'Panel_')+(i+1),pitch*(i+.5),0,0,line,outside)
   // The SimReady guard includes a right-hand post, clamps and a welded mesh.
   // Matching the post pitch avoids doubled uprights between adjacent panels.
   const real=gate?details.door(pitch,height):fitted('guard',.025*pitch/1.85,0,0,1.89915*pitch/1.85,.14886,height)
   if(!real){
    for(let t=-half+.06;t<half;t+=.053)box('grate',t,0,height*.55,.005,.005,height*.89)
    for(let z=.19;z<height;z+=.095)box('grate',0,-.004,z,pitch,.005,.005)
   }
   for(const a of [-1,1]){
    if(!shutter&&real&&(gate||a>0))details.foot(a*half,pitch/(gate?1.25:1.85),height)
    if((a<0&&i===0&&!gate)||(a>0&&!real)){
     box('yellow',a*half,0,height*.5,.056,.055,height)
     box('grate',a*half,0,height,.06,.06,.015)
     box('yellow',a*half,0,.009,.152,.151,.018)
     for(const u of [-1,1])for(const v of [-1,1])cyl('zinc',a*half+u*.049,v*.049,.022,.012,.014,'z',6)
    }
    if(!i||a>0)shadow(a*half,0,0,.44,.44)
   }
   shadow(0,0,0,pitch*1.31,.27)
   // Only the narrow barrier has volume. The interior of each work cell is free.
   collider(owner,shutter?'kinematic':'fixed',28,'box',[half,.034,height*.5],[0,0,height*.5])
   if(!gate)continue
   // Warning plaque visible from either side of the door.
   const h=height-.345
   box('label',0,0,h,.35,.048,.29)
   for(const s of [-1,1]){
    cyl('ink',0,s*.026,h+.014,.138,.006,'y',3)
    cyl('yellow',0,s*.03,h+.014,.116,.004,'y',3)
    box('ink',0,s*.034,h+.034,.017,.006,.062)
    cyl('ink',0,s*.034,h-.018,.012,.006,'y',10)
    box('scarlet',0,s*.026,h-.109,.336,.006,.043)
   }
  }
  owner=parent
 }
 function bollard(x,y){
  shadow(x,y,0,.54,.54)
  cyl('dark',x,y,.04,.16,.08,'z',10)
  cyl('yellow',x,y,.49,.092,.89,'z',12)
  for(const h of [.62,.81])cyl('tire',x,y,h,.094,.084,'z',12)
 }
 const graphic=new T.PlaneGeometry(1,1)
 const sticker=(k,x,y,z,w,h,angle=0)=>put(graphic,k,x,y,z,w,h,1,pi/2,0,angle)
 // Transform the full print, tape, straps and cardboard together in the
 // existing material batches. Keep the nominal shipment address and paths.
 function stackedCarton(load,i,j,level,layers,x,y,z,w,d,h,brand,hero){
  // The R03 obstacle model uses three calibrated, axis-aligned columns.
  if(load!=='Carga_R03')cartonPose=cartonMatrix(load,i,j,level,layers,x,y,w,d)
  try{carton(x,y,z,w,d,h,brand,hero)}finally{cartonPose=null}
 }
 let cartonNo=0
 function carton(x,y,z,w=.57,d=.39,h=.32,brand=false,hero=false){
  const serial=++cartonNo
  const tone=serial%5===1?'kraft':'paper'
  fitted('parcel',x,y,z,w,d,h,c=>c==='paper'?tone:c)
  // Flat graphics remain separate editable material groups on the USD mesh.
  const front=y-d*.5-.0016
  shippingLabel({put,lettering},owner,{x,y,z,w,d,h,serial,brand,hero})
  if(brand){
   sticker('scarlet',x-w*.198,front,z+.591*h,w*.4,h*.238)
   lettering('NOVA',x-w*.198,front-.0013,z+.592*h,w*.33,h*.126,'label')
   sticker('scarlet',x,front,z+.173*h,w*.957,h*.068)
  }
  if(brand&&w>.54&&w<.55)for(const s of [-1,1]){
   const X=x+s*.164
   box('strapPET',X,y,z+h+.0012,.014,d+.004,.0014)
   for(const j of [-1,1])box('strapPET',X,y+j*(d/2+.002),z+h/2,.014,.0014,h+.002)
  }
  if(!hero)return
  // Tape overlap, flap seam and side marks for parcels seen at arm's length.
  put(graphic,'flute',x,y,z+h+.0008,w*.975,.0019,1)
  for(const s of [-1,1]){
   put(graphic,'flute',x+s*w*.481,y,z+h+.001,.0016,d*.932,1)
   const side=x+s*(w*.5+.002)
   sticker('ink',side,y+d*.242,z+.585*h,.196*d,.018*h,pi/2)
   for(const a of [-1,1]){
    const u=y+(.242+a*.048)*d
    sticker('ink',side,u,z+.68*h,.013*d,.157*h,pi/2)
    for(const dir of [-1,1])pipe('ink',[side,u,z+.76*h],[side,u+dir*.035*d,z+.727*h],h*.006,4)
   }
   sticker('flute',side,y-d*.256,z+.267*h,.18*d,.027*h,pi/2)
   sticker('flute',side,y-d*.256,z+.214*h,.18*d,.01*h,pi/2)
  }
  if(!brand)lettering('NOVA',x-w*.197,front,z+.59*h,w*.34,h*.133,'ink')
 }
 // Assemble an isolated test bench directly from the same donor meshes
 // without allocating robots, animation tracks or the surrounding hall.
 if(buildSubset){
  const subset=buildSubset({root,world,library,cell,own:o=>{owner=o},parts,collider,shadow,box,cyl,pipe,lettering,carton,paint})
  finish()
  mapFactory(root)
  return subset
 }
 const building=cell('01_Nave_industrial'),logistics=cell('02_Logistica'),bottling=cell('03_Embotellado'),packing=cell('04_Envasado'),robots=cell('05_Robotica'),shop=cell('06_Taller_CNC'),store=cell('07_Almacen'),plant=cell('08_Procesos'),illum=cell('09_Iluminacion')
 owner=cell('Pavimento',0,0,0,building)
 box('dark',2.5,0,-.245,35.4,20.4,.42);box('concrete',2.5,0,-.055,35,20,.11)
 for(let i=-14;i<20;i+=2)box('joint',i,0,.001,.012,20,.002)
 for(let i=-8;i<10;i+=2)box('joint',2.5,i,.001,35,.012,.002)
 box('lane',2.5,-5.94,.004,34.9,3.98,.006)
 box('walk',2.5,-8.93,.004,34.9,1.1,.006)
 for(const y of [-9.52,-8.33,-7.85,-4.04])box(y< -8?'white':'yellow',2.5,y,.01,34.9,.072,.012)
 for(let x=-14.4;x<=5.4;x+=1.3)box('stripe',x,-5.94,.009,.68,.054,.009)
 for(let x of [-10.05,3.8])for(let i=0;i<11;i++)box('white',x,-7.64+i*.34,.014,1.36,.16,.012)
 for(let x of [-13,-5,2.1])for(let i of [-1,1]){
  const y=-5.94+i*.92
  box('yellow',x,y,.016,.78,.087,.014)
  for(const j of [-1,1])box('yellow',x+.325*i,y+j*.123,.016,.43,.09,.014,-i*j*.68)
 }
 for(let x of [-5,3.7])lettering('AMR',x,-7.39,.023,1.27,.41,'white','floor')
 for(let x of [-10,0,10])lettering('NOVA   /   07',x,-8.92,.025,2.55,.37,'white','floor')
 // The two open façades keep the entire process accessible to the camera.
 owner=cell('Estructura_acero',0,0,0,building)
 box('wall',2.5,10.05,3.9,35.3,.23,7.8);box('wall',-15.06,0,3.9,.24,20.3,7.8)
 for(const [h,m,k] of [[.8,1.6,'panel'],[1.66,.12,'red'],[4.8,.1,'zinc'],[7.73,.27,'dark']]){
  box(k,2.5,9.84,h,35,.13,m);box(k,-14.83,0,h,.14,20,m)
 }
 for(let i=0;i<7;i++){
  const x=-14.7+i*4.9
  box('panel',x+2.45,9.69,6.24,4.4,.11,1.91)
  for(let j=0;j<5;j++)for(let r=0;r<2;r++)box('window',x+.75+j*.85,9.606,5.84+r*.83,.797,.064,.78)
 }
 for(let i=0;i<4;i++){
  const y=-9.56+4.77*i
  for(let j=0;j<5;j++)for(let r=0;r<2;r++)box('window',-14.715,y+.66+j*.86,5.68+r*.94,.072,.8,.86)
 }
 for(const y of [6.8,9.1]){
  for(const z of [7.05,7.78])box('zinc',2.5,y,z,34.9,.145,.12)
  for(let i=0;i<38;i++)pipe('zinc',[-14.8+i*34.6/38,y,7.1+i%2*.62],[-14.8+(i+1)*34.6/38,y,7.1+(1-i%2)*.62],.043,6)
 }
 fitStructure({frame:owner,cell,own:o=>{owner=o},box,soft,cyl,pipe,put,fitted,lettering})
 installHallFittings({frame:owner,cell,own:o=>{owner=o},box,fitted})
 for(let j=0;j<2;j++){
  const x=1.31+j*4.27
  box('dark',x,9.58,2.28,4.05,.28,4.56)
  box('steel',x,9.4,2.12,3.65,.14,4.24)
  for(let i=0;i<25;i++)box('zinc',x,9.32,.1+i*.167,3.58,.03,.021)
  for(let i=-1;i<=1;i++)box('glass',x+i*.99,9.29,1.82,.76,.045,.33)
  box('red',x,9.19,4.49,3.79,.16,.52)
  lettering('DOCK 0'+(j+1),x,9.098,4.49,1.88,.245)
  for(let s of [-1,1])bollard(x+s*1.95,8.82)
 }
 box('red',-6.92,8.65,5.68,8.15,.32,1.9)
 box('wine',-6.92,8.485,4.87,8.13,.05,.22)
 lettering('NOVA COLA',-6.92,8.454,5.77,6.99,1.03)
 lettering('BOTTLING    /    LINE 07',-6.91,8.435,5.05,4.65,.19,'white')
 for(const y of [-7,-2.36,2.32,7.04]){
  box('red',-14.65,y,3.63,.18,2.9,.9)
  lettering('LINE 07',-14.55,y,3.63,2.31,.47,'white','left')
 }
// Stainless preparation tanks with manways, jacket rings, gauges and supply headers.
 owner=cell('Bateria_de_mezcla',0,0,0,plant)
 box('floor',-11.7,4.41,.016,5.55,7.88,.027)
 for(const x of [-14.45,-8.97])box('yellow',x,4.4,.039,.07,7.84,.022)
 for(const [i,[x,y,r]] of [[-13.2,6.45,1.08],[-10.48,6.45,1.16],[-13.2,3.38,1.04],[-10.54,3.44,1.09]].entries()){
  owner=cell('Tanque_T0'+(i+1),x,y,0,plant)
  shadow(0,0,-.04,3.8,3.8)
  for(const a of [-1,1])for(const b of [-1,1])shadow(a*.54,b*.54,-.04,.7,.7)
  lettering('T0'+(i+1),0,-r-.044,2.42,.53,.27)
 }
 owner=cell('Colector_de_proceso',0,0,0,plant)
 for(const [i,k] of ['steel','blue','red'].entries()){
  const y=1.47+.235*i,z=4.46+i*.075
  cyl(k,-8.74,y,z,.073,9.37,'x',14)
  cyl(k,-4.06,y,(z+1)/2,.073,z-1)
  for(let x=-13;x< -4;x+=1.17)cyl('zinc',x,y,z,.095,.082,'x',12)
 }
 for(let y of [6.45,3.38])cyl('steel',-12.47,y,5.23,.09,3.06,'x')
 for(let x of [-13.83,-11.11])cyl('steel',x,4.05,5.23,.083,4.85,'y')
 for(let x of [-12.9,-9.6,-5.1]){box('dark',x,2.12,2.74,.092,.13,5.45);box('dark',x,1.74,4.31,.1,1.18,.1)}
 fence(-14.2,1.05,5.34,false,1.12)
 const bottles=bottleKit(library.bottle)
 const line=buildBottling({bottles,bottling,packing,cell,own:o=>{owner=o},box,soft,cyl,pipe,ring,lettering,animate,collider,hmi,beacon,shadow,paint,put,fitted})
 const pack=buildPackaging({packing,cell,library,parts,fitted,put,own:o=>{owner=o},box,soft,cyl,pipe,ring,lettering,animate,collider,hmi,beacon,shadow,paint})
 const arrivals=[]

 // Inspection station with the same adapted SimReady PET and a returnable crate.
 const desk=owner=cell('Muestreo_de_calidad',-4.82,-2.36,0,bottling)
 shadow(0,0,0,2.98,1.42)
 collider(desk,'fixed',75,'box',[.894,.388,.47],[0,0,.47])
 installSamplingTable({fitted,shadow})
 inspectionBench({bottles,desk,cell,own:o=>{owner=o},fitted,box,soft,cyl,pipe,lettering,hmi})

// Machining and maintenance for replacement tooling and rotary change parts.
 const workshop={shop,cell,own:o=>{owner=o},library,parts,fitted,put,box,soft,cyl,pipe,ring,lettering,animate,collider,hmi,beacon,shadow,drawBillet,rotate}
 const machining=buildCNC(workshop)
 {
  const i=1,x=-2.62
  const cnc=cell('Centro_CNC_'+(i+1),x,6.78,0,shop)
  owner=cnc
  shadow(0,0,0,6.19,4.8)
  collider(cnc,'fixed',2150,'box',[1.79,1.385,1.64],[0,0,1.64])
  soft('dark',0,0,.24,3.54,2.77,.42,.068)
  soft('white',0,0,1.71,3.58,2.74,2.78,.086)
  soft('blue',0,0,3.11,3.59,2.78,.32,.052)
  box('panel',0,-1.398,1.62,3.48,.055,2.52)
  box('glass',-.325,-1.44,1.8,2.34,.04,1.62)
  for(const a of [-1,1]){
   box('white',-.32+a*.991,-1.5,1.79,.356,.16,2.32)
   details.handle(-.32+a*.88,-1.58,1.6,.553,.081,.017,'dark')
   box('white',-.32+a*.594,-1.52,2.65,.83,.18,.46)
   box('white',-.32+a*.594,-1.51,.851,.83,.15,.517)
   box('glass',-.32+a*.54,-1.588,1.78,.623,.037,1.266)
   box('cyan',-.32+a*.54,-1.615,2.283,.54,.021,.022)
  }
  box('dark',1.25,-1.533,1.6,.75,.22,2.5)
  hmi(1.25,-1.753,1.692,.59,'cnc2')
  soft('charcoal',1.25,-1.672,.774,.614,.062,.795,.015)
  for(const a of [-1,1])for(const b of [-1,1])cyl('steel',1.25+a*.271,-1.706,.774+b*.352,.007,.008,'y',6)
  lettering('MACHINE   /   02',1.25,-1.705,1.075,.311,.025,'zinc')
  box('lamp',-.32,-1.648,2.45,.47,.044,.036)
  soft('zinc',-.4,.31,3.45,1.23,1.48,.53,.07)
  for(let j=0;j<6;j++)box('grate',-.4,.064+j*.122,3.72,.89,.053,.034)
  beacon(1.38,-1.03,3.3)
  lettering('CNC  /  0'+(i+1),-.434,-1.413,3.108,1.52,.184)
 }
 owner=cell('Torno_de_frenos',-2.28,3.49,0,shop,pi)
 fitted('lathe',0,0,0,1.286,1.598,1.50)
 collider(owner,'fixed',270)
 shadow(0,0,0,2.1,2.29)
 for(const x of [-7.8,-1.3])source('safety','SimReady_Extintor_'+(x<-2?'A':'B'),x,4.81,.004,0,1.74,shop)
 for(let x of [-8.52,-.65]){owner=shop;box('yellow',x,5.51,.02,.079,6.21,.02)}
 // Pick-and-place stations. Each FANUC has six UsdPhysics revolute joints.
 function arm(name,x,y,r,transfer=null){
  const feeder=feeders[name.slice(0,3)]
  const outer=cell(name,x,y,.245,robots,r)
  owner=outer
  shadow(0,0,-.245,2.71,2.71)
  details.fanucBase()
  const asset=library.fanuc,links={}
  outer.name=name+'_FANUC_M710iC_50E'
  outer.userData.articulation=true
  outer.userData.provenance={...asset.meta,author:'NVIDIA'}
  for(const [id,part] of Object.entries(asset.links)){
   const o=owner=links[id]=cell(id,...part.p,outer)
   o.quaternion.fromArray(part.q)
   collider(o,id==='robot_base'?'fixed':'kinematic',part.mass,'hull')
   parts('fanuc/'+id,part)
  }
  const wrist=links.J6_link
  owner=group('Pad4',wrist)
  drawVacuum('pad4',box,cyl)
  owner=group('Pad6',wrist)
  drawVacuum('pad6',box,cyl)
  owner.visible=false
  owner=wrist
  group('TCP',wrist,[vacuumReach,0,0])
  const joints=cell('Articulaciones',0,0,0,outer)
  for(const j of asset.joints){
   const o=group(name+'_'+j.name,joints)
   o.userData.joint={...j,a:links[j.a].uuid,b:links[j.b].uuid}
   o.userData.kind='PhysicsRevoluteJoint'
  }
  const local=new Map();outer.traverse(o=>local.set(o.uuid,o))
  const rig=makeRobot({root:outer,axis:'Z',unit:1},local)
  for(const edge of rig.axes)edge.b.userData.keys=[]
  const tips=[]
  for(let f=0;f<=frames;f+=2){
   const values=transfer?stackPose(f,transfer,x,y,r):vertical(...supplyPose(f,feeder,x,y,r))
   for(let j=0;j<6;j++)rig.axes[j].value=values[j]
   const tcp=rig.forward()
   tips.push([f,...tcp.toArray()])
   for(const e of rig.axes){
    const o=e.b
    o.userData.keys.push({frame:f,p:o.position.toArray(),q:o.quaternion.toArray(),s:[1,1,1]})
   }
  }
  rig.stop()
  for(const e of rig.axes){
   const k=e.b.userData.keys[0]
   e.b.position.fromArray(k.p);e.b.quaternion.fromArray(k.q)
  }
  if(transfer)cartonFlow(name,tips,transfer)
  else feedStock({...workshop,packing,bottling},feeder,tips)
 }
 // Invert the M-710iC/50E shoulder and elbow triangle for a vertical vacuum
 // tool. The actual TCP from the USD joint frames drives the attached load.
 const deck=1.029,caseH=.319,release=84
 function stackPose(frame,config,x,y,r){
  const [start,X,Y]=config,physical=frame-start
  // Park the robot on the belt side during the guarded exchange, with its
  // end-effector high and the arm swept away from the vehicle aisle.
  const clock=physical<448?physical:Math.min(596,Math.max(448,physical-(restartPick-480)))
  const t=(clock+160)%160,level=(Math.floor(clock/160)+3)%3
  const radial=Math.sqrt((X-x)**2+(Y-y)**2-.16**2)
  const az=(Math.atan2(Y-y,X-x)-Math.atan2(.16,radial)-r)*180/pi
  const at=(time,a,radius,z)=>[time,a,radius,z]
  const drop=.147+(level+1)*.321
  const keys=[
   at(0,0,1.62,deck+caseH),at(4,0,1.62,deck+caseH),at(18,0,1.62,1.57),
   at(28,0,1.28,1.914),at(52,az,1.28,1.914),at(62,az,radial,1.566),
   at(release,az,radial,drop),at(90,az,radial,drop),at(112,az,radial,1.566),
   at(122,az,1.28,1.914),at(140,0,1.28,1.914),at(150,0,1.62,1.57),at(160,0,1.62,deck+caseH)]
  let i=1;while(t>keys[i][0])i++
  const a=keys[i-1],b=keys[i],u=(t-a[0])/(b[0]-a[0]),mix=u*u*(3-2*u)
  const [yaw,range,height]=a.slice(1).map((v,j)=>v+(b[j+1]-v)*mix)
  return vertical(yaw,range,height)
 }
 function vertical(yaw,range,height){
  const upper=.87,lower=Math.hypot(1.016,.17),U=range-.15,W=height-(.245+.565-.383)
  const angle=Math.acos(T.MathUtils.clamp((U*U+W*W-upper**2-lower**2)/(2*upper*lower),-1,1))
  const j2=90-(Math.atan2(W,U)+Math.atan2(lower*Math.sin(angle),upper+lower*Math.cos(angle)))*180/pi
  const j3=90-(angle+Math.atan2(.17,1.016))*180/pi
  return [yaw,j2,j3,90,90+j3-j2,-yaw]
 }
 function cartonFlow(name,tips,[start]){
  const speed=caseSpeed,pickX=tips[start/2][1],carry=cell('Envases_'+name,0,0,0,packing)
  const lane=stations.find(s=>s.start===start)
  for(let i=0;i<4;i++){
   const pickup=start+(i===3?restartPick:160*i),feed=pickup-(pickX-feedStart)/speed
   arrivals.push({pickup,x:pickX})
   pack.register(feed)
   const o=owner=cell('Paquete_'+name+'_'+(i+1),0,0,0,carry)
   carton(0,0,-caseH,.548,.357,caseH,true,true)
   collider(o,'kinematic',10,'box',[.274,.1785,caseH/2],[0,0,-caseH/2])
   const keys=[]
   for(const [f,...tcp] of tips){
    if(f<pickup)keys.push([f,Math.max(feedStart,pickX-(pickup-f)*speed),0,deck+caseH])
    else if(f<=pickup+release)keys.push([f,...tcp])
    else{
     const [x,y,z,angle]=truckRoute(lane,f,i===3).pallet
     const [,px,py,pz]=tips[(pickup+release)/2]
     const u=px-lane.x,v=py-lane.y,c=Math.cos(angle),s=Math.sin(angle)
     keys.push([f,x+c*u-s*v,y+s*u+c*v,z+pz-.005,angle])
    }
   }
   animate(o,keys)
   for(const key of o.userData.keys)if(key.frame<feed-2)key.s=[.0001,.0001,.0001]
   o.scale.fromArray(o.userData.keys[0].s)
  }
 }
 arm('R01_Carga',2.93,2.72,-pi/2)
 arm('R02_Paletizado',8.4,1.62,-pi/2,[60,10.036,1.57])
 arm('R03_Descarga',11.92,-1.62,pi/2,[0,10.21,-1.58])
 arm('R04_Preformas',-10.31,-2.8,pi)
 conveyor({name:'Cinta_paquetes',x:10.01,y:0,z:deck,length:6.22,width:1.02,parent:packing,end:frames,arrivals,library,cell,own:o=>{owner=o},parts,collider,shadow,box,cyl,pipe,lettering})
 pack.indicators()
 cncArm(workshop)
 owner=cell('Celda_seguridad',0,0,0,robots)
 fence(6.34,1.05,2.91,true);fence(6.34,3.96,1.302);fence(13.08,.94,3.02,true)
 fence(7.244,-3.64,2.75,true);fence(12.604,-3.64,1.096);fence(13.7,-3.64,2.77,true)
 fence(-13.96,-3.814,4.86);fence(-9.1,-3.814,2.52,true)
 for(const x of [6.34,13.1,-9.1]){
  const y=x<0?-1.27:1.04
  box('dark',x,y,1.03,.168,.168,2.06);beacon(x,y,2.047)
  details.post(x,y)
 }
 owner=cell('Armarios_PLC',0,0,0,packing)
 for(const [i,x] of [5.51,-8.51,.48].entries()){
  const y=i===0?2.978:i===1?-2.25:2.73
  shadow(x,y,0,2.18,1.3)
  box('dark',x,y,.097,1.16,.65,.196);soft('white',x,y,1.064,1.14,.616,1.83,.036)
  box('zinc',x,y-.311,1.066,.018,.024,1.82)
  for(let a of [-1,1]){
   details.handle(x+a*.093,y-.308,1.142,.187,.055,.012,'dark')
   for(let n=0;n<6;n++)box('panel',x+a*.28,y-.317,.415+n*.048,.253,.023,.02)
  }
  box('ink',x-.27,y-.313,1.613,.168,.006,.136)
  box('yellow',x-.27,y-.317,1.613,.161,.003,.13)
  lettering('400 V',x-.27,y-.319,1.58,.081,.017,'ink')
  cyl('tire',x-.27,y-.32,1.626,.042,.003,'y',3)
  cyl('yellow',x-.27,y-.322,1.626,.034,.003,'y',3)
  pipe('tire',[x-.267,y-.325,1.649],[x-.275,y-.325,1.627],.0025,5)
  pipe('tire',[x-.275,y-.325,1.627],[x-.266,y-.325,1.627],.0025,5)
  pipe('tire',[x-.266,y-.325,1.627],[x-.274,y-.325,1.605],.0025,5)
  fitted('buttonbox',x-.131,y-.34,.849,.08343,.06111,.1691)
  hmi(x+.25,y-.378,1.615,.469);beacon(x+.387,y,1.98)
  const before=owner
  owner=cell('Pulsadores_0'+(i+1),x-.312,y-.422,.986,before)
  fitted('panel',0,0,0,.252,.204,.457)
  owner=before
 }
 // Pallet racking with staggered full, partly filled and empty bays.
 owner=cell('Estanterias',10.98,8.56,0,store)
 shadow(0,0,0,9.78,3.14)
 const racks=owner
 fitRacks({racks,cell,own:o=>{owner=o},box,soft,cyl,pipe,fitted,lettering})
 collider(racks,'fixed',1300,'box',[3.47,.89,2.617],[.021,-.08,2.617])
 owner=cell('Cargas_del_rack',0,0,0,racks)
 for(let j=0;j<3;j++)for(let i=0;i<3;i++){
  if(i===2&&j===1)continue
  const x=-2.18+i*2.18,z=[.005,1.822,3.921][j]
  for(const a of [-1,1]){
   const u=x+.49*a
   const slot='A07_'+i+'_'+j+'_'+(a+1)
   const {dx,dy,yaw}=palletPlacement(slot,'rack')
   source('pallet',slot,u+dx,dy,z,yaw,1,owner)
   // The rack's cartons and label graphics share material batches. Rotate
   // every vertex about its own deck, preserving the original bay IDs.
   rackPose=new M().makeRotationZ(yaw).setPosition(u+dx,dy,0).multiply(new M().makeTranslation(-u,0,0))
   const layers=j===1?4:(i+j)%3===1?2:3
   for(let t=0;t<layers;t++)for(let b=0;b<2;b++)stackedCarton('rack/'+i+'/'+j+'/'+a,0,2*b-1,t,layers,u,(b-.5)*.597,z+.1404+.39*t,.819,.556,.388,(i+j*2)%3===0)
   rackPose=null
  }
 }
 function loadedPallet(name,x,y,z,n,p=store,brand=true,slot=0){
  const previous=owner,a=owner=cell(name,x,y,z,p)
  // The R02/R03 transfer slots are calibrated to the FANUC and fork keys.
  // On the floor move the entire rigid assembly, including its collider.
  if(!slot){
   const {dx,dy,yaw}=palletPlacement(name,'floor')
   a.position.set(x+dx,y+dy,z)
   a.rotation.z=yaw
  }
  shadow(0,0,0,2.18,1.57)
  const pallet=source('pallet','SimReady_Pale',0,0,0,pi/2,1,a)
  if(slot)collider(pallet,'kinematic',12)
  for(let i of [-1,1])for(let j of [-1,1]){
   if(i===slot&&j===slot)continue
   if(slot){
    owner=cell('Columna_'+(i+1+j*.5+.5),i*.286,j*.188,.144,a)
    collider(owner,'kinematic',n*10)
   }
   for(let k=0;k<n;k++)stackedCarton(name,i,j,k,n,slot?0:i*.286,slot?0:j*.188,(slot?0:.144)+k*.321,.548,.357,.319,brand)
  }
  if(!slot)collider(a,'fixed',60)
  owner=previous;return a
 }
 buildPallets({logistics,store,cell,own:o=>{owner=o},library,parts,source,loadedPallet,box,soft,cyl,pipe,ring,lettering,fence,
  shadow,collider,animate,frames,paint,put,fitted})
 loadedPallet('Expedicion_1',4.68,6.18,.005,4)
 loadedPallet('Expedicion_2',6.25,6.71,.005,3)
 loadedPallet('Expedicion_3',4.68,4.92,.005,4,store,false)
 loadedPallet('Vacios_01',-13.25,-2.87,.005,2,store,false)
 for(let i=0;i<3;i++)source('crate','SimReady_Caja_'+i,-10.53+i*.69,-.731,.025,0,1.05,store)
 source('fork','SimReady_Carretilla',2.32,6.285,.01,-.33,1.23,logistics)
 source('jack','SimReady_Transpaleta',14.036,3.21,.013,.21,1.13,logistics)
 extendWarehouse({store,cell,own:o=>{owner=o},source,box,cyl,pipe,fitted,lettering,shadow,collider})
 for(let i=0;i<4;i++)source('cone','SimReady_Cono_'+i,[-8.26,5.76,13.63,6.473][i],[-3.4,4.12,-3.44,-3.42][i],.008,0,2.21,logistics)
 let tank
 for(let i=0;i<3;i++){
  const bot=owner=cell('MiR_100_0'+(i+1),0,0,0,logistics)
  shadow(0,0,0,1.7,1.05)
  bot.userData.provenance={...library.mir.meta,author:'Martin Guenther (DFKI GmbH) and contributors'}
  collider(bot,'kinematic',67,'box',[.448,.293,.177],[0,0,.177])
  // Geometry, offsets and wheel sizes from DFKI mir_description, in metres.
  parts('mir',library.mir)
  for(const a of [-1,1]){
   cyl('tire',-.037646,a*.222604,.0625,.0625,.032,'y')
   for(const x of [.3037,-.3078]){
    shadow(x-.038,.203*a,0,.26,.18)
    parts('caster',library.caster,x,.203*a,.1565,'zinc')
    cyl('tire',x-.0382,.203*a,.0625,.0625,.032,'y')
   }
   cyl('tire',a*.392,a*.2358,.178,.044,.114)
   cyl('cyan',a*.392,a*.2358,.196,.045,.009)
   box('blue',0,a*.291,.258,.682,.008,.075)
   box('mint',0,a*.296,.258,.526,.005,.009)
  }
  if(i===1){
   const path=Array.from({length:frames+1},(_,f)=>{const {x,y,yaw}=tankRoute(f);return [f,x,y,0,yaw]})
   animate(bot,path);tank=waterTank(bot,tankRoute,{solver:tankSurface})
   collider(tank.root,'kinematic',76,'box',[.258,.258,.295],[0,0,.295])
   continue
  }
  if(i===0){
   const cargo=owner=cell('Carga_MiR',0,0,.355,bot)
   box('rubber',0,0,.011,.758,.523,.022)
   for(let j=0;j<2;j++)stackedCarton('Carga_MiR',0,0,j,2,0,0,.023+j*.281,.63,.422,.273,true,true)
   collider(cargo,'kinematic',14)
  }
  const y=-6.832,x=i===0?-12:-1,u=9.57
  animate(bot,i===2?[[0,x,y,0],[40,1.17,y,0],[42,1.218,y,0],[111,1.218,y,0],[167,x,y,0],[frames,x,y,0]]:
   [0,600].flatMap(t=>[[t,x,y,0],[t+265,x+u,y,0],[t+302,x+u,y,0],[t+565,x,y,0]]).concat([[frames,x,y,0]]))
 }
 for(let i=0;i<4;i++){
  const name='Luz_nave_'+(i+1),o=cell(name,(i%2?1:-1)*7,i<2?-2:5,7.2,illum)
  o.userData={kind:'RectLight',hallLamp:true,light:{...lamp('area'),width:7.2,height:1.62,intensity:[9.6,8.35,7.35,8.1][i],temperature:[4650,4950,4250,5200][i],kelvin:true,shadow:true}}
 }
 // Six independent loads across the approaching MiR's trajectory.
 for(let level=0;level<3;level++)for(let row=0;row<2;row++){
  const o=owner=cell('Bulto_'+(1+level*2+row),1.08+row*.17+level*-.039,-7.12+row*.556+(row-.5)*level*.106,.187+level*.373,logistics)
  shadow(0,0,0,.72,.72)
  carton(0,0,-.182,.33,.352,.364,(row+level)%2===0,true)
  collider(o,'dynamic',level===0?5:1.75,'box',[.165,.176,.185],[0,0,.003])
  o.userData.body.bounce=.19;o.userData.body.friction=level?.16:.36
 }
 const l=initialPlantLight()
 finish()
 detailVessels(root)
 detailMachineRoofs(root)
 mapFactory(root)
 const cables=installCables(root),curtain=installCurtain(root)
 const pouring=installPouring(root),dose=line.at
 line.at=f=>({...dose(f),...pouring.at(f)})
 const liquid={meshes:[...tank.meshes,...pouring.meshes],frame:0,setFrame(f){this.frame=f;tank.setFrame(f);pouring.setFrame(f)}}
 for(const m of liquid.meshes)m.userData.liquid=true
 liquid.setFrame(0)
 const schedule={camera:9,start:362,at:palletStatus}
 return {root,axis:'Z',unit:1,start:0,end:frames,fps:24,gravity:9.81,ground:true,factory:true,name:'Nova_Cola_Linea_07.usda',lighting:l,selected:null,logistics:schedule,cnc:machining,cables,tank,line,curtain,liquid,pack,conveyorDrive:rollerDrive(root)}
}

