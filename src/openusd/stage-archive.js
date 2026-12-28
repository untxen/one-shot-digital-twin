import {Zip,ZipDeflate,ZipPassThrough} from 'fflate'

// Keep only the compressed chunks and a small UTF-8 staging area. A single
// factory layer may exceed the renderer's limit for a contiguous JS string.
export async function projectArchive(entry,parts,files,onProgress){
 const chunks=[],encoder=new TextEncoder()
 let size=0,raw=0,complete=false,failed
 const zip=new Zip((error,data,final)=>{
  if(error){failed=error;return}
  chunks.push(data);size+=data.byteLength
  complete=final
 })
 const layer=new ZipDeflate(entry,{level:3})
 const push=(stream,bytes,final)=>{
  stream.push(bytes,final)
  if(failed)throw failed
 }
 try{
  zip.add(layer)
  let batch='',last=performance.now(),progress=last
  for(const part of parts){
   batch+=part
   if(batch.length>=256*1024){
    const bytes=encoder.encode(batch)
    raw+=bytes.length
    batch=''
    push(layer,bytes,false)
   }else if(part!=='')continue
   const now=performance.now()
   if(now-progress>=300){
    onProgress?.(raw)
    progress=now
   }
   if(now-last>35){
    await new Promise(resolve=>setTimeout(resolve,0))
    last=performance.now()
   }
  }
  push(layer,encoder.encode(batch),true)
  for(const [name,data] of Object.entries(files)){
   const dependency=new ZipPassThrough(name)
   zip.add(dependency)
   push(dependency,data,true)
  }
  zip.end()
  if(failed)throw failed
  if(!complete)throw Error('No se pudo cerrar el ZIP de OpenUSD.')
  const result=new Uint8Array(size)
  let pos=0
  for(const chunk of chunks){result.set(chunk,pos);pos+=chunk.byteLength}
  return result
 }finally{
  if(!complete)zip.terminate()
 }
}
