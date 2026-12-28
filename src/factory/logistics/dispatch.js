// Pallet state is derived from the exact authored timeline, including scrubbing.
export function dispatchPanel({$,esc,icon,state,replay}){
 const host=$('#dispatch'),button=$('#palletButton')
 let previous=''
 host.innerHTML=`<div>${icon('PackageCheck',16,'#ffb475')}<strong>Palés · Línea 07</strong><span id="dispatchClock"></span><button aria-label="Ocultar lista de palés" id="dispatchClose">${icon('X',14)}</button></div>
 <div id="dispatchPhase"></div><div id="dispatchList"></div>
 <div class="dispatchFoot"><span id="dispatchTotal"></span><button id="dispatchRepeat" title="Repetir la retirada y la reposición">${icon('RotateCcw',14)} Repetir</button></div>`
 function update(){
  if(host.hidden)return
  const report=state()
  if(!report){open(false);return}
  const {phase,pallets,trucks,full,empty,seconds,warehouse:w}=report
  const clock=$('#dispatchClock'),whole=Math.floor(seconds)
  if(clock.dataset.seconds!==String(whole)){
   clock.dataset.seconds=String(whole)
   clock.textContent=Math.floor(seconds/60)+':'+String(whole%60).padStart(2,'0')
  }
  const tag=JSON.stringify([phase,pallets,full,empty,w?.shift,w?.task,w?.queue])
  if(previous===tag)return
  previous=tag
  const stage=$('#dispatchPhase')
  if(trucks)stage.innerHTML=trucks.map(t=>
   `<div title="AGIBOT G2 · ${esc(t.id)} · ${t.reserve} palés en reserva"><b>${esc(t.station)} · ${esc(t.id)}</b> · ${esc(t.phase)}</div>`).join('')
  else stage.textContent=phase
  if(w?.auto){
   const queue=(w.queue||[]).map(x=>x.dock+' '+(x.ready?'listo':'retirando horquillas')).join(' · ')
   stage.innerHTML+='<div><b>W07 · Turno '+esc(w.shift)+'</b> · '+esc(w.pallet)+' → '+esc(w.slot)+'</div><div>'+esc(w.task)+'</div>'+(queue?'<div>OUT · '+esc(queue)+'</div>':'')
  }
  $('#dispatchTotal').textContent=full+(full===1?' completo · ':' completos · ')+empty+(empty===1?' vacío':' vacíos')
  $('#dispatchList').innerHTML=[...pallets].sort((a,b)=>Number(a.state==='Disponible')-Number(b.state==='Disponible')).map(({id,station,state,boxes})=>
   `<div class="dispatchRow"><b>${esc(id)}</b><div><span>${esc(station)}</span><small>${esc(state)}</small></div><strong title="Bultos en el palé">${esc(boxes)} ${icon('Package',13,boxes?'#f7bc81':'#8c99aa')}</strong></div>`).join('')
 }
 function open(show){
  button.classList.toggle('active',show)
  button.setAttribute('aria-expanded',String(show))
  host.hidden=!show
  previous=''
  if(show)update()
 }
 $('#dispatchClose').onclick=()=>open(false)
 $('#dispatchRepeat').onclick=replay
 button.onclick=()=>host.hidden?replay():open(false)
 return {open,update}
}
