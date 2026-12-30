import {cachedTools,discoverTools,lookupTool,graspTools,axes,mountID,publisher,downloadLink} from '../catalog/effectors.js'
import {t} from './language.js'

const label=o=>o.userData.label||o.name
const robotName=({object:o,type})=>type==='arm'?label(o.parent):type==='flange'?label(o.parent)+' / '+label(o):label(o)
const opening={'hand-e':50,'2f-85':85,'2f-140':140}
const normalize=s=>s.toLowerCase().replace(/[-_ ]/g,'')
function use(r,id){
 if(r.type==='fanuc')return t('Montaje visual en J6. Para ejecutar el ciclo de cajas de R03 con cuRobo, vuelve a montar las ventosas de Easy Twin.','Visual mount on J6. To run the R03 carton cycle with cuRobo, refit the Easy Twin suction cups.')
 if(r.type!=='panda')return t('Montaje visual a tamaño real. La herramienta sigue la brida del brazo.','Full-size visual mount. The tool follows the wrist flange.')
 if(id==='hand-e'&&r.object.userData.pandaCell.mode==='color')return t('Los cubos de 54 mm superan la apertura de 50 mm. Usa una 2F para recogerlos.','The 54 mm cubes exceed the 50 mm opening. Use a 2F to pick them up.')
 if(graspTools.includes(id))return t('Agarre cinemático · ','Kinematic grasp · ')+opening[id]+t(' mm de apertura nominal. Toma una nueva foto tras el cambio.',' mm nominal opening. Take a new photo after swapping tools.')
 if(['egk-25','egu-50','ezu-35'].includes(id))return t('El paquete original no incluye dedos de contacto. Solo montaje visual.','The original package has no contact fingers. Visual mount only.')
 if(id.startsWith('simready:'))return t('Al montar, el Panda comprueba las articulaciones y la apertura. Verás en Propiedades si permite el agarre.','On mounting, the Panda checks the joints and opening. Properties shows whether the tool can grasp.')
 return t('Montaje visual. Puedes mover el brazo con la herramienta. El agarre automático requiere un controlador compatible.','Visual mount. You can move the arm with this tool. Automatic grasping requires a compatible controller.')
}

export function chooseTool({initial,robots,current,options,presets,thumbs,loadPreviews,install,dialog,modal,icon,esc}){
 let robot=initial,items=cachedTools(),local=false,selected,choice,task,busy=false
 const life=new AbortController()
 const installed=()=>current(robot)
 const mount=t('Montar herramienta','Mount tool')
 dialog(t('Catálogo de efectores finales','End effector catalog'),'<div id="effectorPicker" translate="no"></div>',mount,null,true)
 modal.style.width='min(1010px,96vw)'
 const host=modal.querySelector('#effectorPicker'),ok=modal.querySelector('[data-act=ok]')
 const $=q=>host.querySelector(q)
 const refreshLabel=t('Actualizar catálogo','Refresh catalog')
 host.innerHTML=`<div class="effTop"><label>Robot<select id="effRobot">${robots.map((o,i)=>`<option value="${i}" ${o===robot?'selected':''}>${esc(robotName(o))}</option>`).join('')}</select></label>
   <div class="effSource"><button type="button" data-tab="sim">SimReady Central <span></span></button><button type="button" data-tab="local">Easy Twin</button></div></div>
  <div class="effLayout"><div class="effBrowse">
   <div class="effFilters"><label>${icon('Search',16)}<input type="search" id="effQuery" placeholder="${t('Buscar modelo o fabricante','Search by model or manufacturer')}" aria-label="${t('Buscar herramienta','Find a tool')}"></label>
    <select id="effVendor" aria-label="${t('Publicador','Publisher')}"></select>
    <button id="effRefresh" type="button" aria-label="${refreshLabel}" title="${refreshLabel}">${icon('RefreshCw',15)}</button></div>
   <div class="effOptions"></div></div>
   <div class="effDetails"></div>
  </div>
  <div class="effStatus" role="status" aria-live="polite"></div>`
 const list=$('.effOptions'),details=$('.effDetails'),status=$('.effStatus'),query=$('#effQuery'),vendor=$('#effVendor')
 function statusLine(text,error=false){
  status.classList.toggle('warn',error);status.textContent=text
 }
 function candidates(){
  if(local)return presets[robot.type].map(id=>({id,name:t(...options[id]),description:t(...options[id].slice(2))}))
  const mounted=lookupTool(installed())
  if(mounted&&!items.some(item=>item.url===mounted.url))return [mounted,...items]
  return items
 }
 function picture(item,large=false){
  const src=item.image||thumbs.get(item.id)
  return src?`<img src="${esc(src)}" alt="" ${large?'':'loading="lazy"'} ${item.image?.startsWith('https:')?'crossorigin="anonymous" referrerpolicy="no-referrer"':''}>`:icon(item.id==='empty'?'Unplug':'Grab',30)
 }
 host.addEventListener('error',e=>{
  if(e.target.tagName==='IMG')e.target.outerHTML=icon('Grab',30)
 },true)
 const source=item=>item.dataset?publisher(item):'Easy Twin'
 function mark(){
  ok.disabled=busy||!selected||choice===installed()
  for(const b of list.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===selected?.id))
 }
 function detail(item,id=item?.id){
  selected=item;choice=id;mark()
  if(!item){details.innerHTML='';return}
  const record=lookupTool(id)
  const controls=item.axis?`<div class="effAxis">
   <label>${t('Eje hacia la punta','Tip axis')}<select id="effAxis">${axes.map(a=>`<option ${record.axis===a?'selected':''} value="${a}">${a==='auto'?'Auto':a}</option>`).join('')}</select></label>
   <label>${t('Giro','Roll')}<select id="effRoll">${[0,90,180,270].map(a=>`<option value="${a}" ${record.roll===a?'selected':''}>${a}°</option>`).join('')}</select></label></div>`:''
  details.innerHTML=`<div class="effHero">${picture(item,true)}</div>
   <div class="effSpecs"><div class="effMaker">${esc(source(item))}${record?' · OpenUSD · 1:1':''}</div>
   <h3>${esc(item.name)}</h3>
   <p>${esc(record?use(robot,item.id):item.description)}</p>${controls}
   ${record?`<div class="effLinks"><a href="${esc(item.url)}" rel="noopener noreferrer" target="_blank">${t('Origen','Source')} · ${item.rev.slice(0,7)} ${icon('ExternalLink',11)}</a>
    <a href="${esc(item.remote?downloadLink(item):'effectors/'+item.id+'.zip')}" download rel="noopener noreferrer" target="_blank">${icon('Download',12)} USD</a></div>`:''}</div>`
  if(controls)details.onchange=()=>{
   choice=mountID(item,$('#effAxis').value,+$('#effRoll').value);mark()
  }
 }
 function filter(reset=false){
  const all=candidates(),q=normalize(query.value)
  const rows=all.filter(i=>(local||!vendor.value||source(i)===vendor.value)&&normalize(i.name+' '+source(i)+' '+(i.folder||'')).includes(q))
  const old=lookupTool(installed())
  const match=i=>i.id===installed()||i.url&&i.url===old?.url
  list.innerHTML=rows.map(i=>`<button type="button" data-tool="${esc(i.id)}">
   <span class="effImage">${picture(i)}${match(i)?`<small>${t('Montada','Mounted')}</small>`:''}<span class="effCheck">${icon('Check',13)}</span></span>
   <span class="effDesc"><strong>${esc(i.name)}</strong><small>${esc(source(i))}${robot.type==='panda'&&graspTools.includes(i.id)?' · '+opening[i.id]+' mm':''}</small></span></button>`).join('')||
   `<div class="effEmpty">${t('Sin coincidencias. Cambia la búsqueda o el publicador.','No matches. Change the search or publisher.')}</div>`
  const keep=!reset&&rows.find(i=>i.id===selected?.id)
  const pick=keep||rows.find(match)||rows[0]
  detail(pick,keep?choice:pick&&match(pick)?installed():pick?.id)
  if(reset)list.scrollTop=0
  if(reset&&pick&&match(pick))list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  list.onclick=e=>{
   const b=e.target.closest('[data-tool]')
   if(!b)return
   const item=rows.find(i=>i.id===b.dataset.tool)
   if(item)detail(item,match(item)?installed():item.id)
  }
 }
 function draw(reset=false){
  if(reset){query.value='';vendor.value=''}
  const before=vendor.value
  vendor.innerHTML=`<option value="">${t('Todos los publicadores','All publishers')}</option>`+[...new Set(candidates().map(source))].sort().map(v=>`<option>${esc(v)}</option>`).join('')
  vendor.value=before
  vendor.hidden=local
  $('.effSource span').textContent=items.length
  for(const b of host.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(local===(b.dataset.tab==='local')))
  filter(reset)
  if(local)loadPreviews(presets[robot.type]).then(()=>{if(local&&!life.signal.aborted)filter()}).catch(()=>{})
 }
 async function refresh(){
  task?.abort()
  const controller=task=new AbortController()
  statusLine(t('Consultando SimReady Central…','Checking SimReady Central…'))
  try{
   const next=await discoverTools(AbortSignal.any([controller.signal,life.signal]))
   if(busy||life.signal.aborted||controller.signal.aborted)return
   items=next;draw()
   statusLine(items.length+t(' modelos · SimReady Central actualizado',' models · SimReady Central up to date'))
  }catch{
   if(!controller.signal.aborted&&!life.signal.aborted)statusLine(t('No se pudo actualizar. Se conserva el catálogo disponible.','Refresh failed. Showing the available catalog.'),true)
  }
 }
 $('#effRobot').onchange=e=>{robot=robots[+e.target.value];draw(true)}
 for(const b of host.querySelectorAll('[data-tab]'))b.onclick=()=>{local=b.dataset.tab==='local';draw(true)}
 query.oninput=vendor.onchange=()=>{filter();list.scrollTop=0}
 $('#effRefresh').onclick=refresh
 ok.onclick=async()=>{
  if(ok.disabled||!choice)return
  busy=true;ok.disabled=true;task?.abort();host.inert=true
  ok.textContent=t('Montando…','Mounting…');statusLine(t('Cargando herramienta…','Loading tool…'))
  try{
   await install(robot,choice,life.signal,statusLine)
   if(host.isConnected&&modal.open)modal.close()
  }catch(e){
   if(!life.signal.aborted)statusLine(e.message,true)
  }finally{busy=false;host.inert=false;ok.textContent=mount;mark()}
 }
 modal.addEventListener('close',()=>life.abort(),{once:true})
 draw(true);refresh()
}
