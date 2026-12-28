import {Frustum,Matrix4,Raycaster,Sphere,Vector2,Vector3} from 'three'

const clean=(value,n=90)=>String(value??'').replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,n)
const name=o=>clean(o?.userData?.label||o?.name)
const vector=(v,scale=1)=>v.toArray().map(x=>+(x*scale).toFixed(3)).join(', ')
const fanuc=/^(R0[1-4])_.*FANUC_M710iC_50E/
const tasks={
 R01:['alimentación de cartón','Carga cartones planos con ventosas para la formadora de cajas.'],
 R02:['paletizado','Recoge cajas con ventosas de la cinta y las apila en el palé del muelle D02.'],
 R03:['paletizado','Retira las cajas de la cinta con ventosas y las apila en el palé del muelle D03.'],
 R04:['entrada PET','Transfiere lotes de preformas PET al alimentador de la sopladora.']
}
const equipment={
 Estacion_RINSE:['Enjuagadora','Enjuaga las botellas.'],
 Estacion_FILL:['Llenadora','Dosifica agua en tres botellas por ciclo.','line'],
 Estacion_CAP:['Taponadora','Coloca los tapones tras el llenado.'],
 Estacion_LABEL:['Etiquetadora','Aplica las etiquetas antes del embalaje.'],
 Portico_encajonado:['Pórtico de encajonado','Introduce dos grupos de tres botellas en cada caja.','pack'],
 Empaquetadora_PACK:['Encajonadora','Forma cajas, recibe las botellas y cierra las solapas.','pack'],
 Flejadora_doble:['Flejadora','Aplica dos flejes a las cajas cerradas antes del paletizado.','strap'],
 Sopladora_PET:['Sopladora PET','Produce envases a partir de las preformas.'],
 Alimentador_Preformas:['Alimentador de preformas','Recibe del FANUC R04 los lotes para la sopladora.'],
 Alimentador_Cartones:['Alimentador de cartón','Suministra cartones a la formadora con ayuda del FANUC R01.'],
 Cinta_paquetes:['Rodillos de paletizado','Transportan cajas hacia los FANUC R02 y R03.'],
 Cinta_envases_indexada:['Transporte de botellas','Avanza los envases a lo largo de la línea.'],
 Centro_CNC_01:['Centro CNC 01','Mecaniza bloques de aluminio con ejes X, Y y Z.','cnc'],
 Cobot_Addverb_Syncro10:['Cobot Addverb Syncro10','Retira la pieza mecanizada y carga un nuevo bloque de aluminio en el CNC.','cnc'],
 MiR_100_01:['MiR 100 · 01','Transporta carga y atraviesa la cortina flexible.'],
 MiR_100_02:['MiR 100 · 02','Transporta una cuba de agua de 62 L.'],
 MiR_100_03:['MiR 100 · 03','Vehículo móvil de la demostración de impactos.'],
 Cortina_flexible:['Cortina flexible','Sus tiras se apartan al pasar el MiR 100.'],
 Celda_seguridad:['Resguardo de seguridad','Delimita la celda robotizada.'],
 Control_calidad:['Control de calidad','Comprueba los envases de la línea.'],
 Estanterias:['Estanterías de almacén','Almacenan cajas y palés.'],
 Envases_en_transito:['Botellas PET','Avanzan en grupos de tres.'],
 Muestreo_de_calidad:['Muestreo de calidad','Estación de pesaje de botellas.']
}

function ancestry(o,root){
 const chain=[]
 for(let p=o;p&&p!==root&&!p.isScene;p=p.parent)chain.unshift(p)
 return chain
}

function identify(o,doc,frame){
 const chain=ancestry(o,doc.root)
 const path=clean('/'+chain.map(p=>p.name).join('/'),220)
 let subject=[...chain].reverse().find(p=>name(p)&&!/^Geo_/.test(name(p)))||o
 let label=name(subject).replaceAll('_',' ')||'Malla sin nombre',role='',robot=false,phase='',lane=''
 if(doc.factory){
  for(const node of chain){
   const id=node.name||'',arm=id.match(fanuc)?.[1]
   const carrier=id==='AGIBOT_G2_OmniPicker'?node.userData.grip?.target:id
   const truck=typeof carrier==='string'&&carrier.match(/^Carretilla_(R0[23])$/)?.[1]
   if(arm){
    const [job,task]=tasks[arm]
    subject=node;label=`${arm} · FANUC M-710iC/50E · ${job}`
    role=task;robot=true;lane=arm
    break
   }
   if(truck){
    lane=truck;subject=node
    const code='AP'+lane.slice(1)
    robot=chain.some(p=>p.name==='AGIBOT_G2_OmniPicker')
    label=(robot?'AGIBOT G2 OmniPicker':'Apilador A01')+' · '+code
    role=`El G2 conduce el apilador para retirar el palé lleno de ${lane} y reponer otro vacío.`
    break
   }
   const pallet=id.match(/^(Carga|Reserva|Puerta_vertical)_(R0[23])$/)
   if(pallet){
    subject=node;lane=pallet[2]
    label=({Carga:'Palé de cajas',Reserva:'Reserva de palés',Puerta_vertical:'Puerta de seguridad'})[pallet[1]]+' · '+lane
    break
   }
   if(Object.hasOwn(equipment,id)){
    subject=node;[label,role,phase]=equipment[id]
    robot=id==='Cobot_Addverb_Syncro10'||id.startsWith('MiR_')
    if(chain.some(p=>/^Terminal_/.test(p.name)))label='HMI · '+label
    break
   }
  }
  if(lane){
   const vehicle=doc.logistics?.at(frame)?.trucks?.find(v=>v.station===lane)
   if(vehicle)role+=(role?' ':'')+`Fase programada de ${lane}: ${vehicle.phase}.`
  }
  if(phase){
   const state=phase==='strap'?doc.pack?.at(frame)?.strap:doc[phase]?.at(frame)
   if(state?.phase)role+=' Fase programada: '+state.phase+'.'
  }
 }
 return {subject,path,label,role,robot}
}

// Only model geometry participates. Editor gizmos, selection outlines, fake
// shadows and the rest of the application are absent from this ray query.
function scan(camera,scene,doc,frame,walking,software,trialRoot){
 camera.updateWorldMatrix(true,false)
 const forward=camera.getWorldDirection(new Vector3())
 const origin=camera.getWorldPosition(new Vector3()),sphere=new Sphere()
 const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 const meshes=[],links=[],ray=new Raycaster(),point=new Vector2()
 ray.layers.mask=camera.layers.mask
 function shown(mat,o){
  return mat&&mat.visible!==false&&(!mat.transparent||mat.opacity>=(software ? .21 : .045)||o.userData.flexible)
 }
 const shell=walking&&scene?.children?.find(o=>o.name.startsWith('Recorrido ·'))
 const roots=[doc.root||scene,trialRoot,shell].filter(Boolean)
 let triangles=0
 for(const root of new Set(roots)){
  root.updateWorldMatrix(true,true)
  root.traverseVisible(o=>{
   if(doc.factory&&/^(J[1-6]_link|L[1-6])$/.test(o.name)&&o.parent?.userData.articulation){
    const target=o.getWorldPosition(new Vector3()).project(camera)
    if(Math.abs(target.x)<.72&&Math.abs(target.y)<.78&&Math.abs(target.z)<=1)links.push(target)
   }
   if(!o.isMesh||!o.geometry?.attributes.position||!camera.layers.test(o.layers))return
   if(o.frustumCulled&&!frustum.intersectsObject(o))return
   if(Array.isArray(o.material)?!o.material.some(m=>shown(m,o)):!shown(o.material,o))return
   // Lower bound on depth along the view axis. Test the nearer surfaces
   // first and stop as soon as the remaining meshes are behind the hit.
   let depth=-Infinity
   const bound='boundingSphere' in o?o.boundingSphere:o.geometry.boundingSphere
   if(bound){
    sphere.copy(bound).applyMatrix4(o.matrixWorld)
    depth=sphere.center.sub(origin).dot(forward)-sphere.radius
   }
   meshes.push({o,depth})
   triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3
  })
 }
 meshes.sort((a,b)=>a.depth-b.depth)
 const seen=new Map(),intersections=[]
 function sample(x,y){
  ray.setFromCamera(point.set(x,y),camera)
  const cosine=forward.dot(ray.ray.direction)
  ray.near=camera.near/cosine;ray.far=camera.far/cosine
  let hit
  for(const {o,depth} of meshes){
   if(depth>ray.far*cosine)break
   intersections.length=0
   o.raycast(ray,intersections)
   for(const h of intersections){
    if(hit&&hit.distance<=h.distance)continue
    const m=h.object.material
    if(Array.isArray(m)&&!shown(m[h.face?.materialIndex||0],h.object))continue
    hit=h;ray.far=h.distance
   }
  }
  if(!hit)return
  const info=identify(hit.object,doc,frame)
  const candidate={...info,x,y,d:hit.distance,r:Math.hypot(x,y)}
  const other=seen.get(info.subject)
  if(!other||candidate.r<other.r)seen.set(info.subject,candidate)
  return candidate
 }
 const center=sample(0,0)
 // A few peripheral samples put objects adjacent to the reticle in context.
 // A large imported single mesh should not cause dozens of full scans.
 if(triangles<1800000&&meshes.length){
  for(const [x,y] of [[-.12,0],[.12,0],[0,.12],[0,-.12],[-.25,.25],[.25,.25],[-.25,-.25],[.25,-.25]])sample(x,y)
  // The lens can look straight through a robot's elbow at a carton behind
  // it. Confirm the projected joints against the first *visible* surface.
  const tried=[]
  for(const target of links.sort((a,b)=>a.x*a.x+a.y*a.y-b.x*b.x-b.y*b.y)){
   if(tried.some(p=>Math.hypot(p.x-target.x,p.y-target.y)<.045))continue
   tried.push(target);sample(target.x,target.y)
   if(tried.length===6)break
  }
 }
 const nearby=[...seen.values()].filter(o=>o!==center).sort((a,b)=>Number(b.robot)-Number(a.robot)||a.r-b.r||a.d-b.d)
 return {center,nearby,forward}
}

export function inspectView({camera,scene,doc={},frame=0,selected,walking=false,software=false,trialRoot}={}){
 const label=walking?'Paseo en primera persona':'Vista 3D'
 if(!camera?.isPerspectiveCamera&&!camera?.isOrthographicCamera)return {label,description:'Cámara no disponible.'}
 const scale=doc.unit>0?doc.unit:1
 const {center,nearby,forward}=scan(camera,scene,doc,frame,walking,software,trialRoot)
 const position=camera.getWorldPosition(new Vector3())
 const lines=[`${walking?'Primera persona':'Editor 3D'} · ${clean(doc.name)||'Escena'} · fotograma ${+frame.toFixed(2)}. Cámara XYZ en m [${vector(position,scale)}], dirección [${vector(forward)}], eje vertical ${clean(doc.axis)||camera.up.toArray().join(',')}.`]
 function describe(where,hit){
  lines.push(`${where}: ${hit.label} a ${(hit.d*scale).toFixed(2)} m. ${hit.role?hit.role+' ':''}Ruta ${hit.path}`)
 }
 if(center)describe('En la mira',center)
 else lines.push('La mira no intersecta ninguna malla visible.')
 if(selected&&!walking)lines.push(`Selección del editor (independiente de la mira): ${name(selected)} · ${clean('/'+ancestry(selected,doc.root).map(o=>o.name).join('/'),180)}.`)
 const foreground=!center?.robot&&(nearby.find(o=>o.robot&&o.r<.42&&(!center||o.d<center.d*.93))||
  nearby.find(o=>o.role&&o.r<.2&&center&&o.d<center.d*.6))
 for(const o of nearby.slice(0,4)){
  const side=Math.abs(o.x)>.1?(o.x<0?'izquierda':'derecha'):'centro'
  const vertical=Math.abs(o.y)>.1?(o.y<0?', abajo':', arriba'):''
  const where=foreground===o?(o.robot?'Robot en primer plano':'Equipo en primer plano'):'También visible'
  describe(where+` (${side}${vertical})`,o)
 }
 const focus=foreground||center||nearby.find(o=>o.r<.18)
 return {label:focus?.label||label,description:lines.join('\n').slice(0,1900)}
}
