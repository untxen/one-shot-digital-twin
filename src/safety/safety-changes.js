import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Visual mock-up dimensions only. These values do not encode or check a
// standard. All construction and overlap tests below use metres, Z up.
const V=T.Vector3,M=T.Matrix4,height=1.8,pitch=1.85
const access=/puerta|port[oó]n|salida|acceso|pasillo|pasarela|cruce|peat[oó]n|(^|[_ ])(paso|ruta)|walkway|aisle|crossing|egress|entrance|exit|gate|door/i
const finishes={
 Postes:[0xffaf21,.37,.31],Malla:[0x28374a,.52,.44],Herrajes:[0x9caab5,.72,.28],
 Borrador:[0x7d36cc,.07,.45],Rotulo:[0xfffaf1,.05,.6]
}
function tag(o,name){
 o.name='BORRADOR_'+name
 o.userData={kind:o.isMesh?'Mesh':'Xform',safetyDraft:true}
 return o
}
function proposals(doc,p,toMetres){
 const target=typeof p?.target==='string'&&doc.root.getObjectByProperty('uuid',p.target)
 if(!target||target===doc.root||target.userData.safetyDraft)throw Error('El objeto de la revisión ya no está disponible.')
 function point(a){
  if(!Array.isArray(a)||a.length!==3||!Number.isFinite(a[0])||!Number.isFinite(a[1])||!Number.isFinite(a[2]))throw Error('Punto de revisión incorrecto.')
  const v=new V(...a).applyMatrix4(toMetres)
  if(!(v.length()<=1e7))throw Error('Punto de revisión fuera de rango.')
  return v
 }
 if(p.type==='marker')return [{at:point(p.point),length:0,angle:0}]
 if(p.type!=='guard'||!Array.isArray(p.segments)||!p.segments.length||p.segments.length>8)throw Error('Propuesta de resguardo incorrecta.')
 let total=0
 return Array.from(p.segments,s=>{
  const a=point(s?.start),b=point(s?.end),delta=b.clone().sub(a)
  const length=Math.hypot(delta.x,delta.y)
  total+=length
  if(length<.25-1e-8||length>15+1e-8||Math.abs(delta.z)>1e-5||total>60+1e-8)throw Error('Tramo inclinado o fuera del límite de dibujo.')
  return {at:a.lerp(b,.5),length,angle:Math.atan2(delta.y,delta.x)}
 })
}

// Project doorways, floor markings explicitly named as passages and keyframed
// routes into the proposed panel's coordinates. The current frame alone can
// leave a raised door or an approaching mobile robot out of the picture.
function obstruction(root,toLocal,length){
 const test=new T.Box3(new V(-length/2-.09,-.12,.035),new V(length/2+.09,.12,height+.03))
 const passage=test.clone().expandByScalar(.35)
 passage.max.z+=2.5
 const local=new M(),bounds=new T.Box3(),point=new V(),previous=new V(),sweep=new T.Box3()
 let reason='',obstacle
 root.traverse(o=>{
  if(reason||o===root)return
  obstacle=o
  const u=o.userData,route=u.walkway||u.passage||u.safetyRole==='gate'||u.safety?.role==='gate'||access.test(o.name+' '+(u.label||''))
  if(route){
   bounds.setFromObject(o)
   if(bounds.isEmpty())bounds.setFromCenterAndSize(o.getWorldPosition(point),new V())
   if(bounds.applyMatrix4(toLocal).intersectsBox(passage))reason='acceso o paso señalizado'
  }
  if(!reason&&Array.isArray(u.keys)&&u.keys.length){
   local.multiplyMatrices(toLocal,o.parent.matrixWorld)
   // Extend the centreline sweep by the modelled footprint when available.
   let radius=0
   if(u.body?.half||o.isMesh&&o.geometry?.attributes.position){
    if(u.body?.half)bounds.setFromCenterAndSize(new V().fromArray(u.body.offset||[0,0,0]),new V().fromArray(u.body.half).multiplyScalar(2))
    else{
     if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
     bounds.copy(o.geometry.boundingBox)
    }
    bounds.applyMatrix4(new M().multiplyMatrices(toLocal,o.matrixWorld))
    point.copy(o.position).applyMatrix4(local)
    radius=Math.hypot(Math.max(bounds.max.x-point.x,point.x-bounds.min.x),Math.max(bounds.max.y-point.y,point.y-bounds.min.y))
   }
   const routeBox=radius>.35?passage.clone().expandByVector(new V(radius-.35,radius-.35,0)):passage
   let first=true
   for(const k of u.keys){
    if(!k?.p)continue
    point.fromArray(k.p).applyMatrix4(local)
    if(first)previous.copy(point)
    sweep.makeEmpty().expandByPoint(point).expandByPoint(previous)
    if(sweep.intersectsBox(routeBox)){reason='trayectoria animada';break}
    previous.copy(point);first=false
   }
  }
  if(reason||!o.isMesh||!o.geometry?.attributes.position)return
  const g=o.geometry
  local.multiplyMatrices(toLocal,o.matrixWorld)
  const shape=o.isInstancedMesh||o.isSkinnedMesh?o:g
  if(!shape.boundingBox)shape.computeBoundingBox()
  bounds.copy(shape.boundingBox).applyMatrix4(local)
  if(!bounds.intersectsBox(test))return
  // Several factory meshes batch distant objects by material. Use actual
  // triangles for those instead of blocking the space in between.
  const index=g.index,pos=g.attributes.position,count=index?.count??pos.count
  if(g.type==='BoxGeometry'||o.isSkinnedMesh||o.isInstancedMesh){reason='geometría existente';return}
  const tri=new T.Triangle()
  const vertex=(v,i)=>v.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(local)
  for(let i=0;i<count;i+=3){
   vertex(tri.a,i);vertex(tri.b,i+1);vertex(tri.c,i+2)
   if(test.intersectsTriangle(tri)){reason='geometría existente';return}
  }
 })
 if(!reason)return ''
 if(/^Geo_/.test(obstacle.name))obstacle=obstacle.parent
 const label=obstacle.name.replace(/[^\p{L}\d .-]/gu,' ').trim().slice(0,48)
 return reason+(label?' ('+label+')':'')
}

// One editable mesh per finish per span, so a long wire panel takes only a
// handful of draw calls. The plate stays legible in the CPU viewer and USD.
function buildPart(parent,local,name){
 const part=tag(new T.Group(),name),batches=new Map()
 part.userData.part=true
 part.position.setFromMatrixPosition(local)
 const basis=local.clone().setPosition(0,0,0)
 parent.add(part)
 function put(k,g,x,y,z){
  if(!batches.has(k))batches.set(k,[])
  batches.get(k).push(g.translate(x,y,z))
 }
 function box(k,x,y,z,w,d,h,angle=0){put(k,new T.BoxGeometry(w,d,h).rotateZ(angle),x,y,z)}
 function finish(){
  for(const [k,list] of batches){
   const [color,metalness,roughness]=finishes[k]
   const g=mergeGeometries(list).applyMatrix4(basis)
   const m=new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,name:'BORRADOR_'+k})
   if(k==='Borrador'||k==='Rotulo'){m.emissive.setHex(color);m.emissiveIntensity=.24}
   const mesh=tag(new T.Mesh(g,m),k)
   mesh.receiveShadow=true
   part.add(mesh)
  }
 }
 return {box,put,finish}
}
function guard(section,length,count,joined){
 const {box,put,finish}=section
 const span=length/count
 for(let i=0;i<=count;i++){
  const x=(i-count/2)*span
  if(!(i===0&&joined[0]||i===count&&joined[1])){
   box('Postes',x,0,.904,.056,.056,1.772)
   box('Malla',x,0,1.795,.061,.061,.01)
   box('Postes',x,0,.009,.15,.15,.018)
   for(const s of [-1,1])for(const t of [-1,1]){
    put('Herrajes',new T.CylinderGeometry(.011,.011,.014,6).rotateX(Math.PI/2),x+.052*s,.052*t,.025)
   }
   for(const z of [.19,1.61]){
    box('Herrajes',x,0,z,.07,.064,.043)
    for(const s of [-1,1])put('Malla',new T.CylinderGeometry(.007,.007,.006,6),x,s*.035,z)
   }
  }
  if(i===count)continue
  const middle=x+span/2
  for(const z of [.128,1.734])box('Malla',middle,0,z,span-.056,.026,.026)
  for(const s of [-1,1])box('Malla',middle+s*(span/2-.037),0,.931,.018,.024,1.58)
  for(let u=.075;u<span-.055;u+=.05)box('Malla',x+u,0,.931,.004,.004,1.58)
  for(let h=.18;h<1.712;h+=.1)box('Malla',middle,.0038,h,span-.092,.004,.004)
  // Deliberately violet, with a permanent double-sided BORRADOR stencil.
  const step=Math.min(.01,(span-.112)/52)
  const glyph={B:[30,17,30,17,30],O:[14,17,17,17,14],R:[30,17,30,18,17],A:[14,17,31,17,17],D:[30,17,17,17,30]}
  box('Borrador',middle,0,1.335,step*52,.024,.115)
  for(const s of [-1,1])for(const [n,c] of [...'BORRADOR'].entries()){
   for(let row=0;row<5;row++)for(let col=0;col<5;col++)if(glyph[c][row]&(16>>col))
    put('Rotulo',new T.PlaneGeometry(step,step*1.25).rotateX(-s*Math.PI/2),middle-s*(n*6+col-23)*step,s*.0125,1.335+(2-row)*step*1.25)
  }
 }
 finish()
}
function marker(section){
 const {box,put,finish}=section
 for(let i=0;i<16;i++){
  const a=i*Math.PI/8
  box('Borrador',.245*Math.sin(a),.245*Math.cos(a),.012,.067,.034,.006,-a)
 }
 // Floating warning, no post or collision body in the flagged passage.
 put('Borrador',new T.BoxGeometry(.265,.022,.265).rotateY(Math.PI/4),0,0,2.1)
 for(const side of [-1,1]){
  box('Rotulo',0,.013*side,2.136,.032,.006,.12)
  box('Rotulo',0,.013*side,2.031,.032,.006,.032)
 }
 finish()
}

// Returns a detached, inert group. Only the editor may attach it to the
// document after explicit approval. It never writes to the original objects.
export function makeSafetyDraft(doc,proposal){
 if(!doc?.root?.isObject3D||!['Y','Z'].includes(doc.axis)||!Number.isFinite(doc.unit)||!(doc.unit>0))throw Error('Ejes o unidades de escena incorrectos.')
 const toMetres=new M().makeRotationX(doc.axis==='Y'?Math.PI/2:0).scale(new V().setScalar(doc.unit))
 const plans=proposals(doc,proposal,toMetres)
 doc.root.updateWorldMatrix(true,true)
 const rootToMetres=toMetres.clone().multiply(doc.root.matrixWorld)
 const det=rootToMetres.determinant()
 if(!det||!Number.isFinite(det))throw Error('Transformación de escena no invertible.')
 const toRoot=rootToMetres.invert()
 const group=tag(new T.Group(),proposal.type==='guard'?'Resguardo':'Revision')
 const info=group.userData.safetyDraft={
  type:proposal.type,target:proposal.target,verified:false,panels:0,markers:0,metres:0,
  notes:[]
 }
 for(const {at} of plans)group.position.add(at)
 group.position.multiplyScalar(1/plans.length).applyMatrix4(toRoot)
 const spans=[],posts=[]
 for(const [i,{at,length,angle}] of plans.entries()){
  const basis=new M().makeRotationZ(angle).setPosition(at)
  const inverse=basis.clone().invert()
  const local=toRoot.clone().multiply(basis)
  local.setPosition(new V().setFromMatrixPosition(local).sub(group.position))
  const ends=[-1,1].map(s=>new V(s*length/2,0,0).applyMatrix4(basis))
  const joined=ends.map(p=>posts.some(q=>p.distanceToSquared(q)<1e-8))
  let issue=''
  if(length){
   const volume=new T.Box3(new V(-length/2+.085,-.075,0),new V(length/2-.085,.075,height))
   issue=obstruction(doc.root,inverse.clone().multiply(toMetres),length)
   if(!issue&&spans.some(s=>volume.intersectsBox(s.box.clone().applyMatrix4(inverse.clone().multiply(s.basis)))))issue='solape entre tramos'
   if(!issue&&ends.some((p,i)=>!joined[i]&&posts.some(q=>p.distanceTo(q)<.16)))issue='solape de postes'
   if(!issue)spans.push({box:volume,basis})
  }
  if(!length||issue){
   marker(buildPart(group,local,'Revision_'+(++info.markers)))
   if(issue)info.notes.push('Tramo '+(i+1)+' con '+issue+'. Se añade solo una marca de revisión.')
  }else{
   const count=Math.ceil(length/pitch)
   guard(buildPart(group,local,'Tramo_'+(i+1)),length,count,joined)
   posts.push(...ends)
   info.panels+=count;info.metres+=length
  }
 }
 info.metres=Math.round(info.metres*1000)/1000
 if(!info.panels)group.name='BORRADOR_Revision'
 if(info.panels)info.notes.push('Altura ilustrativa de 1,80 m. La longitud se mide entre ejes de postes.')
 info.notes.push('Borrador visual sin validar. Comprueba en planta los accesos, el movimiento, las distancias y las funciones de seguridad.')
 return group
}
