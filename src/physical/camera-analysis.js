import {webCodex,createWebGPU,linkVision,unlinkVision,visionLinked,webVision} from '../copilot/web-codex.js'
import {rememberStep} from './step-details.js'

const tr=(a,b)=>document.documentElement.lang==='en'?b:a
const gpu=webCodex?createWebGPU():null
let localCodex=false,connecting=null
const local=()=>location.origin.startsWith('http://127.0.0.1:')
const linked=model=>model==='cosmos'?(gpu?.linked||local()):(webCodex?visionLinked():localCodex)
const buttons=new Set()
function redraw(){for(const repaint of buttons)repaint()}
export function assertCodexAccess(){
 if(!linked('codex'))throw Error(tr('Pulsa «Conectar Codex» en el flujo antes de enviar fotos.','Click “Connect Codex” in the workflow before sending photos.'))
}
export function cameraAccess(host,notice){
 const group=document.createElement('span')
 group.className='visionAccess';group.translate=false;host.append(group)
 let models=[]
 const render=()=>{
  group.replaceChildren()
  for(const name of models){
   if(name==='cosmos'&&local())continue
   const on=linked(name),btn=document.createElement('button')
   const engine=name==='cosmos'?'GPU':'Codex'
   btn.type='button';btn.dataset.vision=name
   btn.setAttribute('aria-pressed',String(!!on))
   btn.textContent=connecting===name?tr('Conectando…','Connecting…'):
    (on?tr('Desconectar ','Disconnect '):tr('Conectar ','Connect '))+engine
   btn.disabled=!!connecting
   btn.title=name==='cosmos'?tr('Cosmos en la GPU del PC','Cosmos on this computer'):tr('Enviar fotos a Codex para analizarlas','Send photos to Codex for analysis')
   btn.onclick=async event=>{
    event.stopPropagation()
    if(!event.isTrusted||connecting)return
    if(!webCodex&&!local())return notice(tr('Abre el editor oficial de Easy Twin.','Open the official Easy Twin editor.'))
    connecting=name;redraw()
    try{
     if(name==='cosmos'){
      if(on)gpu.disconnect()
      else await gpu.connect(AbortSignal.timeout(105000))
     }else if(webCodex){
      if(on)unlinkVision()
      else await linkVision(AbortSignal.timeout(105000))
     }else localCodex=!on&&confirm(tr('¿Permitir a este flujo enviar fotos simuladas a Codex?','Allow the workflow to send simulated photos to Codex?'))
    }catch(e){notice(e.message,6500)}
    finally{connecting=null;redraw()}
   }
   group.append(btn)
  }
  group.hidden=!group.childElementCount
 }
 buttons.add(render)
 document.addEventListener('easy-twin-language',render)
 return nodes=>{
  const needed=new Set()
  for(const n of nodes){
   if(n.command==='camera.analyze')needed.add(n.params?.model==='codex'?'codex':'cosmos')
   if(n.command==='panda.analyze'&&n.params?.engine==='codex')needed.add('codex')
  }
  const next=[...needed]
  if(models.join()!==next.join()){models=next;render()}
 }
}
export async function analyzePhoto(photo,{prompt,model='cosmos',handle},signal){
 if(!photo?.image||handle&&photo.handle!==handle)throw Error(tr('Toma la foto antes de analizarla.','Capture the photo before analyzing it.'))
 if(!prompt?.trim()||prompt.length>500)throw Error(tr('Escribe una instrucción de 1 a 500 caracteres.','Enter an instruction of 1–500 characters.'))
 const started=performance.now()
 let detail
 try{
  if(model==='cosmos'){
   const data={task:'describe',image:photo.image,prompt}
   let value
   if(gpu?.linked)value=(await gpu.request('vision',data,signal)).data
   else if(local()){
    const response=await fetch('/api/r03/vision',{method:'POST',signal,redirect:'error',headers:{'Content-Type':'application/json','X-EasyTwin':'R03'},body:JSON.stringify(data)})
    const reply=await response.json()
    if(!reply.ok)throw Error(reply.error)
    value=reply.data
   }else throw Error(tr('Pulsa «Conectar GPU» en el flujo para usar Cosmos.','Click “Connect GPU” in the workflow to use Cosmos.'))
   if(!value?.response)throw Error(tr('Actualiza el conector de Easy Twin.','Update the Easy Twin connector.'))
   detail={response:value.response,model:value.model||'Cosmos Reason2 2B',elapsedMs:value.elapsedMs??Math.round(performance.now()-started)}
  }else{
   assertCodexAccess()
   const data={engine:'codex',prompt,image:photo.image,language:tr('es','en')}
   let result
   if(webCodex)result=await webVision('physical',data,signal)
   else{
    const r=await fetch('/api/physical',{method:'POST',signal,redirect:'error',headers:{'Content-Type':'application/json','X-Easy-Twin':'physical'},body:JSON.stringify(data)})
    result=await r.json()
    if(!r.ok)throw Error(result.error||'Codex')
   }
   detail={response:result.answer,model:result.model||'Codex',elapsedMs:Math.round(performance.now()-started)}
  }
  return rememberStep({...detail,handle:photo.handle},{...detail,prompt,image:photo.image})
 }finally{redraw()}
}
