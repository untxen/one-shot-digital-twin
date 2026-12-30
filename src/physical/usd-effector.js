import {TextureLoader} from 'three'
import {unzipSync} from 'fflate'
import {buildUSDScene} from '@openusd-wasm/three-loader'
import indexed from '../../assets/nvidia/effectors/index.json' with {type:'json'}
import {canNative,readUSDTool} from '../openusd/io.js'

// A cache entry owns geometry and materials. Each mount has its own hierarchy
// and joint transforms. Retain at most two recently detached tools for reuse.
const cache=new Map(),idle=new Set(),owners=new WeakMap()
const message=(es,en)=>globalThis.document?.documentElement.lang==='en'?en:es
async function sourceFor(id,download){
 if(!Object.hasOwn(indexed,id)||indexed[id].remote){
  if(typeof download==='function')return download()
  throw Error(message('Herramienta USD desconocida.','Unknown USD tool.'))
 }
 const {root,sha256}=indexed[id]
 const res=await fetch('./effectors/'+id+'.zip')
 if(!res.ok)throw Error(message('No se pudo descargar la herramienta USD.','Cannot download the USD tool.'))
 const bytes=new Uint8Array(await res.arrayBuffer())
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
 const hex=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')
 if(hex!==sha256)throw Error(message('El paquete USD no coincide con su SHA-256.','USD package SHA-256 mismatch.'))
 return {path:root,files:unzipSync(bytes,{filter:f=>!f.name.endsWith('/')})}
}

function dispose(root){
 const resources=new Set()
 root.traverse(o=>{
  if(!o.isMesh)return
  resources.add(o.geometry)
  for(const mat of [o.material].flat()){
   resources.add(mat)
   for(const prop of Object.values(mat))if(prop?.isTexture)resources.add(prop)
  }
 })
 for(const r of resources)r.dispose()
}

// A shader may source an input from the Material interface itself. The
// Three loader resolves shader-to-shader links but does not follow these
// constant interface values (used, for example, by the OnRobot RG2).
function materialInputs(material){
 const prefix=material.path+'.inputs:'
 for(const {inputs} of material.shaders)for(const key of Object.keys(inputs)){
  if(!key.endsWith('.connect'))continue
  const field=key.slice(0,-8),resolved=field+'.resolvedConnect'
  const links=inputs[resolved]||inputs[key]
  if(links?.length!==1||!links[0].startsWith(prefix))continue
  const name=links[0].slice(material.path.length+1)
  if(!Object.hasOwn(material.inputs,name)||material.inputs[name+'.connect'])continue
  inputs[field]=material.inputs[name]
  delete inputs[key]
  delete inputs[resolved]
 }
}

async function compose(source){
 const data=await readUSDTool(source)
 if(!Number.isFinite(data.unit)||data.unit<=0||!data.elements.length)
  throw Error(message('Se requiere una herramienta USD con mallas y unidades válidas.','A USD tool with meshes and valid units is required.'))
 for(const material of data.materials)materialInputs(material)
 const urls=new Map(),textures=new Map(),pending=[]
 // Only resolve textures from the package. Never follow URLs from USD shaders.
 function textureResolver(asset){
  const key=(asset.resolvedPath||asset.path||'').replace(/^\/tmp\/tool-\d+\/|^\.\//,'')
  if(!Object.hasOwn(source.files,key))throw Error(message('Falta una textura USD.','Missing USD texture.'))
  if(!urls.has(key))urls.set(key,URL.createObjectURL(new Blob([source.files[key]])))
  return urls.get(key)
 }
 let root
 try{
  const {scene,index}=buildUSDScene(data,{
   convertZUp:false,loadLights:false,sourcePath:source.path,
   loadTextures:typeof document!=='undefined',textureResolver,textureCache:textures,
   textureLoader:{load(url){
    let texture
    pending.push(new Promise((ok,no)=>{
     texture=new TextureLoader().load(url,ok,undefined,()=>no(Error(message('Textura USD no válida.','Invalid USD texture.'))))
    }))
    return texture
   }}
  })
  root=scene
  await Promise.all(pending)
  const object=path=>index.objectsByPath.get(path)
  root.userData={path:'/',defaultPrim:data.stage.defaultPrim,upAxis:data.stage.upAxis,metersPerUnit:data.unit}
  // Only the Three wrapper represents metres. Authored transforms, joint
  // positions and mesh vertices remain in their original stage units.
  root.scale.setScalar(data.unit)
  root.updateMatrixWorld(true)
  for(const prim of data.view.prims){
   const o=object(prim.path)
   o.userData={path:prim.path,kind:prim.typeName,apis:prim.apis}
  }
  for(const j of data.joints){
   // Keep USD body paths and scalar-first (w,x,y,z) quaternion order.
   object(j.path).userData.joint={...j,type:j.jointType}
  }
  for(const element of data.elements){
   const paths=element.materialGroups?.length?[...new Set(element.materialGroups.map(g=>g.material))]:[element.material]
   const mesh=object(element.path)
   mesh.castShadow=mesh.receiveShadow=true
   for(const [i,material] of [mesh.material].flat().entries())if(paths[i]){
    material.name=paths[i].split('/').pop()
    material.userData.path=paths[i]
   }
  }
  return root
 }catch(err){
  if(root)dispose(root)
  throw err
 }finally{
  for(const url of urls.values())URL.revokeObjectURL(url)
 }
}

export async function loadUSDTool(id,download){
 if(!canNative())throw Error(message(
  'Abre el editor en una pestaña independiente con aislamiento de origen para cargar el original con OpenUSD.',
  'Open the editor in a separate cross-origin isolated tab to load the original with OpenUSD.'))
 if(!cache.has(id)){
  const entry={id,refs:0}
  entry.ready=sourceFor(id,download).then(compose).then(root=>{entry.root=root}).catch(err=>{
   cache.delete(id);throw err
  })
  cache.set(id,entry)
 }
 return cache.get(id).ready
}

export function cloneUSDTool(id){
 const entry=cache.get(id)
 if(!entry?.root)throw Error(message('La herramienta USD aún no está cargada.','The USD tool is not loaded yet.'))
 const instance=entry.root.clone(true)
 owners.set(instance,entry)
 entry.refs++
 idle.delete(entry)
 return instance
}

export function releaseUSDTool(instance){
 const entry=owners.get(instance)
 if(!entry)return
 instance.removeFromParent()
 owners.delete(instance)
 if(--entry.refs===0)idle.add(entry)
 if(idle.size>2){
  const first=idle.values().next().value
  cache.delete(first.id)
  idle.delete(first)
  dispose(first.root)
 }
}
