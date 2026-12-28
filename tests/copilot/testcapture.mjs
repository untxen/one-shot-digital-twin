import assert from 'node:assert/strict'
import {captureView,captureControl,attachment,attachView,frameJPEG} from '../../src/copilot/capture.js'
import {createWalkBridge} from '../../src/copilot/pilot.js'

const data='data:image/jpeg;base64,',events=[]
let frame=15
const view={renderer:{domElement:{width:2560,height:1440}},invalidate(){events.push('invalidate')},draw(){events.push('draw')}}
const make=()=>({
 getContext(){return {fillRect(){},drawImage(src){events.push([src.width,src.height])}}},
 toDataURL(type,q){assert.equal(type,'image/jpeg');return data+(q>.8?'1'.repeat(700000):[this.width,this.height,frame].join('-'))}
})
function take(){
 return captureView({view,inspect:()=>({label:'Paletizado R02',description:'Cuadro '+frame}),make})
}
const record=take()
assert.equal(record.image,data+'960-540-15')
assert.equal(record.thumb,data+'230-130-15')
assert.deepEqual(events,['invalidate','draw',[2560,1440],[960,540]])
assert.equal(frameJPEG({width:540,height:960},make).image,data+'405-720-15')
assert.throws(()=>frameJPEG({width:0,height:5},make))
assert.deepEqual(attachment(null),{})
assert.deepEqual(attachment(record,false),{view:'Paletizado R02 · Cuadro 15'})
assert.deepEqual(attachment(record,true),{view:'Paletizado R02 · Cuadro 15',image:record.image})
const failed=captureView({view,inspect:()=>({label:'R02'}),make(){throw Error('tainted')}})
assert.equal(attachment(failed).image,undefined)
assert.match(attachment(failed).view,/R02/)
const checkbox={}
const previous=globalThis.document
try{
 const makeNode=()=>({children:[],append(...parts){this.children.push(...parts)}})
 globalThis.document={createElement:makeNode,querySelectorAll(){return [checkbox]}}
 const capture=captureControl(checkbox,take)
 assert.ok(checkbox.checked)
 const node=makeNode()
 const packet=attachView(node,capture())
 assert.equal(packet.image,record.image)
 assert.equal(node.children[0].children[0].src,record.thumb)
 checkbox.checked=false;checkbox.onchange()
 assert.equal(capture(),null)
 assert.deepEqual(attachment(record),{})
 checkbox.checked=true;checkbox.onchange()
 frame=77
 assert.notEqual(capture().image,record.image)
 document.hidden=true;assert.equal(capture(),null)
}finally{globalThis.document=previous}
let ctrl,received,result
const request=async(p,payload)=>{
 if(p==='connect'){assert.ok(payload.walk);assert.equal(payload.provider,'claude');return {key:'only-for-test'}}
 if(p==='stream')return new Response(new ReadableStream({start(c){ctrl=c}}))
 if(p==='models')return {models:[{id:'one',vision:true,efforts:['low']}]}
 if(p==='ask')received=payload
 if(p==='result')result=payload.value
 return {}
}
const walk=createWalkBridge({provider:'claude',request,context:()=>({frame})})
await walk.start()
const answer=walk.ask('¿Qué veo?', 'one',()=>{},{fields:attachment(record),snapshot:{frame:15}})
assert.equal(received.image,record.image)
assert.equal(received.view,'Paletizado R02 · Cuadro 15')
ctrl.enqueue(new TextEncoder().encode([{type:'call',id:10,command:'scene.info'},{type:'delta',text:'R02'},{type:'done'}].map(o=>JSON.stringify(o)+'\n').join('')))
assert.equal(await answer,'R02')
assert.equal(result.frame,15)
walk.close()
console.log('Captura · lienzo, compresión, miniatura, proveedor, exclusión y vista coherente después de transcribir')
