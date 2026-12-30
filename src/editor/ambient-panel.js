import {t} from '../physical/language.js'
import {storeAmbient,defaults} from '../rendering/ambient.js'

export function mountAmbient(view,icon){
 const button=document.getElementById('openAO')
 const host=document.createElement('section')
 host.id='aoPanel';host.hidden=true;host.setAttribute('translate','no')
 host.setAttribute('aria-labelledby','aoTitle')
 view.host.append(host)
 host.innerHTML=`<div><strong id="aoTitle"></strong><button id="aoClose">${icon('X',15)}</button></div>
  <label class="aoCheck"><input id="aoEnabled" type="checkbox"><span></span></label>
  <label for="aoStrength"><span></span><output for="aoStrength"></output></label>
  <input id="aoStrength" type="range" min="0" max="2" step=".05">
  <label for="aoRadius"><span></span><output for="aoRadius"></output></label>
  <input id="aoRadius" type="range" min=".02" max="2" step=".01">
  <p></p><button id="aoReset">${icon('RotateCcw',14)}<span></span></button>`
 const $=q=>host.querySelector(q),config=view.ambientOcclusion
 button.setAttribute('aria-controls',host.id)
 button.setAttribute('aria-expanded','false')
 function refresh(){
  const title=t('Oclusión ambiental','Ambient occlusion')
  const enabled=config.enabled&&config.strength>0
  button.classList.toggle('active',enabled)
  button.title=title+' · '+(enabled?t('Activada','On'):t('Desactivada','Off'))
  button.setAttribute('aria-label',button.title)
  $('#aoTitle').textContent=title
  $('#aoEnabled').checked=config.enabled
  $('.aoCheck span').textContent=t('Activar oclusión ambiental','Enable ambient occlusion')
  $('#aoRadius').value=config.radius
  $('#aoStrength').value=config.strength
  $('label[for=aoRadius] span').textContent=t('Radio de contacto','Contact radius')
  $('label[for=aoStrength] span').textContent=t('Intensidad','Strength')
  $('output[for=aoRadius]').textContent=Math.round(100*config.radius)+' cm'
  $('output[for=aoStrength]').textContent=Math.round(100*config.strength)+'%'
  $('#aoRadius').disabled=$('#aoStrength').disabled=!config.enabled
  $('#aoClose').setAttribute('aria-label',t('Cerrar','Close'))
  $('#aoReset span').textContent=t('Restablecer','Reset')
  $('p').textContent=view.shade==='wire'?t('Usa Sólido o Materiales para ver el efecto.','Switch to Solid or Materials to see the effect.'):
   t('Oscurece las zonas de contacto en el visor y en el render CPU. El render GPU calcula su propia luz indirecta.','Shades contact areas in the viewport and CPU render. The GPU path tracer computes its own indirect light.')
 }
 function change(update){
  Object.assign(config,update)
  storeAmbient(config)
  const url=new URL(location.href)
  if(url.searchParams.has('ao')){
   url.searchParams.delete('ao')
   try{history.replaceState(history.state,'',url)}catch{}
  }
  refresh();view.invalidate()
 }
 function toggle(show=host.hidden){
  host.hidden=!show;button.setAttribute('aria-expanded',String(show))
  if(show)refresh()
 }
 $('#aoEnabled').onchange=e=>change({enabled:e.target.checked})
 $('#aoRadius').oninput=e=>change({radius:e.target.valueAsNumber})
 $('#aoStrength').oninput=e=>change({strength:e.target.valueAsNumber})
 $('#aoReset').onclick=()=>change(defaults)
 $('#aoClose').onclick=()=>{toggle(false);button.focus()}
 document.addEventListener('pointerdown',e=>{if(!host.hidden&&!host.contains(e.target)&&!button.contains(e.target))toggle(false)})
 document.addEventListener('keydown',e=>{
  if(host.hidden||e.key!=='Escape')return
  e.preventDefault();e.stopImmediatePropagation();toggle(false);button.focus()
 },true)
 document.addEventListener('easy-twin-language',refresh)
 view.ambientChanged=refresh
 refresh()
 return toggle
}
