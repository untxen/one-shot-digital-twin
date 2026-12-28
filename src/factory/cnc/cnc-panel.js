// Readout based on the programmed toolpath, never sent to industrial devices.
export function machiningPanel({$,icon,esc,openCycle,state,focus}){
 const host=$('#machinePanel'),trigger=$('#cncButton')
 let previous='',automatic=false,lastIndex=-1
 host.innerHTML=`<div class="readHead">${icon('Drill',15,'#ffb070')}<strong>Centro CNC 01</strong><span id="cncProcess"></span><button aria-label="Ocultar control CNC">${icon('X',13)}</button></div>
 <div id="cncReadout"></div>
 <div class="readBtns"><button title="Ver el corte del aluminio" data-step="cut">Corte</button><button data-step="exchange">Cambio</button><button data-step="auto">${icon('RotateCcw',13)} Ciclo</button></div>`
 function update(){
  if(host.hidden)return
  const m=state()
  if(!m)return show(false)
  const {frame,phase,x,y,z,rpm,feed,door,clamp,pass,cutting,loaded}=m
  const index=frame<90?4:frame<503?10:frame<571?4:frame<1080?11:4
  if(automatic&&lastIndex!==index){lastIndex=index;focus(index)}
  const tag=[Math.floor(frame/2),phase,door,clamp,loaded].join('/')
  if(tag===previous)return
  previous=tag
  $('#cncProcess').textContent=cutting?'Pasada '+pass+'/6':loaded
  const coords=['X','Y','Z'].map((a,i)=>'<div>'+a+' <b>'+Number([x,y,z][i]).toFixed(1)+'</b></div>').join('')
  $('#cncReadout').innerHTML=`<span class="millPhase">${esc(phase)}</span>
   <div class="axesLCD">${coords}</div>
   <div><small>mm</small> · ${Math.round(rpm)} rpm · ${Math.round(feed)} mm/min</div>
   <div>Puerta <b>${esc(door)}</b> · Mordaza <b>${esc(clamp)}</b></div>`
 }
 function show(enable,auto=false){
  host.hidden=!enable;automatic=auto&&enable;lastIndex=-1;previous=''
  trigger.classList.toggle('active',enable)
  trigger.setAttribute('aria-expanded',String(enable))
  if(enable)update()
 }
 trigger.onclick=()=>host.hidden?openCycle('auto'):show(false)
 $('#machinePanel .readHead button').onclick=()=>show(false)
 for(const b of host.querySelectorAll('[data-step]'))b.onclick=()=>openCycle(b.dataset.step)
 return {show,update,manual:()=>{automatic=false}}
}
