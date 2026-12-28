import {tankRoute} from '../physics/experiments.js'

const indices={tank:13,curtain:14,fill:15,source:16,preforms:17,carton:18,pack:19,strap:20,close:21}
const names={tank:'Cuba de agua',curtain:'Cortina de tiras',fill:'Dosificación',source:'Soplado de PET',preforms:'Carga de preformas',carton:'Alimentador de cartón',pack:'Encajonado · 3 + 3',strap:'Flejadora doble',close:'Cierre de solapas'}
export const processIndex=key=>indices[key]
export const processName=i=>i===1?'fill':Object.keys(indices).find(k=>indices[k]===i)
const fixed=(v,k=1)=>Number(v).toFixed(k).replace('.',',')
export function processData(doc,frame,key){
 if(!doc?.factory||!key)return null
 if(key==='tank')return {...tankRoute(frame),...doc.tank.at(frame)}
 if(key==='curtain')return doc.curtain?.read()
 if(['source','fill'].includes(key))return doc.line?.at(frame)
 if(['pack','strap','close'].includes(key))return doc.pack?.at(frame)
 const t=frame%150
 return {lot:Math.min(8,1+Math.floor(frame/150)),phase:t<6?'Toma por vacío':t<99?'Transporte':t<108?'Entrega':'Retorno'}
}
export function processPanel({$,icon,esc,view,config,replay,ride}){
 const host=$('#processPanel')
 let key='',last='',follow=false,tracking=false,rate=1,detail=false,lastTank
 function optics(enabled){
  view.renderer.twinRefraction=enabled&&!view.software
  if($('#waterLight'))$('#waterLight').checked=view.renderer.twinRefraction
  view.invalidate()
 }
 function zoom(active){
  if(key!=='tank')return
  const p=lastTank||tankRoute(0),t=view.orbit.target,c=view.camera
  detail=active;follow=true
  t.set(p.x,p.y,active?.748:.57)
  const scale=Math.max(1,.86/(c.aspect||1))
  if(active)c.position.set(.475,-.804,.61)
  else c.position.set(.74,-1.43,.74)
  c.position.multiplyScalar(scale).add(t)
  c.fov=active?33:40
  c.updateProjectionMatrix();view.orbit.update();view.invalidate()
  $('#waterDetail').setAttribute('aria-pressed',String(active))
  $('#waterDetail').textContent=active?'MiR':'Detalle'
 }
 function slow(active){rate=active?.25:1;$('#processSlow')?.setAttribute('aria-pressed',String(!!active))}
 function close(){key='';follow=false;tracking=false;rate=1;host.hidden=true}
 function open(i){
  const next=processName(i)
  if(!next)return close()
  key=next;tracking=false;detail=false;follow=key==='tank';host.hidden=false;last=''
  host.innerHTML=`<div class="readHead">${icon(key==='curtain'?'Layers':'Activity',14)}<strong>${names[key]}</strong><button aria-label="Ocultar indicadores">${icon('X',13)}</button></div><div id="processInfo"></div>${['tank','fill','source'].includes(key)&&!view.software?'<label class="meter optical"><span>Refracción</span><input id="waterLight" type="checkbox" aria-label="Refracción del agua"></label>':''}<div class="readBtns">${key==='curtain'?'<button id="curtainSettings">Material…</button>':''}${key==='tank'?'<button id="followTank">Seguir</button><button id="waterDetail" title="Alternar plano de detalle">Detalle</button>':''}${['pack','close','strap'].includes(key)?`<button id="packNext">${key==='strap'?'Cargar':key==='pack'?'Cerrar':'Flejar'}</button>`:''}<button id="processSlow" title="Cámara lenta" aria-label="Cámara lenta">¼×</button><button id="processRepeat">${icon('RotateCcw',13)} Repetir</button></div>`
  host.querySelector('.readHead button').onclick=close
  if($('#curtainSettings'))$('#curtainSettings').onclick=config
  if($('#followTank')){
   $('#followTank').onclick=()=>zoom(detail)
   $('#waterDetail').onclick=()=>zoom(!detail)
  }
  if($('#waterLight')){
   $('#waterLight').checked=view.renderer.twinRefraction!==false
   $('#waterLight').onchange=e=>optics(e.currentTarget.checked)
  }
  slow(false)
  $('#processSlow').onclick=()=>slow(rate===1)
  if($('#packNext'))$('#packNext').onclick=()=>replay(({pack:'close',close:'strap',strap:'pack'})[key],rate!==1)
  $('#processRepeat').onclick=()=>replay(key,rate!==1,detail)
 }
 function update(doc,f){
  if(!key)return
  const p=processData(doc,f,key)
  if(!p)return close()
  if(key==='tank')lastTank=p
  if(key==='tank'&&follow){
   const t=view.orbit.target,c=view.camera
   c.position.sub(t)
   t.set(p.x,p.y,detail?.748:.57);c.position.add(t);view.orbit.update()
  }
  if(tracking)ride(f)
  const onStrap=key==='strap'||tracking&&f%300>=146&&f%300<238
  if(tracking)host.querySelector('.readHead strong').textContent=onStrap?names.strap:names.pack
  const lines=key==='tank'?
   [['Agua',fixed(p.litres,0)+' L · '+p.phase],['Velocidad',fixed(p.speed,2)+' m/s'],['Aceleración',fixed(Math.hypot(p.ax,p.ay),2)+' m/s²'],['Inclinación',fixed(p.angle)+'°'],['Gotas en vuelo',p.droplets??0],['Nivel mín. / máx.',fixed(p.trough,0)+' / '+fixed(p.crest,0)+' mm']]:
   key==='curtain'?
   [['Material',p.material==='pvc'?'PVC flexible':'Tejido'],['Espesor',fixed(p.thickness)+' mm'],['Tiras en contacto',p.contacts+' / '+p.strips],['Desvío máximo',fixed(p.deflection*100)+' cm']]:
   ['source','fill'].includes(key)?
   [['Estado',p.phase],['Lote',p.cycle+' / 16'],['Nivel',fixed(p.fill*100,0)+' %'],['Agua por PET',fixed(p.litres,2)+' L'],['Gotas / burbujas',p.drops+' / '+p.bubbles],['Avance',fixed(p.speed,2)+' m/s']]:
   onStrap?
   [['Estado',p.strap.phase],['Tensado',fixed(p.strap.tension*100,0)+' %'],['Fleje','2 × PET · 14 mm'],['Acumulador',p.stock+' / 6']]:
   (key==='pack'||key==='close')?
   [['Estado',p.phase],['Caja',p.lot+' / 8'],['Botellas',p.bottles+' / 6'],['Cierre',fixed(p.flaps*100,0)+' %'],['Flejadora',p.strap.phase]]:
   [['Estado',p.phase],['Lote',p.lot+' / 8'],['Destino',key==='carton'?'Formadora':'Sopladora']]
  const html=lines.map(([k,v])=>'<div class="meter"><span>'+k+'</span><b>'+esc(v)+'</b></div>').join('')
  if(html!==last){last=html;$('#processInfo').innerHTML=html}
 }
 return {open,close,update,slow,optics,zoom,get rate(){return rate},auto(){tracking=key==='pack'},manual(){follow=false;tracking=false;if(key)host.querySelector('.readHead strong').textContent=names[key]}}
}

export function materialEditor({$,dialog,read,apply}){
 const s=read(),sliders=[
  ['stiffness','Rigidez',0,1,.01],['elasticity','Elasticidad',0,1,.01],['damping','Amortiguación',0,1,.01],
  ['thickness','Espesor (mm)',.5,6,.1],['opacity','Opacidad',.2,1,.01]]
 const options=[['pvc','PVC flexible'],['fabric','Tejido']]
 dialog('Material de la cortina',
  `<div class="curtainEditor"><label>Preajuste<select id="curtainType">${options.map(([id,n])=>`<option value="${id}" ${s.material===id?'selected':''}>${n}</option>`).join('')}</select></label>
  ${sliders.map(([id,label,min,max,step])=>`<label>${label}<input type="range" id="cloth_${id}" min="${min}" max="${max}" step="${step}" value="${s[id]}"><output>${s[id]}</output></label>`).join('')}
  <label>Color<input type="color" id="clothColor" value="${s.color}"></label>
  <label>Simular contacto<input type="checkbox" id="clothActive" ${s.enabled?'checked':''}></label></div>
  <p class="info">Al cambiar de preajuste se cargan los valores del material. Ajusta la respuesta y repite el paso del vehículo.</p>`,'Aplicar y probar',()=>{
   const p={material:$('#curtainType').value,color:$('#clothColor').value,enabled:$('#clothActive').checked}
   for(const [id] of sliders)p[id]=+$('#cloth_'+id).value
   return apply(p)
  })
 for(const [id] of sliders){
  const input=$('#cloth_'+id)
  input.oninput=()=>input.nextElementSibling.value=input.value
 }
 $('#curtainType').onchange=()=>{
  const values=read($('#curtainType').value)
  for(const [id] of sliders){
   const input=$('#cloth_'+id)
   input.value=values[id];input.oninput()
  }
  $('#clothColor').value=values.color
 }
}
