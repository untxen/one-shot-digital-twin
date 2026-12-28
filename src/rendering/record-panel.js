import {createRecording} from './recording.js'
const pad=n=>String(n).padStart(2,'0')
const clock=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60))
const size=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.round(n/1024)+' kB'

export function mountRecorder({view,download,notice,icon,scene,blocked}){
 const get=id=>document.getElementById(id)
 const open=get('openRecord'),canvas=view.renderer.domElement
 const panel=get('recordPanel'),dock=get('recordStrip'),preview=get('recordPreview')
 const button=(id,label,i)=>'<button type="button" id="'+id+'" aria-label="'+label+'" title="'+label+'">'+icon(i,16)+'</button>'
 const heading='<div class="recTitle"><span class="recDot"></span>Grabar simulación<div class="grow"></div>'+button('recCancel','Cerrar grabación','X')+'</div>'
 panel.innerHTML=heading+
  '<p id="recSource"></p><div class="recOptions"><label>Formato<select id="recFormat" aria-label="Formato de vídeo"></select></label>'+
  '<label>Frecuencia<select id="recFps" aria-label="Frecuencia de vídeo"><option value="24">24 FPS</option><option value="30" selected>30 FPS</option><option value="60">60 FPS</option></select></label></div>'+
  '<p id="recHelp">Solo el visor 3D, sin audio ni paneles. Controla el movimiento con Simular o con la línea de tiempo.</p>'+
  '<button class="btn" id="recStart"><span class="recDot"></span>Iniciar grabación</button>'+
  '<div class="recLimits">Hasta 30 minutos o unos 256 MB</div>'+
  '<button id="recReplay" hidden>'+icon('Play',14)+'Ver último vídeo</button>'
 dock.innerHTML='<span class="recDot"></span><span id="recClock">00:00</span><span id="recBytes"></span><i></i>'+
  button('recPause','Pausar grabación','Pause')+button('recStop','Finalizar y descargar','Square')
 preview.innerHTML='<div class="title">'+icon('Video',17)+'Última grabación<div class="grow"></div>'+button('clipClose','Cerrar vídeo','X')+'</div>'+
  '<video controls playsinline preload="metadata" aria-label="Grabación del visor 3D"></video><div class="recFoot"><span></span><a class="btn muted">'+icon('Download',16)+'Descargar vídeo</a></div>'
 const link=preview.querySelector('a'),video=preview.querySelector('video')
 let url='',lastState='idle'
 function show(opened){
  panel.hidden=!opened
  open.setAttribute('aria-expanded',String(opened))
  if(opened){
   get('recSource').textContent=canvas.width+' × '+canvas.height+' px · Resolución del visor'
   get('recFormat').focus({preventScroll:true})
  }
 }
 function update(s){
  const active=s.state!=='idle',paused=s.state==='paused',final=s.state==='stopping'
  if(active)show(false)
  dock.hidden=!active;open.hidden=active
  dock.classList.toggle('paused',paused)
  get('recClock').textContent=final?'Guardando…':clock(s.seconds)
  get('recBytes').textContent=s.format.toUpperCase()+' · '+size(s.bytes)
  if(lastState!==s.state){
   const b=get('recPause')
   b.disabled=get('recStop').disabled=final
   b.title=paused?'Continuar grabación':'Pausar grabación'
   b.setAttribute('aria-label',b.title)
   b.innerHTML=icon(paused?'Play':'Pause',15)
   if(!active&&!s.error&&s.bytes){
    preview.querySelector('.recFoot span').textContent=s.filename+' · '+clock(s.seconds)+' · '+size(s.bytes)
    notice((s.reason==='limit'?'Límite alcanzado. ':'')+'Descarga de vídeo solicitada. Para revisarlo, pulsa Grabar → Ver último vídeo.',6200)
   }
   lastState=s.state
  }
 }
 const recorder=createRecording({canvas,invalidate:()=>view.invalidate(),onChange:update,onError:e=>notice(e.message,6500),
  download(blob,filename){
   if(url)URL.revokeObjectURL(url)
   url=URL.createObjectURL(blob)
   link.href=url;link.download=filename
   get('recReplay').hidden=false
   download(blob,filename)
  }})
 const {formats,supported}=recorder.status()
 get('recFormat').innerHTML='<option value="auto">Automático</option>'+formats.map(fmt=>'<option value="'+fmt+'">'+(fmt==='webm'?'WebM':'MP4')+'</option>').join('')
 if(!supported){
  get('recHelp').textContent='Este navegador no permite grabar el lienzo 3D. Prueba en un navegador de escritorio con MediaRecorder.'
  for(const id of ['recStart','recFormat','recFps'])get(id).disabled=true
 }
 function action(command,p={}){
  if(command==='recording.start'){
   if(blocked())throw Error('Cierra el render de imagen fija antes de grabar el visor.')
   return recorder.start({name:p.name||scene()?.name,format:p.format,fps:p.fps})
  }
  if(command==='recording.pause')return recorder.pause()
  if(command==='recording.resume')return recorder.resume()
  if(command==='recording.stop')return recorder.stop()
  if(command==='recording.status')return recorder.status()
  throw Error('Comando de grabación desconocido.')
 }
 const safe=f=>async()=>{try{await f()}catch(e){notice(e.message,6000)}}
 open.onclick=()=>show(panel.hidden)
 get('recStart').onclick=safe(()=>action('recording.start',{format:get('recFormat').value,fps:Number(get('recFps').value)}))
 get('recCancel').onclick=()=>show(false)
 get('recPause').onclick=safe(()=>action(recorder.status().state==='paused'?'recording.resume':'recording.pause'))
 get('recStop').onclick=safe(()=>action('recording.stop'))
 get('recReplay').onclick=()=>{
  if(!url)return
  show(false);video.src=url;preview.showModal()
  video.play().catch(()=>{})
 }
 get('clipClose').onclick=()=>preview.close()
 preview.addEventListener('close',()=>{video.pause();video.removeAttribute('src');video.load()})
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!panel.contains(e.target)&&!open.contains(e.target))show(false)})
 document.addEventListener('keydown',e=>{
  if(!panel.hidden&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();show(false);open.focus()}
  if(preview.open)e.stopImmediatePropagation()
 },true)
 window.addEventListener('beforeunload',e=>{
  if(recorder.status().state!=='idle'){e.preventDefault();e.returnValue=''}
 })
 return {action,show,status:recorder.status,frame:recorder.frame}
}
