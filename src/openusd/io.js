import * as T from 'three'
import {buildUSDScene} from '@openusd-wasm/three-loader'
import {unzipSync,strFromU8} from 'fflate'
import {readLight} from '../rendering/lighting.js'
import {installCurtain} from '../physics/curtain.js'
import {readSoft} from '../physics/soft/config.js'
import {isTool,lookupTool} from '../catalog/effectors.js'
import {tankOptics} from '../physics/fluids/water-optics.js'
import {installCables} from '../robots/cables.js'
import {boxFields,conveyorFields,restoreBox,restoreConveyor} from '../factory/logistics/conveyor.js'
import {generate,packageUSD,stageParts} from './write.js'
import {projectArchive} from './stage-archive.js'
import {texturePaths} from '../rendering/surfaces.js'
import {restoreObjectSettings} from './object-settings.js'
export const canNative=()=>globalThis.crossOriginIsolated===true&&typeof SharedArrayBuffer!=='undefined'
const usd=/\.usd[ac]?$/i
let toolWorker,toolIdle,toolQueue=Promise.resolve()
function native(data){
 return new Promise((resolve,reject)=>{
  const tool=data.op==='tool'
  if(tool)clearTimeout(toolIdle)
  const w=tool&&toolWorker||new Worker(new URL('./usd-worker.js',import.meta.url),{type:'module'})
  const terminate=()=>{if(w===toolWorker)toolWorker=null;w.terminate()}
  const done=ok=>{
   clearTimeout(timer)
   if(tool&&ok){
    toolWorker=w
    toolIdle=setTimeout(terminate,15000)
    toolIdle.unref?.()
   }else terminate()
  }
  const timer=setTimeout(()=>{done();reject(Error('Se agotó el tiempo de carga de OpenUSD.'))},120000)
  w.onerror=e=>{done();reject(Error(e.message||'Error de inicialización de OpenUSD.'))}
  w.onmessage=({data})=>{done(!data.error);data.error?reject(Error(data.error)):resolve(data.result)}
  w.postMessage({...data,files:Object.fromEntries(Object.entries(data.files).map(([k,v])=>[k,/\.usd[acz]?$/i.test(k)?v:null]))})
 })
}
function pathOk(k){
 return k&&k.length<2048&&!k.startsWith('/')&&!k.includes('\\')&&!k.includes('\0')&&!k.split('/').some(s=>['..','__proto__','constructor','prototype'].includes(s))
}
export async function collectDrop(dt){
 const result=[],files=[...dt.files]
 const entries=[...dt.items].map(i=>i.webkitGetAsEntry?.()).filter(Boolean)
 if(!entries.length)return files
 async function walk(e){
  if(e.isFile){
   const f=await new Promise((ok,no)=>e.file(ok,no))
   f.relativePath=e.fullPath.slice(1);result.push(f)
  }else if(e.isDirectory){
   const r=e.createReader()
   for(;;){
    const chunk=await new Promise((ok,no)=>r.readEntries(ok,no))
    if(!chunk.length)break
    for(const c of chunk)await walk(c)
   }
  }
 }
 for(const e of entries)await walk(e)
 return result
}
function unpack(source){
 let {files,path}=source
 if(!files[path]||!Object.keys(files).every(pathOk))throw Error('Ruta de archivo no válida.')
 if(/\.usdz$/i.test(path)){
  let total=0
  files=unzipSync(files[path],{filter:f=>{
   if(f.name.endsWith('/'))return false
   if(!pathOk(f.name)||(total+=f.originalSize)>1024*1024*1024)throw Error('El paquete contiene una ruta no válida o supera 1 GiB descomprimido.')
   return true
  }})
  path=Object.keys(files).find(k=>usd.test(k))
  if(!path)throw Error('El paquete USDZ no contiene una capa raíz.')
 }
 return {files,path}
}
function body(mode='fixed',mass=1){return {mode,shape:'box',mass:mass>0?mass:1,friction:.5,bounce:.05}}
function restoreMarkers(o,softBody,station,cell,tool){
 const u=o.userData
 if(u.kind!=='Xform')return
 const soft=readSoft(softBody)
 if(soft){u.softBody=soft;u.softOriginal=JSON.stringify(soft)}
 if(station===true){u.aiStation={version:1};u.stationOriginal=true}
 if(['mezcla','formas','color'].includes(cell)){u.pandaCell={mode:cell};u.pandaOriginal=cell}
 if(isTool(tool)){
  if(u.aiStation&&!['pad4','pad6'].includes(tool)&&!lookupTool(tool)||u.pandaCell&&tool.startsWith('pad'))return
  u.endTool=u.originalEndTool=tool
 }
}
function joint(j,lookup){
 const rotation=a=>a&&[a[1],a[2],a[3],a[0]]
 return {a:lookup(j.body0)?.uuid||'',b:lookup(j.body1)?.uuid||'',type:j.jointType,enabled:j.enabled!==false,axis:j.axis||'X',min:Number.isFinite(j.lowerLimit)?j.lowerLimit:-180,max:Number.isFinite(j.upperLimit)?j.upperLimit:180,pos0:j.localPos0||[0,0,0],pos1:j.localPos1||[0,0,0],rot0:rotation(j.localRot0),rot1:rotation(j.localRot1),drive:!!j.drive,target:j.drive?.targetPosition??0,stiffness:j.drive?.stiffness,damping:j.drive?.damping,contact:!!j.collisionEnabled,
  targetVelocity:j.drive?.targetVelocity,maxForce:j.drive?.maxForce,driveType:j.drive?.type}
}
// Compare edited fields against authored data, including colliders that were
// disabled on import. Do not mask weaker USD layers with the viewer defaults.
function originalPhysics(o){
 const u=o.userData
 if(!u.orig)return
 if(u.body||u.apis?.includes('PhysicsRigidBodyAPI'))u.bodyOriginal=structuredClone(u.body??null)
 if(u.joint)u.jointOriginal=structuredClone(u.joint)
 if(u.apis?.includes('PhysicsCollisionAPI'))u.collisionOriginal??=true
}
const textureFiles=/\.(jpg|jpeg|png|webp|avif|bmp)$/i
function restoreLiquid(data,obj,warnings){
 if(!data.liquidTracks?.length)return
 const byPath=new Map(data.elements.map(e=>[e.path,e.geometry.pointIndices]))
 const tracks=[]
 for(const {path,frames,samples,stride} of data.liquidTracks){
  const o=obj(path),g=o?.geometry,ids=byPath.get(path)
  if(!o?.isMesh||o.isSkinnedMesh||!ids?.length||ids.length!==g.attributes.position.count||
     ids.some(i=>i<0||i>=stride/3)){
   warnings.push('Agua estática en '+path+' · índices incompatibles')
   continue
  }
  // Easy Twin writes vertex UVs and a constant topology. Restore the authored
  // point indices to share normals across the liquid's moving surface.
  const uv=g.attributes.uv
  if(uv){
   const mapped=new T.BufferAttribute(new Float32Array(stride/3*2),2)
   for(let i=0;i<ids.length;i++)mapped.setXY(ids[i],uv.getX(i),uv.getY(i))
   g.setAttribute('uv',mapped)
  }
  const pos=new T.BufferAttribute(new Float32Array(stride),3).setUsage(T.DynamicDrawUsage)
  g.setIndex(Array.from(ids));g.setAttribute('position',pos);g.deleteAttribute('normal')
  o.userData.liquid=true
  tracks.push({o,g,pos,frames,samples,stride})
 }
 if(!tracks.length)return
 const layer=n=>tracks.find(t=>t.o.name===n&&t.o.parent?.name==='Cuba_de_agua')?.o
 const surface=layer('Superficie_libre'),wall=layer('Agua_62L')
 let optical
 if(surface&&wall&&surface.parent===wall.parent){
  for(const [o,index] of [[surface,4],[wall,3]]){
   o.renderOrder=index
   o.material=o.material.clone()
   o.material.depthWrite=false;o.material.transparent=true
  }
  optical=tankOptics(wall,surface)
 }
 function setFrame(frame){
  if(!Number.isFinite(frame))return
  for(const t of tracks){
   const {g,pos,frames,samples,stride}=t
   const f=Math.min(frames.at(-1),Math.max(frames[0],frame))
   if(t.last===f)continue
   t.last=f
   let lo=0,hi=frames.length-1
   while(lo<hi){const mid=(lo+hi)>>1;if(frames[mid]<f)lo=mid+1;else hi=mid}
   const b=lo*stride,a=b-stride
   if(frames[lo]===f)pos.array.set(samples.subarray(b,b+stride))
   else{
    const mix=(f-frames[lo-1])/(frames[lo]-frames[lo-1])
    for(let i=0;i<stride;i++)pos.array[i]=samples[a+i]+mix*(samples[b+i]-samples[a+i])
   }
   pos.needsUpdate=true
   g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
  }
  if(optical){const b=surface.geometry.boundingBox;optical(frame%240,(b.max.z-b.min.z)*3.12)}
 }
 setFrame(data.stage.startTimeCode??0)
 return {meshes:tracks.map(t=>t.o),setFrame}
}
export function nativeScene(data,source,variants){
 const {files,path}=source,urls=new Map(),warnings=data.missing.map(n=>'Falta la dependencia '+n)
 const tex=Object.keys(files).filter(n=>textureFiles.test(n))
 function textureResolver(a){
  const k=[a.resolvedPath,a.path].filter(Boolean).map(x=>x.replace('/tmp/axis/','').replace(/^\.\//,''))
  const n=tex.find(t=>k.includes(t))||tex.find(t=>k.some(u=>t.endsWith('/'+u)))||tex.find(t=>k.some(u=>t.split('/').pop()===u.split('/').pop()))
  if(!n){warnings.push('Textura no encontrada: '+k.at(-1));return 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAEALAAAAAABAAEAAAIBTAA7'}
  if(!urls.has(n))urls.set(n,URL.createObjectURL(new Blob([files[n]])))
  return urls.get(n)
 }
 const {scene:root,index}=buildUSDScene(data,{convertZUp:false,loadLights:false,loadTextures:typeof document!=='undefined',textureResolver,sourcePath:path})
 const obj=key=>index.objectsByPath.get(key)
 for(const p of data.view.prims){
  const o=obj(p.path)
  o.userData={orig:p.path,kind:p.typeName||'Xform',label:p.label,apis:p.apis}
  restoreMarkers(o,p.softBody,p.aiStation,p.pandaCell,p.endTool)
  const light=index.lightsByPath.get(p.path)
  if(light){
   o.userData.light=readLight(light)
   if(['disk','cylinder'].includes(light.kind))warnings.push('Luz de disco o tubo aproximada por un área rectangular en el visor.')
   if(light.kind==='dome'&&light.shape.textureFile&&!Object.keys(files).some(f=>f.split('/').pop()===light.shape.textureFile.path.split('/').pop()))warnings.push('Mapa de entorno no encontrado en '+p.path)
  }
  if(/^(collisions?|collision_meshes)$/i.test(o.name)&&o.parent?.children.some(c=>/^visuals?$/i.test(c.name)))o.visible=false
  if(o.isMesh){
   const mat=index.meshesByPath.get(p.path).material
   if(mat&&!Array.isArray(o.material))o.material.name=mat.split('/').pop()
  }
  if(p.resetsXformStack)warnings.push('Transformación independiente: '+p.path)
 }
 const ph=data.physics,disabledBodies=new Set()
 for(const b of ph.rigidBodies){
  const o=obj(b.path)
  if(o){o.userData.body=body(!b.enabled?'fixed':b.kinematicEnabled?'kinematic':'dynamic',b.mass?.mass)
   if(b.velocity)o.userData.body.velocity=b.velocity
   if(!b.enabled)disabledBodies.add(o)}
 }
 for(const j of data.joints){
  const o=obj(j.path)
  if(o)o.userData.joint=joint(j,obj)
  for(const a of [j.body0,j.body1])if(obj(a))obj(a).userData.body??=body()
  if(!['revolute','prismatic','fixed','spherical'].includes(j.jointType))warnings.push('Articulación sin simulación exacta: '+j.name)
 }
 // Restore the deck before assigning individual child mesh colliders so an
 // assembly keeps one fitted transport surface across USD round trips.
 for(const p of data.view.prims){
  if(p.conveyor)restoreConveyor({root,axis:data.stage.upAxis},obj(p.path),p.conveyor,warnings)
  else if(p.collision)restoreBox(obj(p.path),p.collision,warnings)
 }
 for(const c of ph.colliders){
  const collider=obj(c.path)
  if(collider)collider.userData.collisionOriginal={enabled:c.enabled,material:c.material}
  const o=obj(c.bodyPath||c.path)
  if(!c.enabled||!o)continue
  let a=o.parent
  while(a&&!a.userData.body)a=a.parent
  const owner=o.userData.body?o:(a||o)
  disabledBodies.delete(owner)
  const b=owner.userData.body??=body()
  if(!owner.userData.conveyor)b.shape=c.approximation==='boundingSphere'?'ball':c.approximation==='convexHull'?'hull':'box'
  const mat=ph.materials.find(m=>m.path===c.material)
  if(mat){b.bounce=mat.restitution??.05;b.friction=mat.dynamicFriction??.5}
 }
 for(const p of data.view.prims){
  const o=obj(p.path)
  if(disabledBodies.has(o))delete o.userData.body
  restoreObjectSettings(o,p)
  originalPhysics(o)
  if(['Shader','Material','GeomSubset','NodeGraph'].includes(p.typeName))o.removeFromParent()
  if(o.userData.body&&o.children.some(c=>c.name.startsWith('Malla_')))o.userData.part=true
 }
 for(const o of [...root.children])if(!o.children.length&&o.name.startsWith('AxisLooks'))o.removeFromParent()
 const st=data.stage
 warnings.push(...(data.liquidWarnings||[]))
 const liquid=restoreLiquid(data,obj,warnings)
 const cables=data.view.prims.some(p=>p.name==='Manguera_protectora')?installCables(root,{reuse:true}):undefined
 const gate=data.view.prims.find(p=>p.name==='Cortina_flexible'&&p.curtain)
 let curtain
 if(gate){
  try{curtain=installCurtain(root);curtain.configure(JSON.parse(gate.curtain))}
  catch{warnings.push('No se pudo restaurar el ajuste de material flexible.')}
 }
 return {root,cables,curtain,liquid,reserved:data.view.prims.filter(o=>!o.parentPath).map(o=>o.name),dp:st.defaultPrim?.slice(1),engine:'OpenUSD · WASM',layers:data.layers,axis:st.upAxis,unit:data.unit,physicsScene:ph.scenes[0]?.path,gravity:ph.scenes[0]?.gravityMagnitude??undefined,start:st.startTimeCode,end:st.endTimeCode,fps:st.timeCodesPerSecond,warnings:[...new Set(warnings)],variants:data.variants,urls,stageMetadata:data.stageMetadata}
}
async function basicScene(source){
 const {USDAParser}=await import('three/addons/loaders/usd/USDAParser.js')
 const {USDCParser}=await import('three/addons/loaders/usd/USDCParser.js')
 const {USDComposer}=await import('three/addons/loaders/usd/USDComposer.js')
 const assets=Object.create(null),texts={},warnings=['Modo de compatibilidad. Verifica referencias, materiales y propiedades físicas antes de exportar.']
 const {files,path}=source
 for(const [name,v] of Object.entries(files)){
  if(textureFiles.test(name)){assets[name]=v;continue}
  if(!usd.test(name))continue
  try{
   if(strFromU8(v.slice(0,8))==='PXR-USDC')assets[name]=new USDCParser().parseData(v.buffer.slice(v.byteOffset,v.byteOffset+v.byteLength))
   else{
    const txt=texts[name]=strFromU8(v)
    if(!txt.trimStart().startsWith('#usda'))throw Error('El archivo no contiene una cabecera USDA o USDC válida.')
    // THREE treats "custom" as the type and prefixes the property name with
    // "int"/"string". Keep these paths identical to USDC for layer overrides.
    const compatible=txt.replace(/^(\s*)over\s+"/gm,'$1def "')
     .replace(/^([ \t]*)custom[ \t]+(?=(?:string[ \t]+easyTwin:(?:softBody|pandaCell|endTool|deformable|medium|robotFlow|robotPath)|int[ \t]+easyTwin:fanucStation)[ \t]*=)/gm,'$1')
     // Preserve deactivation metadata that THREE otherwise drops from overs.
     .replace(/^([ \t]*)active([ \t]*=[ \t]*(?:true|false)\b)/gm,'$1bool _axisMetadata:active$2')
    assets[name]=new USDAParser().parseData(compatible)
   }
  }catch(e){if(name===path)throw e;warnings.push('No se pudo interpretar '+name)}
 }
 const seen=new Set(),specsByPath=Object.create(null)
 function merge(k){
  if(seen.has(k)||!assets[k])return
  seen.add(k)
  const sub=texts[k]?.match(/subLayers\s*=\s*\[([^\]]*)\]/)?.[1]||''
  for(const [,n] of [...sub.matchAll(/@([^@]+)@/g)].reverse())merge(n.replace(/^\.\//,''))
  for(const [p,s] of Object.entries(assets[k].specsByPath)){
   const old=specsByPath[p]?.fields,fields={...old,...s.fields}
   if(old?.typeName&&!s.fields.typeName)fields.typeName=old.typeName
   specsByPath[p]={...s,fields}
  }
 }
 merge(path)
 const composer=new USDComposer()
 const root=composer.compose({specsByPath},assets,{},path.substring(0,path.lastIndexOf('/')+1))
 root.rotation.set(0,0,0);root.scale.setScalar(1)
 const info=specsByPath['/']?.fields||{},index=new Map(),disabledBodies=new Set()
 function mark(o,p){
  for(const c of [...o.children]){
   const k=p+'/'+c.name
   const sp=specsByPath[k]?.fields||{}
   const active=specsByPath[k+'._axisMetadata:active']?.fields.default??sp.active
   if(active===false||active==='false'){o.remove(c);continue}
   if(c.isBone)continue
   c.userData={orig:k,kind:sp.typeName||'Xform'}
   index.set(k,c);mark(c,k)
  }
 }
 mark(root,'')
 for(const [p,o] of index){
  const meta=specsByPath[p]?.fields
  const get=n=>specsByPath[p+'.'+n]?.fields?.default
  restoreMarkers(o,get('easyTwin:softBody'),get('easyTwin:fanucStation')===1,get('easyTwin:pandaCell'),get('easyTwin:endTool'))
  // USDComposer ignores application-suffixed static matrix ops. Without
  // this, a saved load, its belt and every stop all reopen at the origin.
  const order=meta?.xformOpOrder??get('xformOpOrder')
  if(order?.length===1&&order[0]==='xformOp:transform:axis'){
   const matrix=get(order[0])
   if(matrix?.length===16&&Array.isArray(matrix)&&matrix.every(Number.isFinite))
    o.matrix.fromArray(matrix).decompose(o.position,o.quaternion,o.scale)
  }
  const api=JSON.stringify(meta?.apiSchemas||get('apiSchemas')||'')
  o.userData.apis=api.match(/[A-Za-z0-9_]+API(?::[A-Za-z0-9_]+)?/g)||[]
  const flag=name=>{const v=get(name);return v==='true'?true:v==='false'?false:v}
  const rigid=flag('physics:rigidBodyEnabled'),collision=flag('physics:collisionEnabled')
  if(api.includes('PhysicsRigidBodyAPI')||get('physics:mass')!=null||rigid===true)
   o.userData.body=body(rigid===false?'fixed':flag('physics:kinematicEnabled')===true?'kinematic':'dynamic',get('physics:mass'))
  if(rigid===false)disabledBodies.add(o)
  if(api.includes('PhysicsCollisionAPI')||collision!=null){
   const material=specsByPath[p+'.material:binding:physics']?.fields?.targetPaths?.[0]
   o.userData.collisionOriginal={enabled:collision!==false,material}
   if(collision!==false){
    let a=o
    while(a&&!a.userData.body)a=a.parent
    disabledBodies.delete(a||o)
    const b=(a||o).userData.body??=body()
    const shape=get('physics:approximation')
    if(shape)b.shape=shape==='boundingSphere'?'ball':shape==='convexHull'?'hull':'box'
    if(material){
     // Material edits may override restitution only and inherit friction
     // from an internal reference to the source stage's physics material.
     const value=name=>{
      let path=material
      const visited=new Set()
      while(path&&!visited.has(path)){
       visited.add(path)
       const n=specsByPath[path+'.physics:'+name]?.fields?.default
       if(n!=null)return n
       const ref=specsByPath[path]?.fields.references?.[0]
       path=typeof ref==='string'?ref.match(/^<(\/[^>]+)>$/)?.[1]:undefined
      }
     }
     if(Number.isFinite(value('dynamicFriction')))b.friction=value('dynamicFriction')
     if(Number.isFinite(value('restitution')))b.bounce=value('restitution')
    }
   }
  }
  const field=(n,type)=>{
   const key='axis:'+n
   const raw=get(type+' '+key)??get(key)
   // The fallback USDC parser leaves compact double3 vectors as a packed
   // integer. Each component of such a vector is one signed byte.
   if(type==='double3'&&Number.isInteger(raw)&&specsByPath[p+'.'+key]?.fields.typeName==='double3')
    return [raw<<24>>24,raw<<16>>24,raw<<8>>24]
   return raw
  }
  const enabled=field('conveyor:enabled','bool')
  if(enabled!=null&&enabled!=='None'){
   const raw=Object.fromEntries(Object.entries(conveyorFields).map(([k,type])=>[k,field('conveyor:'+k,type)]))
   restoreConveyor({root,axis:info.upAxis||'Y'},o,raw,warnings)
  }else if(field('collision:half','double3')!=null){
   const raw=Object.fromEntries(Object.entries(boxFields).map(([k,type])=>[k,field('collision:'+k,type)]))
   restoreBox(o,raw,warnings)
  }
  if(get('visibility')==='invisible')o.visible=false
  if(meta?.typeName?.endsWith('Joint')){
   const prop=i=>specsByPath[p+'.physics:body'+i]?.fields?.targetPaths?.[0]
   const jointType=meta.typeName.replace('Physics','').replace('Joint','').toLowerCase()
   const dof=jointType==='prismatic'?'linear':'angular'
   const drive=Object.fromEntries(['type','targetPosition','targetVelocity','stiffness','damping','maxForce'].map(n=>[n,get('drive:'+dof+':physics:'+n)]))
   o.userData.joint=joint({jointType,body0:prop(0),body1:prop(1),axis:get('physics:axis'),localPos0:get('physics:localPos0'),localPos1:get('physics:localPos1'),localRot0:get('physics:localRot0'),localRot1:get('physics:localRot1'),lowerLimit:get('physics:lowerLimit'),upperLimit:get('physics:upperLimit'),enabled:get('physics:jointEnabled'),collisionEnabled:get('physics:collisionEnabled'),
    drive:api.includes('PhysicsDriveAPI:'+dof)||Object.values(drive).some(v=>v!=null)?drive:null},x=>index.get(x))
  }
  restoreObjectSettings(o,{deformable:get('easyTwin:deformable'),medium:get('easyTwin:medium'),robotFlow:get('easyTwin:robotFlow'),robotPath:get('easyTwin:robotPath')})
 }
 for(const o of index.values()){
  if(disabledBodies.has(o))delete o.userData.body
  originalPhysics(o)
 }
 return {root,axis:info.upAxis||'Y',unit:info.metersPerUnit||.01,dp:info.defaultPrim,start:info.startTimeCode||0,end:info.endTimeCode||0,fps:info.timeCodesPerSecond||24,engine:'USD · Compatible',warnings,layers:[...seen],stageMetadata:info}
}
// Reuse a single WASM runtime across catalog selections. Opening another
// project or exporting a stage always gets its own, separate worker.
export function readUSDTool(input){
 const result=toolQueue.then(()=>native({...unpack(input),op:'tool'}))
 // Preserve ordering without retaining the last result's geometry buffers.
 toolQueue=result.then(()=>{},()=>{})
 return result
}
export async function readStage(input,variants){
 const source=unpack(input)
 let doc
 if(canNative()){
  const data=await native({...source,variants})
  doc=nativeScene(data,source,variants)
 }else doc=await basicScene(source)
 doc.name=input.path.split('/').pop();doc.source=source
 if(!doc.root.children.length&&!canNative())throw Error('No se encontraron prims legibles. Comprueba el formato o usa el servidor local con OpenUSD.')
 if(!(doc.end>doc.start))doc.end=doc.start+Math.max(240,...doc.root.animations.map(a=>a.duration*doc.fps))
 if(!(doc.gravity>=0&&doc.gravity<1e10))doc.gravity=9.81/doc.unit
 doc.stageInitial={start:doc.start,end:doc.end,fps:doc.fps,axis:doc.axis,unit:doc.unit,dp:doc.dp}
 doc.root.traverse(o=>{o.userData.initial={p:o.position.toArray(),s:o.scale.toArray(),q:o.quaternion.toArray()}})
 return doc
}
function nameFor(doc){
 let path='Axis.usda';while(doc.source?.files[path])path='_'+path
 return path
}
export function filesFor(doc){
 const files={...doc.source?.files}
 doc.root.traverse(o=>{const l=o.userData.light;if(l?.newTexture&&doc.extraFiles?.[l.texture])files[l.texture]=doc.extraFiles[l.texture]})
 doc.root.traverse(o=>{
  const pkg=doc.packages?.get(o.userData.catalog?.path)
  if(!pkg)return
  for(const [key,data] of Object.entries(pkg.source.files))files[pkg.prefix+key]=data
 })
 return files
}
export async function plainStage(doc){
 if(!doc.source&&!doc.packages?.size||!canNative())return generate(doc,false)
 const path=nameFor(doc)
 return native({op:'flat',path,files:{...filesFor(doc),[path]:generate(doc)}})
}
export async function writeStage(doc,fmt,onProgress){
 const path=nameFor(doc)
 if(fmt==='usda')return plainStage(doc)
 const isaac=fmt==='isaac'
 const text=isaac?null:generate(doc,undefined,fmt==='usdz'&&doc.factory)
 if(fmt==='layer')return text
 if(isaac||fmt==='usdz'){
  const files=filesFor(doc)
  if(doc.factory)await Promise.all(texturePaths(doc.root).map(async name=>{
   const r=await fetch('./'+name)
   if(!r.ok)throw Error('Falta el mapa de material '+name)
   files[name]=new Uint8Array(await r.arrayBuffer())
  }))
  // An unpacked project allows Kit to resolve relative layers and non-USDZ
  // assets such as MDL. Keep the source files unmodified next to the overlay.
  if(isaac){
   const names=new Set(Object.keys(files).map(n=>n.toLowerCase()))
   let entry='EasyTwin.usda'
   for(let i=1;names.has(entry.toLowerCase());i++)entry='EasyTwin_'+i+'.usda'
   for(const name of Object.keys(files))if(!pathOk(name))throw Error('Ruta de dependencia no válida.')
   const cameras=doc.factory?(await import('./isaac-cameras.js')).cameraScope:null
   let credits=''
   if(doc.factory&&!doc.source){
    const r=await fetch('./simready.txt')
    if(!r.ok)throw Error('No se pudieron leer los créditos de la fábrica.')
    credits=await r.text()
   }
   const parts=stageParts(doc,undefined,!!doc.factory,{dynamicArticulations:!!doc.factory,cameras,credits})
   return projectArchive(entry,parts,files,onProgress)
  }
  return packageUSD(path,text,files)
 }
 return native({op:'binary',path,files:{...filesFor(doc),[path]:text}})
}
export function download(data,name){
 const link=document.createElement('a');link.download=name;link.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:'application/octet-stream'}))
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
