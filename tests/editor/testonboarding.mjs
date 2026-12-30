import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import * as icons from 'lucide'
import {gallery} from '../../src/editor/gallery.js'
import {guideSteps,firstVisit,onboarding,placeGuide} from '../../src/editor/onboarding.js'
import {referenceCode} from '../../src/editor/guide-code.js'
import {profiles} from '../../src/safety/safety-rules.js'

const images=new Set(gallery.map(entry=>entry[1]))
const titles=new Set()
for(const [i,step] of guideSteps.entries()){
 assert.ok(step.title&&step.text&&!titles.has(step.title))
 assert.ok(step.en.title&&step.en.category&&step.en.text,step.title)
 assert.notEqual(step.title,step.en.title)
 assert.notEqual(step.text,step.en.text)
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
const safety=guideSteps.find(s=>s.title==='Análisis de seguridad')
const demos=guideSteps.find(s=>s.category==='Galería de demos')
const reach=guideSteps.find(s=>s.category==='Física y cinemática')
const operators=guideSteps.find(s=>s.category==='Operarios')
const wiring=guideSteps.find(s=>s.category.includes('EPLAN'))
const flow=guideSteps.find(s=>s.category==='Flujos')
assert.equal(guideSteps.length,34)
const topics=guideSteps.filter(s=>s.topic)
assert.deepEqual(topics.map(s=>s.topic),['programming','function-block','c-source','usda'])
assert.equal(topics[0].targets[0],'#openST')
assert.match(topics[0].en.text,/Run ST/)
assert.match(topics[0].text,/Ejecutar ST/)
for(const keyword of ['All tools','Water, smoke and particles','Create joint','Stiffness','Robot workflow','local vision','Cosmos','cuRobo','SimReady','End effectors','Record','Remote model','ST','USDA']){
 assert.ok(guideSteps.some(({en})=>(en.title+' '+en.text+' '+en.category).toLowerCase().includes(keyword.toLowerCase())),keyword)
}
for(const [level,gap] of [[35,25],[75,-15],[60,0]]){
 const {source,output}=referenceCode('c-source',level)
 assert.equal(output,'gap = '+gap)
 assert.match(source,/v\[2\] = \(v\[1\] - v\[0\]\);/)
 assert.match(source,/fmi2DoStep/)
}
assert.match(referenceCode('usda',.8).source,/def Xform "Probe"[\s\S]*\(0, 0, 0\.8, 1\)/)
assert.throws(()=>referenceCode('usda',NaN))
assert.equal(profiles.length,9)
assert.match(safety.category,/Alt \+ S/)
const safetyText=safety.text.replace(/<[^>]*>/g,'')
assert.match(safetyText,/^Elige Sin IA \(por defecto\) o Con IA · Copilot\. Pulsa Analizar/)
assert.ok(safetyText.length<=250)
for(const [step,selector,words] of [
 [safety,'#openSafety',['uno o los '+profiles.length+' perfiles','Se aplican reglas','con IA, se pide a Codex o Claude Code del PC que revise el texto','Ver en escena','zona roja','informe','no certifica la seguridad']],
 [demos,'#openDemos',['Demos','Ayuda → Galería de demos','Abrir demo']],
 [reach,'#inspector [data-act="reachToggle"]',['Alcance del robot','Mostrar cúpula','Vista → Alcance de robots','cinemática inversa']],
 [operators,'#station',['producción','calidad','CNC','almacén','Tomar control manual','Volver al puesto']],
 [wiring,'#nav [data-act="Archivo"]',['Archivo → Cableado eléctrico','Solo cables','W-FILL-01']],
 [flow,'#openFlow',['Flujos → Operaria','Ejecutar']]
]){
 assert.equal(step.targets[0],selector,step.title)
 for(const word of words)assert.ok(step.text.includes(word),word)
}
const header=read('src/editor/index.html','utf8').split('<main>')[0]
for(const id of ['workspaceBar','openST','openGuide','openTools'])assert.ok(header.includes('id="'+id+'"'))
for(const [id,title] of [['openSafety','Análisis de seguridad'],['openDemos','Demos']]){
 const target=header.match(new RegExp('<button[^>]*id="'+id+'"[^>]*>'))?.[0]
 assert.ok(target?.includes('aria-label="'+title+'"'),id)
}
for(const word of ['Agua','CNC','Impacto','SimReady','árbol','Arrastra','OpenUSD','EPLAN','0,45×','<kbd>L','OPC UA','FMI','(ST)','Operaria','Copilot','MCP','WASD','<kbd>V','Conversación continua','Claude Code','Enviar vista 3D','Compartir visita','Crear visita','Copiar invitación','Galería de demos']){
 assert.ok(content.includes(word)||guideSteps.some(s=>s.photos?.some(p=>p[1]===word)),word)
}
assert.match(read('src/editor/onboarding.css','utf8'),/prefers-reduced-motion:\s*no-preference/)
assert.doesNotMatch(read('src/editor/onboarding.js','utf8'),/\b(fetch|getUserMedia|WebSocket|window\.open)\s*\(/)
const screens=[[1920,1080],[1366,768],[1024,768],[844,390],[640,360],[568,320],[412,883],[375,667],[320,568]]
let placements=0
for(const [w,h] of screens){
 const mobile=w<680
 const demoY=h>500?h-224:h-106
 const targets=[
  {x:4,y:3,w:72,h:38},{x:w-42,y:3,w:40,h:38},
  {x:12,y:demoY,w:w-24,h:42},{x:55,y:demoY,w:100,h:42},
  {x:0,y:h-141,w,h:118},{x:12,y:91,w:44,h:mobile?192:229},
  {x:w/2-91,y:h-174,w:182,h:36},
  {x:w-(w<960?122:361),y:4,w:w<960?38:190,h:40},
  {x:Math.round(w*.28),y:4,w:w<1040?39:93,h:40},
  {x:w-68,y:Math.round(h*.46),w:48,h:23}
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
 append(child){this.child=child}
 reportValidity(){return Number.isFinite(this.valueAsNumber)}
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
let visible=null
globalThis.document={
 body:{append:node=>assert.equal(node,dialog)},
 createElement:tag=>{assert.equal(tag,'dialog');return dialog},
 querySelector:selector=>visible?visible.get(selector):anchor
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
let draft='my program',tourPanel,opens=0,closes=0
const flowAPI={
 openST(options){
  assert.deepEqual(options,opens%2?{tour:true,example:'block'}:{tour:true})
  assert.equal(draft,'my program')
  assert.equal(tourPanel,undefined)
  opens++
  return tourPanel=new Node()
 },
 closeST(){assert.ok(tourPanel);tourPanel=undefined;closes++}
}
const open=onboarding({icon:name=>{assert.ok(icons[name],name);return ''},flow:flowAPI})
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
// Give the header buttons different coordinates and verify which rectangle
// is actually highlighted, including the compact menu fallback on phones.
function rectangle(x,y,w,h){
 const target=new Node()
 target.getBoundingClientRect=()=>({left:x,right:x+w,top:y,bottom:y+h})
 return target
}
function jumpTo(step,x,y){
 select.value=String(guideSteps.indexOf(step))
 select.onchange()
 assert.equal(node('#guideTitle').textContent,step.title)
 const spot=node('.guideSpot')
 assert.ok(!spot.hidden&& !node('.guideArrow').hidden)
 assert.equal(parseFloat(spot.style.left),x-4)
 assert.equal(parseFloat(spot.style.top),y-4)
 assert.equal(node('.guideCard').attributes.get('guideSafety'),step===safety)
}
visible=new Map([
 ['#openDemos',rectangle(371,8,83,32)],
 ['#openSafety',rectangle(767,8,192,32)],
 ['#station',rectangle(497,539,126,29)],
 ['#inspector [data-act="reachToggle"]',rectangle(1214,267,36,19)]
])
jumpTo(safety,767,8)
assert.match(node('.guidePhoto').innerHTML,/gallery-seguridad-3d\.jpg/)
jumpTo(demos,371,8)
jumpTo(operators,497,539)
jumpTo(reach,1214,267)
dialog.clientWidth=375;dialog.clientHeight=667
visible=new Map([
 ['#openDemos',rectangle(0,0,0,0)],
 ['#openSafety',rectangle(201,7,32,32)],
 ['#nav [data-act="compact"]',rectangle(61,7,32,32)]
])
jumpTo(safety,201,7)
jumpTo(demos,61,7)
dialog.clientWidth=1280;dialog.clientHeight=720;visible=null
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
open('safety')
assert.equal(select.value,String(guideSteps.indexOf(safety)))
assert.equal(node('#guideTitle').textContent,safety.title)
assert.equal(node('#guideDescription').innerHTML,safety.text)
assert.match(node('.guidePhoto').innerHTML,/gallery-seguridad\.jpg/)
key('Escape')
const lab=node('.guideLab')
const field=s=>lab.querySelector('#guide'+s)
document.documentElement={lang:'en'}
open('programming')
assert.equal(node('#guideTitle').textContent,topics[0].en.title)
assert.equal(next.innerHTML,'Next')
assert.equal(lab.child,tourPanel)
assert.equal(opens,1)
assert.equal(closes,0)
assert.equal(lab.hidden,false)
assert.ok(select.innerHTML.includes('Test your ST code'))
dialog.closest=sel=>sel.includes('textarea')
for(const key of ['ArrowRight','ArrowLeft']){
 const ev=Object.assign(new Event('keydown',{cancelable:true}),{key})
 dialog.dispatchEvent(ev)
 assert.ok(!ev.defaultPrevented)
 assert.equal(node('#guideTitle').textContent,topics[0].en.title)
}
delete dialog.closest
field('Value').valueAsNumber=35
next.onclick()
assert.equal(closes,1)
assert.equal(node('#guideTitle').textContent,topics[1].en.title)
assert.equal(lab.child,tourPanel)
assert.match(node('#guideDescription').innerHTML,/first\.delay\.ET/)
next.onclick()
assert.equal(closes,2)
assert.equal(node('#guideTitle').textContent,topics[2].en.title)
assert.equal(field('Output').textContent,'gap = 25')
assert.match(field('Source').value,/^static int evaluate/)
field('Entire').onclick()
assert.match(field('Source').value,/fmi2DoStep/)
field('Value').valueAsNumber=75
field('Run').onclick()
assert.equal(field('Output').textContent,'gap = -15')
key('ArrowRight')
assert.equal(node('#guideTitle').textContent,topics[3].en.title)
field('Value').valueAsNumber=.8
field('Run').onclick()
assert.match(field('Source').value,/\(0, 0, 0\.8, 1\)/)
key('Escape')
assert.ok(lab.hidden)
for(const step of topics){
 open(step.topic)
 assert.equal(node('#guideTitle').textContent,step.en.title)
 key('Escape')
 assert.ok(lab.hidden)
}
assert.equal(closes,4)
assert.equal(opens,closes)
assert.equal(draft,'my program')
document.documentElement.lang='es'
const fresh=await import('../../src/editor/onboarding.js?private-session')
assert.equal(fresh.firstVisit(),true)
open()
key('Escape')
assert.equal(dialog.open,false)
assert.equal(firstVisit(),false)
console.log('Onboarding ·',guideSteps.length,'steps,',placements,'placements, gallery images, skip, finish, keyboard and reopen')
