import './node-usd.mjs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {strToU8,unzipSync} from 'fflate'
import {normalize} from '../../src/automation/flows/flow-engine.js'
import {mediaConfig} from '../../src/physics/media/config.js'
const {processUSD}=await import('../../src/openusd/usd-worker.js')
const {nativeScene,readStage,writeStage}=await import('../../src/openusd/io.js')

const source=(path,value,extra={})=>({path,files:{...extra,[path]:typeof value==='string'?strToU8(value):value}})
const get=(doc,name)=>doc.root.getObjectByName(name).userData
const stage={root:new T.Group(),axis:'Z',unit:1,start:0,end:90,dp:'World',fps:30}
function add(parent,name,props={},mesh=true){
 const o=mesh?new T.Mesh(new T.BoxGeometry()):new T.Group()
 o.userData={kind:mesh?'Mesh':'Xform',...structuredClone(props)}
 o.name=name
 parent.add(o)
 return o
}
const flow=normalize({version:1,name:'Giro ① «codo»',nodes:[
 {id:'a',command:'simulation.start',label:'No ejecutar al abrir',next:'b'},
 {id:'b',command:'robot.axis',label:'Mueve "eje"\n✓',params:{index:1,value:35,seconds:1.6}}
]})
const body={mode:'dynamic',mass:.45,bounce:.62,friction:.25,shape:'ball'}
const deformable={stiffness:.3,damping:.55}
const water=mediaConfig({type:'water',rate:88,count:753,color:'#70a9d8'})
const smoke=mediaConfig({type:'smoke',speed:.8})
const world=add(stage.root,'World',{},false)
add(world,'Ball',{body,deformable,robotFlow:flow})
const crate=add(world,'Assembly',{body:{...body,shape:'hull'},deformable,robotFlow:flow},false)
add(crate,'Shell')
add(world,'Pool',{medium:water})
add(world,'Smoke',{medium:smoke},false)
add(world,'Solid',{body:{...body,mode:'fixed'},deformable})
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b)
function physical(u,expected){
 for(const field of ['mass','friction','bounce'])close(u.body[field],expected[field])
 assert.equal(u.body.shape,expected.shape)
 assert.equal(u.body.mode,expected.mode)
}
function check(doc){
 for(const name of ['Ball','Assembly']){
  const u=get(doc,name)
  assert.deepEqual(u.deformable,deformable)
  assert.deepEqual(u.robotFlow,flow)
  physical(u,{...body,shape:name==='Ball'?'ball':'hull'})
 }
 assert.equal(get(doc,'Solid').deformable,undefined)
 for(const [name,value] of [['Pool',water],['Smoke',smoke]]){
  const u=get(doc,name)
  assert.deepEqual(u.medium,value)
  assert.equal(u.body,undefined)
 }
}
async function both(input,verify=check){
 const compatible=await readStage(input)
 verify(compatible)
 const native={...nativeScene(await processUSD(input),input),source:input}
 verify(native)
 return [compatible,native]
}
const text=await writeStage(stage,'usda')
const base=source('World.usda',text)
assert.match(text,/custom string easyTwin:robotFlow = "base64:/)
const [editable]=await both(base)
await both(source('World.usdc',await processUSD({...base,op:'binary'})))
const plain=await readStage(base)
for(const name of ['Ball','Assembly']){
 const u=get(plain,name)
 delete u.body;delete u.deformable;u.bodyEdit=true
}
const cleared=source('Cleared.usda',await writeStage(plain,'layer'),base.files)
const [reopen]=await both(cleared,doc=>{
 for(const name of ['Ball','Assembly']){
  const u=get(doc,name)
  assert.equal(u.body,undefined)
  assert.equal(u.deformable,undefined)
  assert.deepEqual(u.robotFlow,flow)
 }
})
for(const name of ['Ball','Assembly']){
 const u=get(reopen,name)
 Object.assign(u,{body:{...body,shape:name==='Ball'?'ball':'hull'},deformable,bodyEdit:true})
}
await both(source('Restored.usda',await writeStage(reopen,'layer'),cleared.files))
const unchanged=await writeStage(editable,'layer')
assert.doesNotMatch(unchanged,/easyTwin:(medium|deformable|robotFlow)/)
const ball=get(editable,'Ball')
delete ball.body;delete ball.deformable;delete ball.robotFlow
ball.bodyEdit=true
ball.medium=smoke
const pool=get(editable,'Pool')
delete pool.medium
Object.assign(pool,{body,deformable,robotFlow:flow,bodyEdit:true})
const assembly=get(editable,'Assembly')
assembly.deformable.stiffness=.8
assembly.body.bounce=.79;assembly.bodyEdit=true
assembly.robotFlow.name='Segundo ciclo'
delete get(editable,'Smoke').medium
function changed(doc){
 const b=get(doc,'Ball')
 assert.equal(b.body,undefined)
 assert.equal(b.deformable,undefined)
 assert.equal(b.robotFlow,undefined)
 assert.deepEqual(b.medium,smoke)
 const p=get(doc,'Pool')
 assert.equal(p.medium,undefined)
 assert.deepEqual(p.deformable,deformable)
 assert.deepEqual(p.robotFlow,flow)
 physical(p,body)
 const a=get(doc,'Assembly')
 assert.deepEqual(a.deformable,{...deformable,stiffness:.8})
 assert.equal(a.robotFlow.name,'Segundo ciclo')
 physical(a,{...body,shape:'hull',bounce:.79})
 assert.equal(get(doc,'Smoke').medium,undefined)
}
const layer=await writeStage(editable,'layer')
for(const key of ['deformable','robotFlow','medium'])assert.ok(layer.includes('easyTwin:'+key+' = None'))
const overlay=source('Edit.usda',layer,base.files)
await both(overlay,changed)
const packed=unzipSync(await writeStage(editable,'usdz'))
await both({path:Object.keys(packed)[0],files:packed},changed)
const invalid=text.replaceAll(/easyTwin:robotFlow = "[^"]*"/g,'easyTwin:robotFlow = "base64:YWJj"')
await both(source('Bad.usda',invalid),doc=>assert.equal(get(doc,'Ball').robotFlow,undefined))
get(stage,'Ball').robotFlow={...flow,name:'é'.repeat(530000)}
await assert.rejects(writeStage(stage,'usda'),/1 MiB/)
console.log('OpenUSD · main-scene deformation, media and per-object workflows in USDA, USDC, USDZ and overrides')
process.exit(0)
