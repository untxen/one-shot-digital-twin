import * as T from 'three'
import {applyVacuum} from './vacuum-head.js'
import {lookupTool} from '../catalog/effectors.js'
import {isR03Candidate} from './r03-compat.js'

const tr=(es,en)=>globalThis.document?.documentElement?.lang==='en'?en:es
const load=async()=>(await import('./station.js')).createStation()
const visible=o=>{
 for(let p=o;p;p=p.parent)if(!p.visible)return false
 return true
}

// The planner's link lengths and clearance margins are specified in metres.
// Check the complete transform, including imported parents, for scale or shear.
function metric(matrix,unit){
 const axes=[0,1,2].map(i=>new T.Vector3().setFromMatrixColumn(matrix,i).multiplyScalar(unit))
 const [x,y,z]=axes
 return matrix.determinant()>0&&axes.every(v=>Math.abs(v.lengthSq()-1)<1e-4)&&
  Math.max(Math.abs(x.dot(y)),Math.abs(y.dot(z)),Math.abs(x.dot(z)))<1e-4
}

// Keep the orbit target when free. If it is on another machine try nearby
// floor positions against the visible scene and any generated components.
export function placeCell(marker,scene,view,clearance){
 const {unit}=scene,up=scene.axis.toLowerCase(),side=up==='z'?'y':'z'
 marker.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),view.up)
 marker.scale.setScalar(1/unit)
 marker.updateMatrix()
 const local=clearance.clone().applyMatrix4(marker.matrix),occupied=[]
 for(const root of [scene.root,view.aiRoot,view.pandaRoot,view.softRoot]){
  if(!root)continue
  root.updateMatrixWorld(true)
  root.traverseVisible(o=>{
   // The factory walls are batched into a single building-sized box.
   if(!o.isMesh||scene.factory&&o.parent?.name==='Estructura_acero')return
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   const box=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
   if(box.max[up]>local.min[up]&&box.min[up]<local.max[up])occupied.push(box)
  })
 }
 const bounds=new T.Box3(),step=.5/unit
 for(let ring=0;ring<=32;ring++){
  const n=Math.max(1,Math.ceil(2*Math.PI*ring))
  for(let i=0;i<n;i++){
   const angle=2*Math.PI*i/n,p=marker.position.copy(view.orbit.target)
   p[up]=0;p.x+=Math.cos(angle)*ring*step;p[side]+=Math.sin(angle)*ring*step
   bounds.copy(local).translate(p)
   if(scene.factory&&(bounds.min.x< -14.5||bounds.max.x>19.5||bounds.min.y< -9.5||bounds.max.y>9.5))continue
   if(!occupied.some(box=>bounds.intersectsBox(box)))return
  }
 }
 throw Error(tr('Centra la vista en una zona libre para añadir el robot.','Center the view on an open area to add the robot.'))
}

// Only the marker belongs to the editable stage. The generated station stays
// outside the object tree, the undo history and the factory's timeline.
export function mountStations({view,doc,objects,selected,add,blocked,notice,create=load}){
 const entries=new Map(),root=view.aiRoot=new T.Group()
 root.name='Physical_AI'
 view.scene.add(root)
 let adding=false,active=null
 const loading=()=>tr('Cargando la estación FANUC…','Loading the FANUC station…')
 const failed=()=>tr('No se pudo cargar la estación FANUC.','Could not load the FANUC station.')
 const changed=()=>tr('La escena ha cambiado. Vuelve a añadir el robot.','The scene changed. Add the robot again.')

 function sync(marker,entry){
  if(!entry.anchor)return
  const tool=marker.userData.endTool||'pad4'
  if(entry.tool!==tool){
   applyVacuum(entry.model.root.getObjectByName('R03_Descarga_FANUC_M710iC_50E'),lookupTool(tool)?'empty':tool)
   entry.tool=tool
   view.invalidate()
  }
  if(active===marker)return
  marker.updateWorldMatrix(true,false)
  const {anchor}=entry,shown=visible(marker)
  if(anchor.visible===shown&&anchor.matrix.equals(marker.matrixWorld))return
  anchor.visible=shown
  anchor.matrix.copy(marker.matrixWorld)
  anchor.updateMatrixWorld(true)
  view.invalidate()
 }
 function attach(marker,entry,model){
  const anchor=new T.Group()
  anchor.matrixAutoUpdate=false
  // The generated scene uses the original Line 07 coordinates in metres.
  model.root.position.set(-11.92,1.62,0)
  view.surfaces?.bind(model.root)
  anchor.add(model.root)
  root.add(anchor)
  view.selectionProxy?.set(marker,anchor)
  entry.anchor=anchor;entry.model=model
  sync(marker,entry)
  anchor.updateMatrixWorld(true)
  view.invalidate()
 }
 function remove(marker){
  const entry=entries.get(marker)
  entries.delete(marker)
  view.selectionProxy?.delete(marker)
  entry.anchor?.removeFromParent()
  entry.model?.dispose()
  view.invalidate()
 }
 function restore(marker){
  const entry={}
  entries.set(marker,entry)
  entry.pending=create().then(model=>{
   // Undo, deletion or a scene change may have overtaken the asset load.
   if(entries.get(marker)!==entry)return model.dispose()
   attach(marker,entry,model)
  }).catch(()=>{
   if(entries.get(marker)!==entry)return
   entry.failed=true
   notice(failed())
  })
 }
 function refresh(){
  const map=objects()
  for(const marker of entries.keys()){
   if(map.get(marker.uuid)!==marker||!marker.userData.aiStation)remove(marker)
  }
  for(const marker of map.values()){
   if(!marker.userData.aiStation)continue
   const entry=entries.get(marker)
   if(entry)sync(marker,entry)
   else restore(marker)
  }
 }
 function reset(){
  active=null
  for(const marker of entries.keys())remove(marker)
 }
 function tick(dt){
  for(const [marker,entry] of entries)sync(marker,entry)
  if(active&&entries.get(active)?.model?.cables?.step(dt))view.invalidate()
 }
 async function insert(signal){
  signal?.throwIfAborted()
  if(adding)throw Error(loading())
  const scene=doc(),marker=new T.Group()
  marker.name='FANUC_R03'
  marker.userData.aiStation={version:1}
  adding=true
  try{
   const clearance=new T.Box3(new T.Vector3(-2.85,-1.05,.045),new T.Vector3(1.45,2.55,3.8))
   placeCell(marker,scene,view,clearance)
   const model=await create()
   if(signal?.aborted||scene!==doc()||blocked()){
    model.dispose()
    signal?.throwIfAborted()
    throw Error(changed())
   }
   const entry={}
   entries.set(marker,entry)
   try{
    attach(marker,entry,model)
    add(marker)
   }catch(e){remove(marker);throw e}
   return marker
  }finally{adding=false}
 }
 function owner(){
  const marker=selected()
  if(marker?.userData.aiStation)return marker
  if(isR03Candidate(doc(),marker))return null
  if(!doc().factory&&entries.size===1)return entries.keys().next().value
  return null
 }
 async function ready(signal){
  const marker=owner()
  if(!marker)return
  if(entries.get(marker)?.failed)restore(marker)
  await entries.get(marker)?.pending
  signal?.throwIfAborted()
  if(marker!==owner()||!entries.has(marker))throw Error(changed())
  if(entries.get(marker).failed)throw Error(failed())
 }
 function acquire(){
  const marker=owner()
  if(!marker){
   if(doc().factory||isR03Candidate(doc(),selected()))return null
   throw Error(tr('Selecciona una estación o añade un robot con IA.','Select a station or add an AI robot.'))
  }
  const entry=entries.get(marker)
  if(!entry?.model)throw Error(entry?.failed?failed():loading())
  if(lookupTool(marker.userData.endTool))throw Error(tr('R03 necesita el cabezal de ventosas calibrado para cuRobo.','R03 needs the suction head calibrated for cuRobo.'))
  sync(marker,entry)
  if(!entry.anchor.visible)throw Error(tr('Muestra la estación FANUC primero.','Show the FANUC station first.'))
  if(!metric(entry.anchor.matrix,doc().unit))throw Error(tr('Restablece la escala original de la estación FANUC y de sus grupos.','Restore the original scale of the FANUC station and its parent groups.'))
  active=marker
  const {root,cables}=entry.model
  return {marker,root,doc:{root,cables,station:true,axis:'Z',unit:1,factory:true},release(){active=null}}
 }
 function pick(){
  if(!entries.size||view.wiringOnly)return null
  let best=view.pickedFace?.distance??Infinity,selected=null
  for(const [marker,{anchor}] of entries){
   if(!anchor?.visible)continue
   const meshes=[]
   anchor.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
   const hit=view.ray.intersectObjects(meshes,false)[0]
   if(hit&&hit.distance<best){
    best=hit.distance;view.pickedFace=hit;selected=marker
   }
  }
  return selected
 }
 const wrist=marker=>entries.get(marker)?.model?.root.getObjectByName('J6_link')
 // A manual seek changes the wrist without acquiring a cuRobo session.
 const pathCables=marker=>entries.get(marker)?.model?.cables?.step(0)
 return {insert,refresh,reset,tick,pick,ready,acquire,wrist,pathCables,get active(){return active}}
}
