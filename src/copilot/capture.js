// Read only the application-owned render canvas. No display capture, DOM or microphone here.
const prefix='data:image/jpeg;base64,'
export function frameJPEG(source,make=()=>document.createElement('canvas')){
 const w=source?.width,h=source?.height
 if(!(w>0&&h>0))throw Error('El visor no tiene dimensiones.')
 const scale=Math.min(1,960/w,720/h)
 function copy(original,width,height){
  const c=make()
  c.width=Math.max(1,Math.round(width))
  c.height=Math.max(1,Math.round(height))
  const ctx=c.getContext('2d',{alpha:false})
  ctx.fillStyle='#24262b'
  ctx.fillRect(0,0,c.width,c.height)
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(original,0,0,c.width,c.height)
  return c
 }
 const canvas=copy(source,w*scale,h*scale)
 let image
 for(const quality of [.84,.65,.42]){
  image=canvas.toDataURL('image/jpeg',quality)
  if(image.startsWith(prefix)&&image.length>prefix.length&&image.length<690000)break
  image=''
 }
 if(!image)throw Error('No se pudo comprimir la vista.')
 const small=copy(canvas,canvas.width*.24,canvas.height*.24)
 return {image,thumb:small.toDataURL('image/jpeg',.72)}
}

export function captureView({view,inspect,render,make}){
 let label='Vista 3D',description=''
 try{
  const result=inspect()
  label=String(result.label||label).slice(0,128)
  description=String(result.description||label).slice(0,1900)
 }catch{}
 try{
  if(!render){view.invalidate();view.draw({selection:false})}
  const source=render||view.renderer.domElement
  const pixels=frameJPEG(source,make)
  return {...pixels,label,description}
 }catch{
  return {label,description}
 }
}

const pref='axis.send3d'
let enabled=true
try{enabled=localStorage.getItem(pref)!=='off'}catch{}
export function captureControl(input,read){
 input.checked=enabled
 input.onchange=()=>{
  enabled=!!input.checked
  try{localStorage.setItem(pref,enabled?'on':'off')}catch{}
  for(const other of document.querySelectorAll('input[data-send3d]'))other.checked=enabled
 }
 return ()=>{
  if(!input.checked||!enabled||document.hidden)return null
  return read?.()??null
 }
}

// Keep a small thumbnail in the conversation. The full JPEG is needed only for the request.
export function attachment(item,vision=true){
 if(!item||!enabled)return {}
 const out={view:(item.label+' · '+item.description).slice(0,2200)}
 if(item.image&&vision)out.image=item.image
 return out
}
export function attachView(node,item,vision=true){
 const fields=attachment(item,vision)
 if(!fields.view)return fields
 const box=document.createElement('span')
 box.className='pilotView'
 if(fields.image){
  const picture=document.createElement('img')
  picture.alt='Captura del visor 3D';picture.src=item.thumb
  box.append(picture)
 }
 const detail=document.createElement('span'),tag=document.createElement('small'),label=document.createElement('strong')
 tag.textContent=fields.image?'Vista 3D adjunta':vision?'Sin captura · contexto 3D':'Modelo de texto · contexto 3D'
 label.textContent=item.label
 detail.append(tag,label);box.append(detail)
 box.title=item.description
 node.append(box)
 return fields
}
