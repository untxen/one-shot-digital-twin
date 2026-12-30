import {studio,studios} from '../rendering/lighting.js'
import {visitLocale} from './language.js'
const key='easy-twin.lighting.1'
export const adjustments=[
 ['ev','Exposición',-3,2,.05,' EV'],['key','Luz de ventanas',0,6,.05,''],
 ['environment','Ambiente',0,2,.01,''],['fill','Relleno',0,3,.025,''],
 ['rim','Contraluz',0,4,.025,''],['ceiling','Luminarias',0,3,.05,'×'],
 ['ceilingK','Temperatura',2700,6500,50,' K']
]
export function defaultPlantLight(){
 return {...studio('plant'),background:'#1a242e'}
}
export function initialPlantLight(store){
 const base=defaultPlantLight()
 try{
  const c=JSON.parse((store||localStorage).getItem(key))
  if(!c||!Object.hasOwn(studios,c.preset))return base
  const p={...base,preset:c.preset}
  for(const [k,,lo,hi] of adjustments){
   if(Number.isFinite(c[k]))p[k]=Math.max(lo,Math.min(hi,c[k]))
  }
  if(typeof c.shadows==='boolean')p.shadows=c.shadows
  return p
 }catch{return base}
}
export function rememberLight(g,store){
 try{
  const s=store||localStorage
  if(g)s.setItem(key,JSON.stringify({preset:g.preset,shadows:g.shadows,...Object.fromEntries(adjustments.map(([k])=>[k,g[k]]))}))
  else s.removeItem(key)
  return true
 }catch{return false}
}
export function walkLights({hud,icon,view,free,closeOther}){
 const button=document.createElement('button')
 button.id='walkLighting';button.innerHTML=icon('Sun',16)
 button.title='Iluminación general (L)';button.setAttribute('aria-label','Iluminación general')
 button.setAttribute('aria-expanded','false')
 hud.querySelector('#walkTools').insertBefore(button,hud.querySelector('#walkMapToggle'))
 const panel=document.createElement('section')
 panel.id='walkLightPanel';panel.hidden=true;panel.setAttribute('aria-label','Iluminación de mi vista')
 panel.innerHTML=`<div>${icon('Sun',15)}<strong>Iluminación general</strong><button title="Cerrar (Esc)" aria-label="Cerrar iluminación">${icon('X',15)}</button></div>
 ${adjustments.map(([k,title,min,max,step])=>`<label><span>${title}</span><input aria-label="${title}" data-lux="${k}" type="range" min="${min}" max="${max}" step="${step}"><output></output></label>`).join('')}
 <label><span>Sombras</span><input type="checkbox" aria-label="Sombras"></label>
 <small role="status"></small><div><button data-original>Restablecer</button><button data-save>Guardar como inicio</button></div>`
 hud.append(panel)
 const get=s=>panel.querySelector(s),status=get('small'),shadow=get('input[type="checkbox"]')
 const text=(k,v)=>Number(v.toFixed(3)).toLocaleString(visitLocale())+adjustments.find(a=>a[0]===k)[5]
 const note=()=>{status.textContent=view.software||view.low?'Sombras simplificadas en el modo actual.':'Solo cambia tu vista durante este paseo.'}
 function render(){
  const g=view.previewLighting
  for(const [k] of adjustments){
   const el=get('[data-lux="'+k+'"]')
   el.value=g[k];el.nextElementSibling.textContent=text(k,+el.value)
  }
  shadow.checked=!!g.shadows;shadow.disabled=!!(view.software||view.low)
  view.invalidate()
 }
 function open(){
  free();closeOther()
  view.previewLighting??={...view.doc.lighting}
  panel.hidden=false;button.setAttribute('aria-expanded','true')
  render();note();get('input').focus({preventScroll:true})
 }
 function hide(){
  panel.hidden=true;button.setAttribute('aria-expanded','false');hud.focus({preventScroll:true})
 }
 panel.oninput=e=>{
  const el=e.target,k=el.dataset.lux
  if(el===shadow)view.previewLighting.shadows=el.checked
  else if(k){view.previewLighting[k]=+el.value;el.nextElementSibling.textContent=text(k,+el.value)}
  note();view.invalidate()
 }
 get('button').onclick=hide
 get('[data-original]').onclick=()=>{
  view.previewLighting=defaultPlantLight();render()
  status.textContent=rememberLight(null)?'Se ha recuperado la iluminación de la nave.':'Restablecida para este paseo.'
 }
 get('[data-save]').onclick=()=>{
  status.textContent=rememberLight(view.previewLighting)?'Guardado para la próxima carga en este navegador.':'No se pudo guardar en este navegador.'
 }
 button.onclick=()=>panel.hidden?open():hide()
 function keydown(e){
  if(panel.hidden||e.isComposing)return
  if(e.code==='Escape'||e.code==='KeyL'){e.preventDefault();e.stopImmediatePropagation();hide()}
  else if(e.code==='KeyT'||e.code==='KeyV')hide()
 }
 function away(e){if(!panel.hidden&&!panel.contains(e.target)&&!button.contains(e.target))hide()}
 window.addEventListener('keydown',keydown,true)
 document.addEventListener('pointerdown',away,true)
 return {open,dispose(){
  window.removeEventListener('keydown',keydown,true)
  document.removeEventListener('pointerdown',away,true)
  button.remove();panel.remove();view.previewLighting=null
 }}
}
