import * as T from 'three'
import {t} from '../physical/language.js'
import {snapCandidates,snapPose,oppositeSnap} from './snap-geometry.js'
import {mountSnapOverlay} from './snap-overlay.js'

const labels={
 ring:['Centro del círculo','Circle center'],face:['Centro de la cara','Face center'],center:['Centro del objeto','Object center'],
 cardinal:['Punto del círculo','Circle point'],rim:['Borde circular cercano','Nearest rim point'],edge:['Punto de la arista','Nearest edge point'],
 midpoint:['Mitad de la arista','Edge midpoint'],free:['Punto pulsado','Picked point'],vertex:['Vértice cercano','Nearest vertex']
}
const inside=(child,root)=>{for(let o=child;o;o=o.parent)if(o===root)return true;return false}
const matrix=({p,q,s})=>new T.Matrix4().compose(new T.Vector3().fromArray(p),new T.Quaternion().fromArray(q),new T.Vector3().fromArray(s))

export function snapPanel({view,icon,esc,label,read,accept,practice,restore}){
 const host=document.createElement('section')
 host.id='objectSnapPanel';host.hidden=true;host.setAttribute('translate','no')
 document.querySelector('#right').append(host)
 const $=q=>host.querySelector(q),canvas=view.renderer.domElement,overlay=mountSnapOverlay(view)
 const ray=new T.Raycaster(),ndc=new T.Vector2()
 let pair=[],active=0,mode,aligned,attach,queue,solution,error,armed=false,last,previous
 const isPart=o=>!!o&&o!==read().world&&o!==view.root&&o.visible&&!o.userData.joint&&!o.userData.light&&!o.userData.medium&&!o.userData.personPart&&
  (o.isMesh&&o.geometry?.attributes.position||o.children?.some(c=>c.isMesh||c.isGroup))
 function legal(a,b){return !a||!b||(!inside(a,b)&&!inside(b,a))}
 function visible(o){for(;o;o=o.parent)if(!o.visible)return false;return true}
 const unit=()=>read().doc.unit||1
 const fmt=value=>Number((value*unit()*1000).toFixed(2)).toLocaleString(t('es-ES','en-US'),{maximumFractionDigits:2})
 function name(c,i,all){
  if(c.kind==='side'){
   const a=c.axis.toUpperCase(),s=(c.sign>0?'+':'−')+a
   return a===read().doc.axis?(c.sign>0?t('Centro superior','Top center'):t('Centro inferior','Bottom center'))+' ('+s+')':t('Centro lateral','Side center')+' ('+s+')'
  }
  const key=c.kind
  if(key==='ring'&&c.radius)return t('Centro de aro','Circle center')+' · Ø '+fmt(2*c.radius)+' mm'
  const n=all.slice(0,i+1).filter(v=>v.kind===key).length
  return t(...(labels[key]||labels.free))+(all.filter(v=>v.kind===key).length>1?' '+n:'')
 }
 // A tree selection has no picked triangle. Probe the end face off-center
 // so a hollow tube can expose its inner and outer rims as well.
 function rims(o,anchors,face){
  if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||face?.kind!=='side')return []
  const lateral=anchors.find(a=>a.kind==='side'&&a.axis!==face.axis)
  const span=lateral.point.clone().sub(anchors[0].point)
  if(!span.lengthSq())return []
  const cast=new T.Raycaster()
  cast.ray.direction.copy(face.normal).negate()
  for(const r of [.97,.7,.25]){
   cast.ray.origin.copy(face.point).addScaledVector(span,r).addScaledVector(face.normal,span.length()*.1)
   const hit=cast.intersectObject(o,false)[0]
   if(!hit)continue
   const candidates=snapCandidates(o,hit)
   if(candidates[0]?.kind!=='ring'||candidates[0].normal.dot(face.normal)<.99)return []
   return candidates.filter(c=>c.kind==='ring'||c.kind==='cardinal')
  }
  return []
 }
 // Use a pixel tolerance independent of scene scale and camera projection.
 // A click in the interior selects the face center. Points close to a
 // quadrant, rim or polygon edge take priority over that default.
 function closest(anchors,hit){
  if(!hit?.point||!anchors.length)return anchors[0]
  const base=hit.point.clone().project(view.camera),size=canvas.getBoundingClientRect()
  const distance=a=>{
   const xy=a.point.clone().project(view.camera)
   return Math.hypot((base.x-xy.x)*size.width,(base.y-xy.y)*size.height)/2
  }
  const circle=anchors.some(a=>a.kind==='ring')
  for(const kind of circle?['ring','cardinal','rim']:['face','vertex','midpoint','edge']){
   const near=anchors.filter(a=>a.kind===kind&&distance(a)<=7)
   if(near.length)return near.sort((a,b)=>distance(a)-distance(b))[0]
  }
  return anchors[0]
 }
 function source(o,i,hit){
  const anchors=snapCandidates(o,hit)
  if(!anchors.length)return
  let chosen=closest(anchors,hit)
  if(!hit){
   const axis=read().doc.axis.toLowerCase(),up=new T.Vector3()
   up[axis]=i===0?-1:1
   const faces=anchors.filter(a=>a.kind==='side'&&a.normal)
   if(faces.length)chosen=faces.sort((a,b)=>up.dot(b.normal)-up.dot(a.normal))[0]
   anchors.push(...rims(o,anchors,chosen))
  }
  return {object:o,anchors,chosen}
 }
 function compute(){
  solution=null;error=''
  const [a,b]=pair
  if(!a||!b)return
  try{
   const pose=snapPose(a.object,a.chosen,b.chosen,aligned&&!!a.chosen.normal&&!!b.chosen.normal)
   if(!pose||![...pose.p,...pose.q,...pose.s].every(Number.isFinite))throw Error(t('Transformación no válida.','Invalid transform.'))
   const world=a.object.parent.matrixWorld.clone().multiply(matrix(pose))
   solution={pose,world}
  }catch(e){error=e.message}
 }
 function draw(hover=null,candidates=[]){
  const [a,b]=pair
  overlay.update({source:a?.chosen||null,target:b?.chosen||null,hover,candidates,object:a?.object||null,matrix:solution?.world||null})
 }
 function setMark(){
  for(const el of document.querySelectorAll('#tree .snapA,#tree .snapB'))el.classList.remove('snapA','snapB')
  if(!armed)return
  pair.forEach((s,i)=>s&&document.querySelector('#tree .row[data-id="'+s.object.uuid+'"]')?.classList.add(i?'snapB':'snapA'))
 }
 function card(s,i){
  const c=s?.chosen,xyz=c?.point.toArray().map(fmt).join(' · ')
  const opts=s?.anchors.map((a,n)=>'<option value="'+n+'" '+(a===c?'selected':'')+'>'+esc(name(a,n,s.anchors))+'</option>').join('')
  return '<div class="snapCard '+(active===i?'picking':'')+'"><button data-pick="'+i+'" aria-pressed="'+(active===i)+'"><b>'+('AB'[i])+'</b><span><small>'+
   (i?t('Destino','Target'):t('Pieza que se mueve','Moving part'))+'</small><strong>'+esc(s?label(s.object):t('Elige una pieza','Pick a part'))+'</strong></span>'+icon('Crosshair',16)+'</button>'+
   (c?'<select id="snapAnchor'+i+'" aria-label="'+(i?t('Punto de destino','Target point'):t('Punto de origen','Source point'))+'">'+opts+'</select>'+
    '<div class="snapCoords">'+xyz+' mm</div>'+
    (c.normal?'<button data-opposite="'+i+'">'+icon('FlipVertical2',14)+t('Cara opuesta','Opposite face')+'</button>':''):'')+'</div>'
 }
 function render(){
  if(!armed)return
  const [a,b]=pair,canAlign=!!(a?.chosen?.normal&&b?.chosen?.normal)
  const hint=active===0?t('Elige la pieza A en el visor o en el árbol.','Pick moving part A in the viewport or tree.'):
   active===1?t('Pulsa una cara de B o elige la pieza en el árbol.','Click a face on B or pick the part in the tree.'):
   t('Vista previa. Pulsa A o B para elegir otra cara.','Preview. Select A or B to pick another face.')
  const distance=solution?fmt(a.chosen.point.distanceTo(b.chosen.point))+' mm':''
  host.innerHTML='<div class="snapHeading">'+icon('Magnet',18)+'<strong>'+t('Ajustar objetos','Snap objects')+'</strong><button id="snapClose" title="'+t('Cancelar','Cancel')+' (Esc)">'+icon('X',16)+'</button></div>'+
   '<p role="status">'+hint+'</p><div class="snapCards">'+card(a,0)+card(b,1)+'</div>'+
   '<div class="snapActions"><button id="snapSwap" '+(b?'':'disabled')+'>'+icon('ArrowLeftRight',14)+t('Intercambiar','Swap')+'</button><button id="snapRestart">'+icon('RotateCcw',14)+t('Reiniciar','Reset')+'</button></div>'+
   '<label><input id="snapAlign" type="checkbox" '+(aligned?'checked':'')+(canAlign||!b?'':' disabled')+'> '+t('Alinear caras','Align faces')+'</label>'+
   '<label><input id="snapAttach" type="checkbox" '+(attach?'checked':'')+'> '+t('Mantener anclado','Keep attached')+'</label>'+
   '<p>'+t('Al anclar, A seguirá el movimiento de B.','With attachment enabled, A follows B when it moves.')+'</p>'+
   '<div class="snapError" role="alert">'+esc(error)+'</div>'+
   '<button class="btn accent" id="snapApply" '+(solution?'':'disabled')+'>'+icon('Check',16)+t('Aplicar ajuste','Apply snap')+'<small>'+distance+'</small></button>'+
   '<details '+(!a?'open':'')+'><summary>'+t('Cómo ajustar una tapa','How to fit a lid')+'</summary><p>'+t('Escoge el centro inferior de la tapa y el superior del tubo. Al pulsar una cara circular se muestran el centro y puntos del borde.','Choose the bottom center of the lid and the top center of the tube. Click a circular face to reveal its center and rim points.')+'</p><button id="snapPractice">'+icon('Plus',15)+t('Añadir tapa y tubo','Add lid and tube')+'</button></details>'
  $('#snapClose').onclick=()=>close()
  $('#snapRestart').onclick=()=>{pair=[];active=0;update()}
  $('#snapSwap').onclick=()=>{pair.reverse();active=-1;update()}
  $('#snapAlign').onchange=e=>{aligned=e.target.checked;update()}
  $('#snapAttach').onchange=e=>{attach=e.target.checked}
  $('#snapApply').onclick=apply
  $('#snapPractice').onclick=()=>{close();practice()}
  for(const i of [0,1]){
   const btn=$('[data-pick="'+i+'"]')
   btn.onclick=()=>{active=i;render();draw(null,pair[i]?.anchors||[])}
   const s=pair[i]
   if(!s)continue
   const select=$('#snapAnchor'+i)
   select.onchange=()=>{s.chosen=s.anchors[+select.value];active=pair[1-i]?-1:1-i;update()}
   select.onfocus=()=>draw(null,s.anchors)
   select.onblur=()=>{if(armed)draw()}
   const btnFlip=$('[data-opposite="'+i+'"]')
   if(btnFlip)btnFlip.onclick=()=>{
    const flipped=s.chosen.opposite||oppositeSnap(s.object,s.chosen)
    if(!flipped)return warn(t('Elige el centro o el borde de una cara.','Pick a face center or a rim point.'))
    let found=s.anchors.find(x=>x.point.distanceToSquared(flipped.point)<1e-14&&x.normal?.dot(flipped.normal)>.99)
    if(!found){found={...flipped,opposite:s.chosen};s.anchors.push(found)}
    s.chosen=found;active=pair[1-i]?-1:1-i;update()
   }
  }
  setMark()
 }
 function update(){
  const parts=pair.filter(Boolean).map(s=>s.object)
  view.select(null,parts.length?parts:null)
  compute();render();draw()
 }
 function warn(msg){if(armed)$('.snapError').textContent=msg}
 function pick(o,hit){
  if(!armed)return false
  if(!o)return true
  const i=active===-1?(o===pair[0]?.object?0:1):o===pair[0]?.object&&!pair[1]?0:active
  if(!isPart(o)||!visible(o)){warn(t('Elige una pieza visible con geometría.','Choose a visible part with geometry.'));return true}
  if(!legal(o,pair[1-i]?.object)){warn(t('Elige dos piezas independientes.','Pick two independent parts.'));return true}
  if(i===0&&(o.userData.operator?.auto||o.userData.clamp)){warn(t('Desactiva el control automático o suelta el anclaje de A.','Disable automatic control or release the attachment on A.'));return true}
  try{
   const entry=source(o,i,hit)
   if(!entry)return true
   pair[i]=entry;active=pair[1-i]?-1:1-i
   update()
  }catch(e){warn(e.message)}
  return true
 }
 function apply(){
  if(!solution||!armed)return
  const [a,b]=pair
  if(!legal(a.object,b.object)||!visible(a.object)||!visible(b.object))return warn(t('Comprueba las piezas.','Check both parts.'))
  compute()
  if(!solution)return warn(error)
  try{accept(a.object,b.object,solution.pose,attach)}
  catch(e){warn(e.message)}
 }
 function hover(){
  queue=null
  if(!armed||!last||active<0)return
  const rect=canvas.getBoundingClientRect()
  ndc.set((last.clientX-rect.left)*2/rect.width-1,1-(last.clientY-rect.top)*2/rect.height)
  ray.setFromCamera(ndc,view.camera)
  const other=pair[0]&&pair[1]?pair[1-active]?.object:null,meshes=[]
  view.root.traverseVisible(o=>{if(o.isMesh&&!o.isSkinnedMesh&&!inside(o,other))meshes.push(o)})
  const hit=ray.intersectObjects(meshes,false)[0]
  if(!hit)return draw()
  const object=hit.object.parent?.userData.part&&!last.altKey?hit.object.parent:hit.object
  if(!isPart(object)||!legal(object,other))return draw()
  const candidates=snapCandidates(object,hit)
  draw(closest(candidates,hit),candidates)
 }
 function move(e){if(!armed||active<0||e.buttons)return;last=e;queue??=requestAnimationFrame(hover)}
 function leave(){last=null;if(armed)draw()}
 function open(objects=[]){
  if(armed)close()
  previous=view.mode
  view.setTool('select')
  armed=true;mode=read().doc;aligned=true;attach=false;active=0;pair=[];host.hidden=false
  document.body.classList.add('snapping')
  document.querySelector('#objectSnap').setAttribute('aria-pressed','true')
  canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerleave',leave)
  update()
  for(const o of objects.slice(0,2))if(isPart(o))pick(o)
 }
 function close(){
  if(!armed)return
  armed=false;pair=[];last=null;solution=null
  if(queue!=null)cancelAnimationFrame(queue)
  queue=null
  canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerleave',leave)
  overlay.clear();host.hidden=true;host.replaceChildren()
  document.body.classList.remove('snapping')
  document.querySelector('#objectSnap').setAttribute('aria-pressed','false')
  setMark();view.setTool(previous)
  if(read().doc===mode)restore()
  mode=null
 }
 host.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close()}
 }
 document.addEventListener('easy-twin-language',render)
 return {open,close,pick,setMark,apply,get active(){return armed}}
}
