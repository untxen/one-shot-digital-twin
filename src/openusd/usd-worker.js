import {PXR} from '@openusd-wasm/pxr'
import {extractUSDSceneData} from '@openusd-wasm/three-loader'
import {boxFields,conveyorFields} from '../factory/logistics/conveyor.js'
import {pathJSONLimit} from '../robots/robot-path.js'
const limits={robotFlow:4*Math.ceil(1024*1024/3)+7,robotPath:pathJSONLimit,endTool:2100}
let toolRuntime,toolIndex=0
// The Three loader expands triangles for per-corner attributes. Store the
// original, indexed USD points once per key, never one copy per triangle.
const liquidBudget=45*1024*1024
function readLiquid(pxr,obj,path,budget){
 const tag=obj.GetAttribute('easyTwin:liquid')
 try{
  if(!tag.IsValid()||tag.GetTypeName()!=='bool')return
  const time=pxr.Usd.TimeCode.Default()
  try{if(tag.Get(time)!==true)return}finally{time.delete()}
 }finally{tag.delete()}
 const points=obj.GetAttribute('points')
 try{
  const times=points.GetTimeSamples()
  if(!times.length)return
  for(const name of ['faceVertexIndices','faceVertexCounts']){
   const topology=obj.GetAttribute(name)
   try{if(topology.ValueMightBeTimeVarying())throw Error('topología variable')}finally{topology.delete()}
  }
  const frames=Float64Array.from(times)
  let samples,stride
  for(let i=0;i<frames.length;i++){
   const time=new pxr.Usd.TimeCode(frames[i])
   let vertices
   try{vertices=points.Get(time)}finally{time.delete()}
   if(!Array.isArray(vertices)||!vertices.length)throw Error('puntos no válidos')
   if(!samples){
    stride=3*vertices.length
    if(stride*frames.length*4+frames.byteLength>budget)throw Error('límite de 45 MiB de muestras')
    samples=new Float32Array(stride*frames.length)
   }else if(vertices.length*3!==stride)throw Error('número de vértices variable')
   let k=i*stride
   for(const v of vertices){
    if(!v||v.length!==3||!Number.isFinite(v[0]+v[1]+v[2]))throw Error('coordenadas no válidas')
    samples[k++]=v[0];samples[k++]=v[1];samples[k++]=v[2]
   }
  }
  return {path,frames,samples,stride}
 }finally{points.delete()}
}
export async function processUSD({files,path,op,variants=[]}){
 const tool=op==='tool'
 // OpenUSD WASM 0.0.17 obtains its native thread count directly from the
 // worker navigator. Running several TBB tasks while expanding instances
 // can crash the renderer on high-core-count hosts. Use one compute thread
 // inside this dedicated tool worker only, never on the editor's navigator.
 if(tool&&!toolRuntime&&typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope)
  Object.defineProperty(self.navigator,'hardwareConcurrency',{value:1,configurable:true})
 const pxr=await (tool?(toolRuntime??=new PXR().load()):new PXR().load())
 // Prevent a previously composed Sdf layer with the same filename from
 // being reused in another tool. Virtual files are released after reading.
 const root=tool?'/tmp/tool-'+(++toolIndex)+'/':'/tmp/axis/'
 pxr.FS.mkdirp(root)
 for(const [key,data] of Object.entries(files)){
  if(key.split('/').includes('..')||key.startsWith('/'))throw Error('Ruta inválida')
  const f=root+key
  pxr.FS.mkdirp(f.slice(0,f.lastIndexOf('/')))
  pxr.FS.writeFile(f,/\.usd[acz]?$/i.test(f)?data:new Uint8Array(0))
 }
 const s=pxr.Usd.Stage.Open(root+path)
 if(!s?.IsValid())throw Error('OpenUSD no pudo abrir '+path+'. Revisa la sintaxis y los archivos de referencia.')
 if(op==='tool'){
  // Traverse() treats instances as leaves. Expose their original descendants,
  // including nested UsdPreviewSurface shaders, in this transient stage only.
  // The downloaded USD layers are never saved or rewritten.
  for(;;){
   const prims=s.Traverse()
   let expanded=false
   try{
    for(const p of prims)if(p.IsInstance()){
     if(!p.SetMetadata('instanceable',false))throw Error('Cannot expand an OpenUSD instance.')
     expanded=true
    }
   }finally{for(const p of prims)p.delete()}
   if(!expanded)break
  }
 }
 if(op==='flat'||op==='binary'){
  const text=s.ExportToString(false).replaceAll('@'+root,'@./')
  if(op==='flat')return text
  const layer=pxr.Sdf.Layer.CreateAnonymous('Axis.usda')
  if(!layer.ImportFromString(text)||!layer.Export('/tmp/Axis.usdc'))throw Error('Error al escribir USDC.')
  return pxr.FS.readFile('/tmp/Axis.usdc')
 }
 for(const v of variants){
  const p=s.GetPrimAtPath(new pxr.Sdf.Path(v.primPath))
  if(p.IsValid())p.GetVariantSets().GetVariantSet(v.setName).SetVariantSelection(v.selection)
 }
 const data=extractUSDSceneData(pxr,s,{sourcePath:path,rootLayerIdentifier:path})
 // SimReady materials can contain several surface shaders. Keep the actual
 // universal terminal so the renderer does not select the MDL node by name.
 if(op==='tool')for(const material of data.materials){
  const key=new pxr.Sdf.Path(material.path)
  const prim=s.GetPrimAtPath(key),surface=prim.GetAttribute('outputs:surface')
  const links=surface.IsValid()?surface.GetConnections():[]
  if(links.length)material.outputs={'outputs:surface.connect':links.map(p=>p.GetString())}
  for(const p of links)p.delete()
  surface.delete();prim.delete();key.delete()
 }
 const pseudoRoot=s.GetPseudoRoot()
 data.unit=Number(pseudoRoot.GetMetadata('metersPerUnit'))||.01
 data.stageMetadata=Object.fromEntries(['defaultPrim','upAxis','metersPerUnit','startTimeCode','endTimeCode','timeCodesPerSecond','framesPerSecond']
  .filter(key=>pseudoRoot.HasAuthoredMetadata(key)).map(key=>[key,pseudoRoot.GetMetadata(key)]))
 pseudoRoot.delete()
 const allLayers=s.GetUsedLayers(),layers=allLayers.filter(l=>!l.IsAnonymous())
 data.layers=layers.map(l=>l.GetIdentifier().replace(root,''))
 data.missing=[]
 for(const l of layers){
  for(const name of l.GetCompositionAssetDependencies()){
   const abs=l.GetIdentifier().split('/').slice(0,-1).join('/')+'/'+name
   if(!pxr.FS.exists(abs)&&!pxr.FS.exists(root+name))data.missing.push(name)
  }
 }
 let remaining=liquidBudget
 data.liquidTracks=[];data.liquidWarnings=[]
 for(const p of data.view.prims){
  const obj=s.GetPrimAtPath(new pxr.Sdf.Path(p.path))
  if(obj.IsValid()){
   if(obj.HasAuthoredMetadata('displayName'))p.label=obj.GetMetadata('displayName')
   p.apis=obj.GetAppliedSchemas()
   // Keep author-provided guides in the hierarchy for contact tests.
   // USD collision guides are excluded from the visible product geometry.
   if(tool){
    const purpose=obj.GetAttribute('purpose')
    try{
     if(purpose.IsValid()){
      const time=pxr.Usd.TimeCode.Default()
      try{if(purpose.Get(time)==='guide')p.visibility='invisible'}finally{time.delete()}
     }
    }finally{purpose.delete()}
   }
   if(p.typeName==='Mesh'){
    try{
     const clip=readLiquid(pxr,obj,p.path,remaining)
     if(clip){
      remaining-=clip.samples.byteLength+clip.frames.byteLength
      data.liquidTracks.push(clip)
     }
    }catch(e){data.liquidWarnings.push('Agua estática en '+p.path+' · '+e.message)}
   }
   if(p.typeName==='Mesh'||p.typeName==='Xform'||p.apis.includes('PhysicsCollisionAPI')){
    readCustom(pxr,obj,p,'conveyor',conveyorFields)
    if(!p.conveyor)readCustom(pxr,obj,p,'collision',boxFields)
   }
   if(op!=='tool'){
    const keys=p.typeName==='Xform'?['softBody','fanucStation','pandaCell','endTool','medium','deformable','robotFlow','robotPath']:
     p.typeName==='Mesh'?['medium','deformable','robotFlow','robotPath']:['robotFlow','robotPath']
    for(const key of keys){
     const tag=obj.GetAttribute('easyTwin:'+key)
     try{
      if(!tag.IsValid())continue
      const value=tag.Get(pxr.Usd.TimeCode.Default())
      if(key==='fanucStation')p.aiStation=value===1
      else if(typeof value==='string'&&value.length<=(limits[key]??1024))p[key]=value
     }finally{tag.delete()}
    }
   }
   if(p.name==='Cortina_flexible'){
    const prop=obj.GetAttribute('easyTwin:curtain')
    if(prop.IsValid())p.curtain=prop.Get(pxr.Usd.TimeCode.Default())
    prop.delete()
   }
  }
  obj.delete()
 }
 if(tool){
  for(const layer of allLayers)layer.delete()
  s.delete()
  const dirs=new Set()
  for(const key of Object.keys(files)){
   pxr.FS.deleteFile(root+key)
   let dir=key
   while(dir.includes('/')){
    dir=dir.slice(0,dir.lastIndexOf('/'))
    dirs.add(dir)
   }
  }
  for(const dir of [...dirs].sort((a,b)=>b.length-a.length))pxr.FS.deleteDir(root+dir)
  pxr.FS.deleteDir(root.slice(0,-1))
 }
 return data
}
function readCustom(pxr,obj,p,name,fields){
 let time
 try{
  for(const [key,type] of Object.entries(fields)){
   const property=obj.GetAttribute('axis:'+name+':'+key)
   try{
    if(!property.IsValid()||property.GetTypeName()!==type){
     if(!time)return
     continue
    }
    time??=pxr.Usd.TimeCode.Default()
    const value=property.Get(time)
    if(!p[name]&&value==null)return
    p[name]??={}
    p[name][key]=value
   }finally{property.delete()}
  }
 }finally{time?.delete()}
}
if(typeof self!=='undefined')self.onmessage=async e=>{
 try{
  const result=await processUSD(e.data)
  const buffers=new Set()
  for(const item of result.elements||[])for(const v of Object.values(item.geometry))if(ArrayBuffer.isView(v)&&v.buffer instanceof ArrayBuffer)buffers.add(v.buffer)
  for(const clip of result.liquidTracks||[]){buffers.add(clip.frames.buffer);buffers.add(clip.samples.buffer)}
  self.postMessage({result},Array.from(buffers))
 }catch(err){self.postMessage({error:err?.message||'No se pudo leer esta escena de OpenUSD.'})}
}
