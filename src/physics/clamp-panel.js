const modes=[
 ['rigid','Rígido','Lock','Posición y giro'],
 ['point','Solo posición','Move3d','Sin copiar el giro'],
 ['ground','Con ruedas','Truck','Altura constante']
]
const hands=[['none','Origen','Crosshair'],['left','Mano izquierda','Hand'],['right','Mano derecha','Hand']]
const vectors={point:'Objeto',localAnchor:'Ancla',offset:'Desplazamiento'}
const axes=['X','Y','Z']
const clean=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim()
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const number=(n,d=5)=>n.toLocaleString('es-ES',{maximumFractionDigits:d,useGrouping:false})
const units=u=>({1:'m',.1:'dm',.01:'cm',.001:'mm'})[u]||`1 u = ${number(u,9)} m`
const named=(list,id)=>list.find(([key])=>key===id)?.[1]||''

// Keep the scene index in memory. Rendering thousands of options for a
// large assembly would otherwise dominate input latency in this dialog.
function lookup({dialog,key,choose,available,icon}){
 const input=dialog.querySelector('#cl-'+key)
 const list=dialog.querySelector('#cl-'+key+'-list')
 const path=dialog.querySelector('#cl-'+key+'-path')
 let current=null,matches=[],cursor=-1
 function hide(){
  list.hidden=true
  input.setAttribute('aria-expanded','false')
  input.removeAttribute('aria-activedescendant')
 }
 function set(item){
  current=item||null
  input.value=item?.name||''
  path.textContent=item?.path||item?.name||'Busca por nombre o ruta'
  path.title=path.textContent
  hide()
 }
 function mark(i){
  if(!matches.length)return
  list.children[cursor]?.setAttribute('aria-selected','false')
  cursor=Math.min(Math.max(0,i),matches.length-1)
  const slot=list.children[cursor]
  slot.setAttribute('aria-selected','true')
  input.setAttribute('aria-activedescendant',slot.id)
  if(slot.offsetTop<list.scrollTop)list.scrollTop=slot.offsetTop
  else if(slot.offsetTop+slot.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=slot.offsetTop+slot.offsetHeight-list.clientHeight
 }
 function show(term=''){
  const tokens=clean(term).split(/\s+/).filter(Boolean)
  const prefix=clean(term)
  const rows=available().filter(o=>tokens.every(t=>o.search.includes(t)))
  const rank=o=>(prefix&&o.lower===prefix?0:prefix&&o.lower.startsWith(prefix)?2:4)+(key==='anchor'&&o.person?0:1)
  rows.sort((a,b)=>rank(a)-rank(b))
  matches=rows.slice(0,60)
  cursor=-1
  list.innerHTML=matches.map((o,i)=>`<div role="option" id="cl-${key}-${i}" data-index="${i}" aria-selected="false">
   ${icon(o.person?'PersonStanding':'Box',16)}<div><b>${esc(o.name)}</b><small>${esc(o.path||o.id)}</small></div>
   ${o.id===current?.id?icon('Check',14):''}</div>`).join('')+
   (rows.length>matches.length?`<small>Se muestran 60 de ${rows.length}. Precisa la búsqueda.</small>`:
    rows.length?'':'<small>No hay coincidencias.</small>')
  list.hidden=false;list.scrollTop=0;input.setAttribute('aria-expanded','true')
  if(!matches.length)input.removeAttribute('aria-activedescendant')
  else mark(term?0:matches.findIndex(o=>o.id===current?.id))
 }
 function commit(item){
  const prior=current
  set(item)
  if(prior?.id!==item?.id)choose(item)
 }
 input.onfocus=()=>{input.select();show()}
 input.onclick=()=>{if(list.hidden){input.select();show()}}
 input.oninput=()=>{
  // Invalidate a previous pick while searching. Never submit the old UUID
  // under the name of a different object.
  show(input.value)
 }
 input.onkeydown=e=>{
  if(e.isComposing)return
  if(e.key==='Escape'&&!list.hidden){e.preventDefault();set(current);return}
  if(e.key==='Enter'&&!list.hidden){
   e.preventDefault()
   if(matches[cursor])commit(matches[cursor])
   return
  }
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault()
   if(list.hidden)show()
   else mark(cursor+(e.key==='ArrowDown'?1:-1))
  }
 }
 input.onblur=()=>{
  if(list.hidden)return
  if(input.value===current?.name){hide();return}
  const typed=clean(input.value)
  const exact=matches.filter(o=>o.lower===typed||clean(o.path)===typed||clean(o.id)===typed)
  if(exact.length===1)commit(exact[0])
  else{
   commit(null)
   if(typed)path.textContent='Elige un resultado de la lista.'
  }
 }
 list.onpointerdown=e=>{if(e.pointerType!=='touch')e.preventDefault()}
 list.onmousedown=e=>e.preventDefault()
 list.onclick=e=>{
  const option=e.target.closest('[data-index]')
  if(option&&matches[option.dataset.index])commit(matches[option.dataset.index])
 }
 return {set,hide,get id(){return current&&input.value===current.name?current.id:''}}
}

export function mountClamps({icon,read,apply}){
 const dialog=document.createElement('dialog')
 dialog.id='clampPanel'
 dialog.setAttribute('aria-labelledby','clTitle')
 const get=s=>dialog.querySelector(s)
 function search(key,title,placeholder){
  return `<div class="clPicker">
   <label for="cl-${key}">${title}</label>
   <div>${icon('Search',15)}<input type="search" id="cl-${key}" placeholder="${placeholder}" autocomplete="off" spellcheck="false"
    role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="cl-${key}-list" aria-describedby="cl-${key}-path"></div>
   <small id="cl-${key}-path"></small>
   <div role="listbox" aria-label="${title}" id="cl-${key}-list" hidden></div></div>`
 }
 function options(name,title,rows){
  return `<fieldset class="clCards" id="cl-${name}"><legend>${title}</legend><div>${rows.map(([key,label,ic,sub])=>
   `<label><input type="radio" name="${name}" id="cl-${key}" value="${key}"><span>${icon(ic,16)}${label}${sub?`<small>${sub}</small>`:''}</span></label>`).join('')}</div></fieldset>`
 }
 function vector(k){
  return `<div id="cl-${k}"><span>${vectors[k]}</span>${axes.map(a=>
   `<label><span>${a}</span><input id="cl-${k}-${a}" aria-label="${vectors[k]} ${a}" type="number" step="any" inputmode="decimal" required></label>`).join('')}</div>`
 }
 dialog.innerHTML=`<form novalidate>
  <div class="clHead">${icon('Link',19)}<h2 id="clTitle">Clamp · Anclaje</h2>
   <button id="clCount" type="button" aria-controls="clList"></button>
   <button type="button" id="clClose" aria-label="Cerrar" title="Cerrar (Esc)">${icon('X',17)}</button>
  </div>
  <fieldset id="clBody">
   <div class="clMain">
    <div class="clPickers">${search('object','Objeto a anclar','Caja, carro…')}${icon('ArrowRight',17)}${search('anchor','Sigue a','Persona, robot…')}</div>
    ${options('hand','Punto de la persona',hands)}
    ${options('mode','Movimiento',modes)}
    <div class="clKeep">
     <label><input id="clKeep" type="checkbox" checked>Mantener desplazamiento</label>
     <p id="clHint"></p>
    </div>
    <details id="clFine">
     <summary>${icon('ChevronRight',15)}Puntos de ajuste <small id="clUnits"></small></summary>
     <div class="clXYZ">${Object.keys(vectors).map(vector).join('')}</div>
     <div class="clNote"><p id="clPointHint"></p><button id="clZero" type="button">${icon('RotateCcw',14)}Poner a cero</button></div>
    </details>
   </div>
   <section id="clList" aria-label="Anclajes de la escena" tabindex="-1"><h3>Anclajes</h3><div id="clItems"></div></section>
  </fieldset>
  <div class="clFoot">
   <p role="status" id="clStatus"></p>
   <button class="btn" type="button" id="clCancel">Cancelar</button>
   <button class="btn accent" type="submit" id="clApply"></button>
  </div>
 </form>`
 document.body.append(dialog)
 const form=get('form'),body=get('#clBody'),items=get('#clItems'),status=get('#clStatus'),save=get('#clApply')
 const keep=get('#clKeep'),fine=get('#clFine')
 let objects=[],byId=new Map(),clamps=[],busy=false,unit=1,axis='Z'
 const object=lookup({dialog,key:'object',icon,available:()=>objects,choose:o=>{
  const prior=clamps.find(c=>c.id===o?.id)
  if(prior)load(prior)
  else{
   if(o&&anchor.id===o.id)anchor.set(null)
   update()
  }
 }})
 const anchor=lookup({dialog,key:'anchor',icon,available:()=>objects.filter(o=>o.id!==object.id),choose:()=>{
  get('#cl-none').checked=true
  update()
 }})
 function note(text='',error=false){
  status.textContent=text
  status.classList.toggle('clError',error)
 }
 function lock(flag){
  busy=flag
  for(const node of [body,save,get('#clClose'),get('#clCancel')])node.disabled=flag
  form.setAttribute('aria-busy',String(flag))
 }
 function refresh(){
  const data=read()
  axis=data.axis||'Z';unit=data.unit||1
  clamps=data.clamps||[]
  objects=data.objects.map(o=>({...o,lower:clean(o.name),search:clean([o.name,o.path,o.id,o.person?'persona humanoide':''].join(' '))}))
  byId=new Map(objects.map(o=>[o.id,o]))
  get('#clUnits').textContent=units(unit)+' · '+axis+' vertical'
  get('#clCount').textContent=clamps.length+' '+(clamps.length===1?'anclaje':'anclajes')
  get('#clCount').disabled=!clamps.length
  items.innerHTML=clamps.map((c,i)=>{
   const a=byId.get(c.id),b=byId.get(c.anchor)
   const residual=c.active&&Number.isFinite(c.residualMm)&&c.residualMm>.05?' · '+number(c.residualMm,2)+' mm':''
   const detail=c.active?modes.find(([k])=>k===c.mode)?.[1]||'Activo':c.error||'Inactivo'
   const hand=c.hand==='left'?' · Izq.':c.hand==='right'?' · Der.':''
   return `<div class="clItem ${c.active?'':'clInactive'}">
    <button type="button" data-load="${i}" title="Editar anclaje" aria-label="Editar anclaje de ${esc(a?.name||c.id)}">
     <b>${esc(a?.name||c.id)}</b>${icon('Pencil',12)}
     <span>${icon('CornerDownRight',13)}<span>${esc(b?.name||c.anchor)}${hand}</span></span>
     <small title="${esc(detail+residual)}">${esc(detail+residual)}</small>
    </button>
    <button type="button" data-release="${i}" aria-label="Soltar ${esc(a?.name||c.id)}">${icon('Unlink',13)}Soltar</button>
   </div>`
  }).join('')||`<div class="clEmpty">${icon('Link',22)}<span>Aún no hay anclajes en esta escena.</span></div>`
  return data.selected
 }
 function coordinates(key){
  return axes.map(a=>get('#cl-'+key+'-'+a))
 }
 function setPoints(values={}){
  for(const key of Object.keys(vectors))coordinates(key).forEach((el,i)=>el.value=String(values[key]?.[i]??0))
 }
 function load(c={}){
  object.set(byId.get(c.id));anchor.set(byId.get(c.anchor))
  get('#cl-'+(named(modes,c.mode)?c.mode:'rigid')).checked=true
  get('#cl-'+(named(hands,c.hand)?c.hand:'none')).checked=true
  keep.checked=c.keepOffset!==false
  setPoints(c)
  fine.open=false
  update()
 }
 function update(){
  const person=!!byId.get(anchor.id)?.person
  get('#cl-hand').hidden=!person
  if(!person)get('#cl-none').checked=true
  const onHand=person&&!get('#cl-none').checked
  const key=onHand?'Mano':'Ancla'
  get('#cl-localAnchor span').textContent=key
  coordinates('localAnchor').forEach((el,i)=>el.setAttribute('aria-label',key+' '+axes[i]))
  get('#cl-offset').hidden=keep.checked
  for(const el of coordinates('offset'))el.disabled=keep.checked
  get('#clHint').textContent=keep.checked?'Conserva la separación inicial entre los dos puntos.':
   get('#cl-ground').checked?'Alinea los puntos en el suelo sin cambiar la altura del objeto.':'Al anclar, el objeto se moverá para alinear los puntos.'
  get('#clPointHint').textContent=onHand?'Coordenadas locales. En la mano, +Z apunta a los dedos y +Y al pulgar.':'Cada punto usa coordenadas locales. El desplazamiento sigue los ejes del ancla.'
  const current=clamps.findIndex(c=>c.id===object.id)
  for(const [i,row] of [...items.children].entries())row.classList.toggle('clCurrent',i===current)
  save.innerHTML=icon(current===-1?'Link':'Check',15)+(current===-1?'Anclar':'Actualizar')
  note()
 }
 async function release(c){
  if(busy||!c)return
  lock(true);note()
  try{
   const name=byId.get(c.id)?.name||'Objeto'
   await apply('clamp.release',{id:c.id})
   refresh();update();note('Anclaje retirado · '+name)
  }catch(error){note(error.message,true)}
  finally{lock(false)}
 }
 items.onclick=e=>{
  const b=e.target.closest('button')
  if(!b||busy)return
  if(b.dataset.release!==undefined)return release(clamps[b.dataset.release])
  if(b.dataset.load!==undefined){
   load(clamps[b.dataset.load])
   body.scrollTop=0
  }
 }
 function submitData(){
  if(!byId.has(object.id))throw Error('Elige el objeto que debe seguir el movimiento.')
  if(!byId.has(anchor.id))throw Error('Elige un ancla de la lista.')
  if(object.id===anchor.id)throw Error('El objeto y el ancla deben ser diferentes.')
  const params={id:object.id,anchor:anchor.id,mode:get('input[name="mode"]:checked').value,
   hand:get('input[name="hand"]:checked').value,keepOffset:keep.checked}
  for(const key of Object.keys(vectors)){
   if(key==='offset'&&keep.checked)continue
   params[key]=coordinates(key).map(el=>{
    if(!Number.isFinite(el.valueAsNumber)){
     fine.open=true;el.focus()
     throw Error('Revisa las coordenadas del punto de ajuste.')
    }
    return el.valueAsNumber
   })
  }
  return params
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(busy||!dialog.open)return
  note()
  try{
   const params=submitData()
   lock(true)
   await apply('clamp.attach',params)
   dialog.close()
  }catch(error){note(error.message,true)}
  finally{lock(false)}
 }
 get('#clZero').onclick=()=>setPoints()
 get('#clCount').onclick=()=>{
  const list=get('#clList')
  list.scrollIntoView({block:'nearest'});list.focus({preventScroll:true})
 }
 for(const el of [keep,get('#cl-hand'),get('#cl-mode')])el.onchange=update
 get('#clClose').onclick=get('#clCancel').onclick=()=>{if(!busy)dialog.close()}
 dialog.addEventListener('keydown',e=>e.stopPropagation())
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
 dialog.addEventListener('close',()=>{object.hide();anchor.hide()})
 for(const type of ['dragenter','dragover','drop'])dialog.addEventListener(type,e=>{e.preventDefault();e.stopPropagation()})
 return function openClamps(){
  if(busy||dialog.open)return
  const selected=refresh()
  const c=clamps.find(x=>x.id===selected)
  load(c||(byId.get(selected)?.person?{anchor:selected}:{id:selected}))
  dialog.showModal();body.scrollTop=0;items.scrollTop=0
 }
}
