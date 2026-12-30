// Temporary, repeatable comparison. No changes are made to the user's USD tree.
export const modes=['all','light','heavy','veryHeavy']
const names=['Ligeras','Pesadas','Muy pesadas']
const speed=x=>Number(x).toFixed(2).replace('.',',')
export async function compareWalls({doc,view,$,icon,mode,slow,onClose}){
 const trial=await (await import('./walls.js')).wallTrial(doc)
 const hidden=[]
 doc.root.traverse(o=>{
  if(/^MiR_100_0[123]$|^Bulto_\d+$/.test(o.name)){hidden.push([o,o.visible]);o.visible=false}
 })
 view.trialRoot=trial.root
 view.scene.add(trial.root)
 let selected=-1,previous='',stopped=false
 const host=$('#wallPanel'),trigger=$('#impact')
 const data=trial.read()
 trigger.classList.add('active')
 host.hidden=false
 host.innerHTML=`<div class="wallNav"><strong>MiR 100 · ${data.mass} kg · ${speed(data.speed)} m/s</strong><span id="impactTime"></span>
 <button data-all>Todos</button><button data-slow aria-label="Cámara lenta">¼×</button>
 <button data-repeat aria-label="Repetir impacto">${icon('RotateCcw',14)}</button><button data-close aria-label="Salir de la prueba de impacto">${icon('X',14)}</button></div>
 <div class="wallList">${data.lanes.map((v,i)=>`<button data-index="${i}"><strong>${names[i]} · ${v.kg} kg</strong><span></span><span class="peak"></span></button>`).join('')}</div>`
 const buttons=Array.from(host.querySelectorAll('[data-index]'))
 const all=host.querySelector('[data-all]'),rate=host.querySelector('[data-slow]')
 const time=$('#impactTime')
 function update(){
  const {seconds,done,lanes}=trial.read()
  if(previous===Math.floor(seconds*20)&&!done)return
  previous=Math.floor(seconds*20)
  time.textContent=done?'Fin':speed(seconds)+' s'
  for(const [i,l] of lanes.entries()){
   const b=buttons[i]
   b.children[1].textContent=l.fallen+'/'+l.total+' caídas · '+Math.round(l.shift*100)+' cm'
   b.lastElementChild.textContent='Compresión máx. '+Math.round(l.peakStrain*100)+' %'
   b.title=l.kg+' kg por caja · '+l.kg*l.total+' kg en total · '+l.hits+' contactos directos · velocidad '+speed(l.speed)+' m/s · pliegue residual '+Math.round(l.residual*100)+' %'
  }
 }
 function focus(i){
  selected=i;trial.focus(i)
  for(const [j,b] of buttons.entries())b.setAttribute('aria-pressed',j===i)
  all.setAttribute('aria-pressed',i===-1)
  const c=view.camera,y=i<0?-5.95:data.lanes[i].y
  const target=view.orbit.target.set(.42,y,.52)
  if(i<0)c.position.set(-4.3,y-1.6,3.55)
  else c.position.set(-.37,y-3.1,1.64)
  c.position.sub(target).multiplyScalar(Math.max(1,1.24/c.aspect)).add(target)
  c.fov=i<0?43:48;c.updateProjectionMatrix();view.orbit.update();view.invalidate()
 }
 function slowMotion(v){slow=!!v;rate.setAttribute('aria-pressed',slow)}
 buttons.forEach((b,i)=>b.onclick=()=>focus(i===selected?-1:i))
 host.querySelector('[data-close]').onclick=onClose
 host.querySelector('[data-repeat]').onclick=()=>$('#impact').click()
 rate.onclick=()=>slowMotion(!slow)
 all.onclick=()=>focus(-1)
 slowMotion(slow);focus(modes.indexOf(mode)-1);update()
 return {trial,stats:trial.stats,focus,slowMotion,
  read:()=>({...trial.read(),mode:modes[selected+1],slow}),
  get rate(){return slow?.25:1},
  reset(){trial.reset();previous='';update()},
  step(dt){trial.step(dt);update();return trial.read().done},
  stop(){
   if(stopped)return
   stopped=true
   for(const [o,v] of hidden)o.visible=v
   view.trialRoot=null;trial.root.removeFromParent();trial.stop()
   trigger.classList.remove('active');host.hidden=true;host.replaceChildren()
   view.invalidate()
  }
 }
}

// A stadium route with two stops. Integrate velocity analytically so motion,
// acceleration and free-surface response all share the same simulation time.
export function tankRoute(frame){
 const time=((frame%240)+240)%240/24,reverse=time>=5,t=time%5
 const r=.55,L=3.48,half=L+Math.PI*r,run=4.18,ramp=.80,v=half/(run-ramp)
 const u=Math.min(run,Math.max(0,t-.27))
 const s=u<ramp?v*u*u/(2*ramp):u<run-ramp?v*(u-ramp*.5):half-v*(run-u)**2/(2*ramp)
 const a=Math.max(0,s-L)/r
 const dir=reverse?-1:1,angle=reverse?Math.PI+a:a
 return {x:-3.67+dir*(-L/2+Math.min(s,L)+r*Math.sin(a)),y:-5.28-dir*r*Math.cos(a),
  yaw:angle,phase:t<.27||t>run+.27?'En reposo':u<ramp?'Aceleración':u>run-ramp?'Frenada':a>0?'Giro':'Velocidad constante'}
}
