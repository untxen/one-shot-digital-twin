import {unzipSync,strFromU8} from 'fflate'
import {downloadLink} from './effectors.js'
import {fetchPackage} from './catalog.js'

const tr=(es,en)=>globalThis.document?.documentElement?.lang==='en'?en:es
const bad=()=>Error(tr('Paquete SimReady incompleto o no válido.','Incomplete or invalid SimReady package.'))
const maxBytes=640*1024*1024
const valid=path=>path&&path.length<2048&&!/[\\\0]/.test(path)&&!path.split('/').some(s=>['','.','..','__proto__','constructor','prototype'].includes(s))
const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('')

// Central supplies the manufacturer's entire package, including its bill of
// materials. Verify it before caching and again when restoring a saved scene.
export async function unpackTool(item,bytes){
 const {path,folder}=item
 const names=new Set()
 let total=0
 const files=unzipSync(bytes,{filter:f=>{
  if(f.name.endsWith('/'))return false
  if(!valid(f.name)||names.has(f.name)||names.size>=4096||(total+=f.originalSize)>maxBytes)throw bad()
  names.add(f.name)
  return true
 }})
 if(!files[path]?.length)throw bad()
 const metadata=folder+'/.metadata/com.nvidia.simready.packaging.bom.json'
 const manifest=files[folder+'/com.nvidia.simready.packaging.json']
 const info=manifest&&JSON.parse(strFromU8(manifest))
 const bom=info?.metadata?.find(m=>m.name==='com.nvidia.simready.packaging.bom.json')
 if(bom&&(!files[metadata]||!bom.hash?.sha256))throw bad()
 if(files[metadata]){
  const expected=bom?.hash?.sha256
  if(expected&&expected!==await sha(files[metadata]))throw bad()
  const {items}=JSON.parse(strFromU8(files[metadata]))
  if(!Array.isArray(items)||!items.some(e=>folder+'/'+e.relative_path===path))throw bad()
  for(const entry of items){
   const file=files[folder+'/'+entry.relative_path]
   if(!file||file.length!==entry.size||!entry.hash?.sha256||await sha(file)!==entry.hash.sha256)throw bad()
  }
 }
 return {files,path,license:info?.license}
}
export async function obtainTool(item,progress=()=>{},signal=new AbortController().signal){
 const url=downloadLink(item)
 let cache
 try{cache=await globalThis.caches?.open('easy-twin-simready-v1')}catch{}
 let response
 try{response=await cache?.match(url)}catch{}
 const cached=!!response
 signal.throwIfAborted()
 if(!cached){
  progress(tr('Descargando original…','Downloading original…'))
  try{
   response=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(90000)]),credentials:'omit',referrerPolicy:'no-referrer'})
   if(!response.ok)throw bad()
  }catch{
   // A busy Central download service need not prevent opening the exact
   // same immutable revision directly from its publisher's repository.
   signal.throwIfAborted()
   return fetchPackage(item,text=>progress(tr(text,text.includes('%')?text:'Downloading USD…')),signal)
  }
 }
 const reader=response.body.getReader(),chunks=[]
 let size=0
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  size+=value.length
  if(size>maxBytes){await reader.cancel();throw bad()}
  chunks.push(value)
  if(!cached)progress(tr('Descargando','Downloading')+' · '+(size/1e6).toFixed(1)+' MB')
 }
 signal.throwIfAborted()
 progress(tr('Verificando USD…','Verifying USD…'))
 const blob=new Blob(chunks,{type:'application/zip'})
 let result
 try{result=await unpackTool(item,new Uint8Array(await blob.arrayBuffer()))}
 catch(error){
  if(cached)try{await cache.delete(url)}catch{}
  throw error
 }
 if(!cached)try{await cache?.put(url,new Response(blob))}catch{}
 return result
}
