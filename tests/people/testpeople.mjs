import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import * as icons from 'lucide'
import {mountPeople,peopleFraming} from '../../src/people/people-panel.js'

// Camera framing is shared by the CPU and WebGL previews. The ruler tracks
// actual metres rather than stretching every body to the available height.
let frames=0
for(const [w,h] of [[342,426],[275,519],[285,177],[231,612],[454,281],[355,197]]){
 let prior=0
 for(let cm=140;cm<=215;cm++){
  const {span,aspect,tilt,feet,ruler}=peopleFraming(w,h,cm/100)
  assert.ok(span*aspect>=1.94-1e-10)
  assert.ok(feet-ruler>10&&feet<95)
  assert.ok(Math.abs((ruler/100*span)/Math.cos(tilt)-cm/100)<1e-9)
  assert.ok(prior<ruler)
  prior=ruler;frames++
 }
}
const css=read('src/people/people-panel.css','utf8')
assert.match(css,/@media\(max-width:670px\)/)
assert.match(css,/\.ppBody\{display:flex;flex-direction:column\}/)
assert.match(css,/overflow:auto;overscroll-behavior:contain/)
assert.match(css,/\.ppChoices input:focus-visible/)

// Exercise the real form listeners without starting WebGL or accessing
// browser permissions. The injected preview records the configuration only.
class Element extends EventTarget{
 constructor(){
  super()
  this.nodes=new Map()
  this.attributes=new Map()
  this.validity={valid:true}
  this.style={setProperty:(name,value)=>this.attributes.set(name,value)}
 }
 get valueAsNumber(){return this.value===''?NaN:Number(this.value)}
 querySelector(selector){
  if(selector[0]==='#')assert.ok(this.innerHTML.includes('id="'+selector.slice(1)+'"'),selector)
  if(selector[0]==='.'&&this.innerHTML)assert.ok(this.innerHTML.includes(selector.slice(1).split(' ')[0]),selector)
  if(!this.nodes.has(selector))this.nodes.set(selector,new Element())
  return this.nodes.get(selector)
 }
 setAttribute(name,value){this.attributes.set(name,value)}
 focus(){document.activeElement=this}
 showModal(){this.open=true}
 close(){this.open=false;this.dispatchEvent(new Event('close'))}
 reportValidity(){return this.validity.valid}
}
const dialog=new Element(),previous=globalThis.document
let opens=0,closes=0,selection=null,failure=false,hold,gate
const changes=[],submits=[]
try{
 globalThis.document={
  body:{append:node=>assert.equal(node,dialog)},
  createElement:tag=>{assert.equal(tag,'dialog');return dialog}
 }
 const open=mountPeople({
  icon:name=>{assert.ok(icons[name],name);return ''},
  read:()=>selection,
  apply:async (state,editing)=>{
   submits.push([state,editing])
   if(failure)throw Error('La selección ha cambiado.')
   if(hold)await hold
  },
  software:true
 },(host,software)=>{
  assert.ok(software)
  assert.equal(host,dialog.querySelector('.ppScene'))
  opens++
  return {update:value=>changes.push(value),dispose:()=>closes++}
 })
 const node=s=>dialog.querySelector(s)
 const input=(key,n,valid=true)=>{
  const target=node('#pp-'+key)
  target.value=String(n)
  target.validity.valid=valid
  target.oninput({target})
 }
 const select=key=>{
  const target=node('#pp-'+key)
  target.checked=true;target.onchange({target})
 }
 const submit=(button='.ppSave')=>node('form').onsubmit({preventDefault(){},submitter:node(button)})
 open();open()
 assert.equal(opens,1)
 assert.equal(document.activeElement,node('#pp-male'))
 assert.equal(node('#ppTitle').textContent,'Añadir persona')
 assert.ok(node('.ppCopy').hidden&&node('.ppdistance').hidden&&node('#pp-distance').disabled)
 assert.deepEqual(changes.at(-1),{sex:'male',height:1.75,action:'idle',speed:1,distance:0})
 assert.match(dialog.innerHTML,/id="pp-height" min="140" max="215" step="1"/)
 assert.match(dialog.innerHTML,/id="pp-speed" min="0.25" max="2" step="0.01"/)
 assert.match(dialog.innerHTML,/id="pp-distance" min="0" max="20" step="0.01"/)
 const original=changes.length
 for(const raw of ['',139,215.05,216,999])input('height',raw,false)
 assert.equal(changes.length,original)
 node('form').validity.valid=false
 await submit()
 assert.equal(submits.length,0)
 assert.equal(dialog.open,true)
 node('form').validity.valid=true
 input('height',140);input('height-range',215)
 assert.equal(node('#pp-height').value,'215')
 assert.equal(node('.ppRuler span').textContent,'215 cm')
 input('height',163)
 assert.equal(node('#pp-height-range').value,'163')
 assert.equal(node('#pp-height-range').attributes.get('aria-valuetext'),'163 cm')
 select('female')
 for(const action of ['walk','run','idle','wave','inspect','lift','walk']){
  select(action)
  const moving=action==='walk'||action==='run'
  assert.equal(node('#pp-distance').disabled,!moving)
  assert.equal(node('.ppdistance').hidden,!moving)
  assert.equal(changes.at(-1).action,action)
 }
 input('distance-range',4.6);input('speed',.75)
 assert.match(node('.ppHint').textContent,/gira y vuelve/)
 assert.match(node('.ppTarget').attributes.get('aria-label'),/Mujer de 163 cm. Caminar/)
 await submit()
 const work={sex:'female',height:1.63,action:'walk',speed:.75,distance:4.6}
 assert.deepEqual(submits.pop(),[work,false])
 assert.equal(dialog.open,false);assert.equal(closes,1)

 selection=Object.freeze({...work})
 open()
 assert.equal(document.activeElement,node('#pp-female'))
 assert.equal(node('#ppTitle').textContent,'Editar persona')
 assert.equal(node('.ppCopy').hidden,false)
 assert.deepEqual(changes.at(-1),work)
 input('height-range',178);select('male');select('inspect')
 failure=true
 await submit()
 assert.equal(dialog.open,true)
 assert.equal(node('.ppError').textContent,'La selección ha cambiado.')
 assert.equal(node('.ppSave').disabled,false)
 assert.deepEqual(submits.pop(),[{...work,height:1.78,sex:'male',action:'inspect',distance:0},true])
 failure=false
 select('run');input('speed-range',2);input('distance',20)
 hold=new Promise(resolve=>{gate=resolve})
 const pending=submit('.ppCopy')
 assert.equal(node('.ppSave').disabled,true)
 const cancel=new Event('cancel',{cancelable:true})
 dialog.dispatchEvent(cancel)
 assert.equal(cancel.defaultPrevented,true)
 await submit()
 node('.ppCancel').onclick()
 assert.equal(submits.length,1);assert.equal(dialog.open,true)
 gate();await pending
 assert.deepEqual(submits.pop(),[{sex:'male',height:1.78,action:'run',speed:2,distance:20},false])
 assert.deepEqual(selection,work)
 open();await submit()
 assert.deepEqual(submits.pop(),[work,true])
 selection=null
 open();node('.ppCancel').onclick()
 open();node('.ppClose').onclick()
 assert.equal(submits.length,0)
 assert.equal(opens,closes)
}finally{
 if(previous)globalThis.document=previous
 else delete globalThis.document
}
// Draw a real MakeHuman asset through the CPU preview with a memory-backed
// canvas. Verify that opening and closing does not leak an animation loop.
const originals=Object.fromEntries(['document','ResizeObserver','requestAnimationFrame','cancelAnimationFrame'].map(k=>[k,globalThis[k]]))
let time=0,canvas,stamp=0,posted=0,last,removed=0
const tasks=new Map()
const panel=new Element()
class Canvas extends Element{
 getContext(type){
  assert.equal(type,'2d')
  return {
   clearRect(){},
   getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
   putImageData:({data})=>{last=data;posted++}
  }
 }
 remove(){removed++}
}
async function redraw(){
 const stop=Date.now()+8000
 while(!tasks.size&&Date.now()<stop)await new Promise(r=>setTimeout(r,10))
 assert.equal(tasks.size,1)
 const [id,draw]=tasks.entries().next().value
 tasks.delete(id)
 draw(time+=135)
}
try{
 globalThis.document=Object.assign(new EventTarget(),{
  body:{append:node=>assert.equal(node,panel)},
  createElement:tag=>tag==='dialog'?panel:(canvas=new Canvas())
 })
 globalThis.ResizeObserver=class{observe(){} disconnect(){}}
 globalThis.requestAnimationFrame=callback=>{tasks.set(++stamp,callback);return stamp}
 globalThis.cancelAnimationFrame=id=>tasks.delete(id)
 const open=mountPeople({icon:()=>'',software:true,read:()=>null,apply:async()=>{}})
 const scene=panel.querySelector('.ppScene')
 const target=scene.querySelector('.ppTarget')
 Object.assign(target,{clientWidth:320,clientHeight:438,append:node=>assert.equal(node,canvas)})
 open()
 await redraw()
 assert.equal(posted,1)
 assert.equal(tasks.size,0)
 assert.equal(scene.querySelector('.ppMode').textContent,'Vista CPU')
 function painted(){
  let count=0,y0=canvas.height,y1=0
  for(let i=3;i<last.length;i+=4)if(last[i]){
   count++
   const y=Math.floor(i/4/canvas.width)
   y0=Math.min(y,y0);y1=Math.max(y,y1)
  }
  assert.ok(count>4000&&y0>0&&y1<canvas.height-1)
  return y1-y0
 }
 const standing=painted()
 const taller=panel.querySelector('#pp-height-range')
 taller.value='215';taller.oninput({target:taller})
 await redraw()
 assert.ok(painted()>standing*1.19)
 const woman=panel.querySelector('#pp-female')
 woman.checked=true;woman.onchange({target:woman})
 await redraw();painted()
 const action=panel.querySelector('#pp-walk')
 action.checked=true;action.onchange({target:action})
 await redraw()
 const first=last
 scene.querySelector('.ppPlay').onclick()
 await redraw();await redraw()
 assert.ok(first.some((value,i)=>value!==last[i]))
 assert.equal(tasks.size,1)
 panel.close()
 assert.equal(removed,1)
 assert.equal(tasks.size,0)
}finally{
 for(const [k,v] of Object.entries(originals)){
  if(v===undefined)delete globalThis[k]
  else globalThis[k]=v
 }
}
console.log('Person dialog · 2 bodies, 6 actions, '+frames+' height/viewport combinations, edit, add another, retry, cancel and real CPU preview')
