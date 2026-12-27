import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import * as icons from 'lucide'
import {gallery} from './src/gallery.js'
import {guideSteps,firstVisit,onboarding,placeGuide} from './src/onboarding.js'

const images=new Set(gallery.map(entry=>entry[1]))
const titles=new Set()
for(const [i,step] of guideSteps.entries()){
 assert.ok(step.title&&step.text&&!titles.has(step.title))
 titles.add(step.title)
 if(i)assert.ok(step.targets.length&&icons[step.icon],step.title)
 for(const [id] of step.photos||[[step.image]]){
  assert.ok(images.has(id),id)
  const jpg=read('dist/gallery-'+id+'.jpg')
  assert.equal(jpg.readUInt16BE(),0xffd8)
  assert.ok(jpg.equals(read('examples/'+id+'.jpg')))
 }
}
const content=guideSteps.map(s=>s.title+' '+s.text+' '+s.category).join(' ')
for(const word of ['Agua','CNC','Impacto','SimReady','árbol','Arrastra','OpenUSD','<kbd>L','OPC UA','FMI','(ST)','Copilot','MCP','WASD','<kbd>V','Conversación continua','Compartir visita.cmd','Copiar invitación','Galería de demos']){
 assert.ok(content.includes(word)||guideSteps.some(s=>s.photos?.some(p=>p[1]===word)),word)
}
assert.match(read('src/onboarding.css','utf8'),/prefers-reduced-motion:\s*no-preference/)
assert.doesNotMatch(read('src/onboarding.js','utf8'),/\b(fetch|getUserMedia|WebSocket|window\.open)\s*\(/)
const screens=[[1920,1080],[1366,768],[1024,768],[844,390],[640,360],[568,320],[412,883],[375,667],[320,568]]
let placements=0
for(const [w,h] of screens){
 const mobile=w<680
 const demoY=h>500?h-224:h-106
 const targets=[
  {x:4,y:3,w:72,h:38},{x:w-42,y:3,w:40,h:38},
  {x:12,y:demoY,w:w-24,h:42},{x:55,y:demoY,w:100,h:42},
  {x:0,y:h-141,w,h:118},{x:12,y:91,w:44,h:mobile?192:229},
  {x:w/2-91,y:h-174,w:182,h:36}
 ]
 for(const t of [null,...targets]){
  const box=placeGuide(w,h,t,!t)
  const caption=JSON.stringify({w,h,t,box})
  assert.ok(box.x>=0&&box.y>=0&&box.x+box.w<=w&&box.y+box.h<=h,caption)
  assert.ok(box.w>=245&&box.h>=112,caption)
  if(t){
   assert.ok(box.side,caption)
   assert.ok(box.x+box.w+16<=t.x||box.x>=t.x+t.w+16||box.y+box.h+16<=t.y||box.y>=t.y+t.h+16,caption)
  }
  placements++
 }
}

// Exercise the same handlers used by the dialog without starting a browser or the renderer.
class Node extends EventTarget{
 constructor(){
  super()
  this.attributes=new Map()
  this.classList={toggle:(key,flag)=>this.attributes.set(key,flag)}
  this.style={}
  this.nodes=new Map()
 }
 setAttribute(key,value){this.attributes.set(key,value)}
 querySelector(key){
  if(!this.nodes.has(key))this.nodes.set(key,new Node())
  return this.nodes.get(key)
 }
 focus(){document.activeElement=this}
 showModal(){this.open=true}
 close(){this.open=false}
 getBoundingClientRect(){return {top:8,left:36,right:103,bottom:40}}
}
const dialog=new Node()
dialog.clientWidth=1280;dialog.clientHeight=720
const anchor=new Node()
globalThis.document={
 body:{append:node=>assert.equal(node,dialog)},
 createElement:tag=>{assert.equal(tag,'dialog');return dialog},
 querySelector:()=>anchor
}
globalThis.window=new EventTarget()
globalThis.getComputedStyle=()=>({visibility:'visible'})
globalThis.cancelAnimationFrame=()=>{}
globalThis.ResizeObserver=class{observe(){} unobserve(){} disconnect(){}}
const writes=[]
let saved=null
globalThis.localStorage={
 getItem:()=>saved,setItem:(key,value)=>writes.push({key,value})
}
assert.equal(firstVisit(),true)
for(saved of ['skip','done'])assert.equal(firstVisit(),false)
saved=null
const open=onboarding({icon:name=>{assert.ok(icons[name],name);return ''}})
const node=selector=>dialog.querySelector(selector)
const next=node('.guideNext'),select=node('select')
const key=key=>{
 const event=new Event('keydown',{cancelable:true})
 Object.assign(event,{key})
 dialog.dispatchEvent(event)
 assert.ok(event.defaultPrevented)
}
assert.ok(!dialog.open)
assert.equal(writes.length,0)
open()
assert.ok(dialog.open)
assert.equal(firstVisit(),true)
assert.ok(node('.guideSpot').hidden)
assert.equal(next.innerHTML,'Empezar')
next.onclick()
assert.equal(node('#guideTitle').textContent,guideSteps[1].title)
assert.ok(!node('.guideSpot').hidden)
key('ArrowRight')
assert.equal(select.value,'2')
open() // A second open request must not reset an active tour.
assert.equal(select.value,'2')
key('ArrowLeft')
node('.guidePrev').onclick()
assert.equal(select.value,'0')
select.value=String(guideSteps.length-1)
select.onchange()
assert.equal(next.innerHTML,'Finalizar')
assert.ok(firstVisit())
assert.deepEqual(writes,[])
next.onclick()
assert.equal(dialog.open,false)
assert.equal(writes[0].value,'done')
assert.equal(firstVisit(),false)
for(const exit of [()=>key('Escape'),()=>node('.guideSkip').onclick(),()=>node('.guideClose').onclick(),()=>dialog.dispatchEvent(new Event('cancel',{cancelable:true}))]){
 const count=writes.length
 open()
 assert.equal(select.value,'0')
 assert.equal(writes.length,count)
 exit()
 assert.equal(writes.length,count+1)
 assert.equal(writes.at(-1).value,'skip')
 assert.ok(!dialog.open)
}
globalThis.localStorage={getItem(){throw Error('Storage disabled')},setItem(){throw Error('Storage disabled')}}
const fresh=await import('./src/onboarding.js?private-session')
assert.equal(fresh.firstVisit(),true)
open()
key('Escape')
assert.equal(dialog.open,false)
assert.equal(firstVisit(),false)
console.log('Onboarding ·',guideSteps.length,'steps,',placements,'placements, gallery images, skip, finish, keyboard and reopen')
