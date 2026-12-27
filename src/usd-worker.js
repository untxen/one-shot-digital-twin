import {PXR} from '@openusd-wasm/pxr'
import {extractUSDSceneData} from '@openusd-wasm/three-loader'
const root='/tmp/axis/'
export async function processUSD({files,path,op,variants=[]}){
 const pxr=await new PXR().load()
 pxr.FS.mkdirp(root)
 for(const [key,data] of Object.entries(files)){
  if(key.split('/').includes('..')||key.startsWith('/'))throw Error('Ruta inválida')
  const f=root+key
  pxr.FS.mkdirp(f.slice(0,f.lastIndexOf('/')))
  pxr.FS.writeFile(f,/\.usd[acz]?$/i.test(f)?data:new Uint8Array(0))
 }
 const s=pxr.Usd.Stage.Open(root+path)
 if(!s?.IsValid())throw Error('OpenUSD no pudo abrir '+path+'. Revisa la sintaxis y los archivos de referencia.')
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
 data.unit=Number(s.GetPseudoRoot().GetMetadata('metersPerUnit'))||.01
 const layers=s.GetUsedLayers().filter(l=>!l.IsAnonymous())
 data.layers=layers.map(l=>l.GetIdentifier().replace(root,''))
 data.missing=[]
 for(const l of layers){
  for(const name of l.GetCompositionAssetDependencies()){
   const abs=l.GetIdentifier().split('/').slice(0,-1).join('/')+'/'+name
   if(!pxr.FS.exists(abs)&&!pxr.FS.exists(root+name))data.missing.push(name)
  }
 }
 for(const p of data.view.prims){
  const obj=s.GetPrimAtPath(new pxr.Sdf.Path(p.path))
  if(obj.IsValid()){
   if(obj.HasAuthoredMetadata('displayName'))p.label=obj.GetMetadata('displayName')
   p.apis=obj.GetAppliedSchemas()
   if(p.name==='Cortina_flexible'){
    const prop=obj.GetAttribute('easyTwin:curtain')
    if(prop.IsValid())p.curtain=prop.Get(pxr.Usd.TimeCode.Default())
    prop.delete()
   }
  }
  obj.delete()
 }
 return data
}
if(typeof self!=='undefined')self.onmessage=async e=>{
 try{
  const result=await processUSD(e.data)
  const buffers=new Set()
  for(const item of result.elements||[])for(const v of Object.values(item.geometry))if(ArrayBuffer.isView(v)&&v.buffer instanceof ArrayBuffer)buffers.add(v.buffer)
  self.postMessage({result},Array.from(buffers))
 }catch(err){self.postMessage({error:err?.message||'No se pudo leer esta escena de OpenUSD.'})}
}
