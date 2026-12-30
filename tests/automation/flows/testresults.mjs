import assert from 'node:assert/strict'
import {Flow} from '../../../src/automation/flows/flow-engine.js'
import {mountResults,stepHistory} from '../../../src/automation/flows/flow-results.js'
import {rememberStep} from '../../../src/physical/step-details.js'
import {catalog} from '../../../src/copilot/commands.js'

const image='data:image/jpeg;base64,AA=='
const photo=rememberStep({width:640,height:480,handle:'foto-1'},{image})
const analysis=rememberStep({found:false,attempts:2,elapsedMs:32},{
 image,prompt:'¿Qué ves?',response:'**Caja** ![x](https://example.org/x) <script>1</script>',model:'Cosmos',elapsedMs:32
})
const graph={version:1,name:'Inspector',start:'photo',nodes:[
 {id:'photo',command:'camera.capture',params:{},as:'foto',next:'analysis'},
 {id:'analysis',command:'camera.analyze',params:{handle:'$foto.handle',model:'cosmos',prompt:'¿Qué ves?'},as:'detection'},
 {id:'plan',command:'r03.plan',params:{}},
 {id:'impact',command:'soft.run',params:{}}
]}
const flow=new Flow(graph,async(name,p)=>{
 if(name==='camera.capture')return photo
 assert.equal(p.handle,'foto-1')
 return analysis
})
const history=stepHistory()
for(const node of graph.nodes.slice(0,2))history.record(node,await flow.step(),flow.steps,0)
assert.equal(history.records.get('photo').image,image)
assert.ok(history.records.get('analysis').response.startsWith('**Caja**'))
assert.doesNotMatch(JSON.stringify({graph,vars:flow.vars}),/base64|<script>|example\.org/)
assert.equal(stepHistory().records.size,0)

// Recurring nodes replace previous snapshots. Large buffers, embedded media
// and untrusted image URLs must never be copied into the inspector.
const big=rememberStep({points:new Float32Array(20000),sources:['data:image/png;base64,AA==']},
 {image:'data:image/png;base64,'+'A'.repeat(7*1024*1024)})
history.record(graph.nodes[0],big,3,14)
history.record(graph.nodes[1],big,4,12)
assert.equal(history.records.size,2)
assert.equal(history.records.get('photo').image,'')
assert.match(history.records.get('analysis').image,/^data:image\/png/)
assert.deepEqual(history.records.get('photo').rows,[['points','[20000]'],['sources','[1]']])
history.record(graph.nodes[1],rememberStep({},{image:'https://example.org/image'}),5,7)
assert.equal(history.records.get('analysis').image,'')

// Minimal document for exercising the panel with the production Markdown renderer.
const events={}
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.ownerDocument=globalThis.document}
 classList={add(){}}
 setAttribute(k,v){this[k]=v}
 replaceChildren(...v){this.children=v}
 append(...v){this.children.push(...v)}
 get childElementCount(){return this.children.length}
 get elements(){return [this,...this.children.flatMap(n=>n.elements||[])]}
 get content(){return (this.textContent||'')+this.children.map(n=>n.content??n).join(' ')}
 querySelector(tag){return this.elements.find(e=>e.tag===tag)}
 querySelectorAll(){return []}
}
globalThis.document={
 documentElement:{lang:'es'},addEventListener:(type,fn)=>events[type]=fn,
 createElement:tag=>new Element(tag),createDocumentFragment:()=>new Element('fragment')
}
const panel=new Element('section'),toggle=new Element('button')
toggle.append(new Element('span'))
const inspector=mountResults(panel,toggle,new Element('div'),id=>graph.nodes.find(n=>n.id===id),n=>catalog[n.command].title,()=>'',s=>s)
inspector.record(graph.nodes[0],photo,1,1,true)
assert.equal(panel.querySelector('img').src,image)
assert.match(inspector.eye(graph.nodes[0]),/Ver resultado/)
inspector.record(graph.nodes[1],analysis,2,500,true)
assert.match(panel.content,/Cosmos.*32 ms.*¿Qué ves\?.*Caja/)
assert.ok(panel.elements.some(n=>n.tag==='strong'&&n.content==='Caja'))
assert.equal(panel.querySelector('script'),undefined)
assert.equal(panel.elements.filter(n=>n.tag==='img').length,1)
globalThis.document.documentElement.lang='en'
events['easy-twin-language']()
assert.match(panel.content,/Step 2.*Prompt.*Response/)
panel.elements.find(n=>n.title==='Previous result').onclick()
assert.match(panel.content,/Step 1.*Take photo/)
assert.equal(panel.querySelector('img').src,image)
inspector.record(graph.nodes[2],{gpu:'CUDA',steps:250,ms:17},3,20,false)
assert.match(panel.content,/Step 1/)
inspector.toggle()
assert.ok(panel.hidden)
inspector.toggle()
assert.match(panel.content,/Step 3.*17 ms.*CUDA.*250/)
inspector.record(graph.nodes[3],{peakCompression:.25,peakForce:450,dissipated:1.5,rebound:.2},4,40,true)
assert.match(panel.content,/25 %.*450 N.*1.5 J.*0.2 m/)
inspector.clear()
assert.ok(panel.hidden&&toggle.hidden&&!panel.children.length)
assert.equal(inspector.eye(graph.nodes[0]),'')
console.log('Flow step inspection, local photos, Markdown, timing, navigation and retention passed.')
