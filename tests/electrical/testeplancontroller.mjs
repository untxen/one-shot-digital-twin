import assert from 'node:assert/strict'
import * as T from 'three'
import {createWiringController} from '../../src/electrical/eplan-controller.js'
import {parseEplan} from '../../src/electrical/eplan-import.js'

// Use the real renderer-facing layer without requiring a GPU or a file dialog.
const backend=new T.Scene(),camera=new T.PerspectiveCamera(45,1.35,.03,250)
camera.up.set(0,0,1);camera.position.set(1,-8,3)
const view={scene:backend,camera,up:camera.up,selection:new T.Group(),grid:new T.Group(),floor:new T.Group(),ao:new T.Group(),
 orbit:{target:new T.Vector3(),update(){camera.lookAt(this.target);camera.updateMatrixWorld()}},
 tr:{enabled:true,getHelper:()=>new T.Group()},invalidate(){this.dirty=true},layout(){},host:{clientWidth:960,clientHeight:720},
 focus(box){assert.ok(!box.box.isEmpty());box.box.getCenter(this.orbit.target)}}
let doc,index,api,opened=0,closed=0,payload,notices=[]
const path=o=>'/World/'+o.name
function setup(){
 const root=new T.Group(),world=new T.Group()
 world.name='World'
 root.add(world)
 index=new Map()
 for(const [name,x] of [['Entrada',-1],['Salida',1],['Alternativa',2]]){
  const o=new T.Mesh(new T.BoxGeometry(.4,.4,.4),new T.MeshStandardMaterial())
  o.position.set(x,0,1);o.name=name;world.add(o);index.set(o.uuid,o)
 }
 if(doc)backend.remove(doc.root)
 doc={factory:true,name:'Planta.usda',root,axis:'Z',unit:1}
 view.root=root;view.doc=doc;backend.add(root)
 root.updateMatrixWorld(true)
}
setup()
function mount(panel){
 assert.equal(api,undefined)
 api=panel
 return {open(){opened++},close(){closed++},update(){}}
}
const controller=createWiringController({view,scene:()=>doc,objects:()=>index,path,label:o=>o.name,
 notice:t=>notices.push(t),icon:()=>'',download:(data,file)=>payload={data,file},mount})
const run=(name,args)=>controller.action('wiring.'+name,args)
const list=options=>run('list',options)
const originalCount=backend.children.length
const csv='Id;Cable;Origen;Destino;Color;Sección;Ruta XYZ (m)\n'+
 'C01;W01;Entrada;Salida;RD;0.75;"[[-1,0,1],[0,0,1.4],[1,0,1]]"\n'+
 'C02;W02;Entrada;Salida;BK;1.25;\n'+
 'Omitida;W00;;Salida;BK;1;'
controller.refresh();controller.update()
assert.equal(backend.children.length,originalCount)
assert.equal((await list()).total,0)
assert.equal(api,undefined)
await run('open')
assert.equal(opened,1)
assert.equal(api.read().objects.length,3)
await api.loadFile(new File([csv],'prueba.csv'))
assert.equal(api.read().warnings.length,1)
const state=await list({limit:1})
assert.equal(state.total,2)
assert.equal(state.next,1)
assert.equal(state.connected,2)
assert.equal(state.rows[0].routePoints,3)
assert.equal((await list({offset:state.next})).rows[0].id,'C02')
await assert.rejects(list({limit:0}))
await run('filter',{mode:'both',cable:'W01'})
assert.equal((await list()).matched,1)
await run('focus',{id:'C01'})
const target=Array.from(index.keys())[2]
await run('bind',{endpoint:'Salida',id:target,offset:[0,.1,.2]})
controller.update()
assert.equal((await list()).rows[0].targetId,target)
await run('export',{format:'json'})
const saved=payload.data
assert.equal(JSON.parse(saved).rows.length,2)
assert.equal(JSON.parse(saved).bindings[0].endpoint,'Salida')
await run('export',{format:'csv'})
assert.equal(parseEplan(payload.data).rows.length,2)
await assert.rejects(run('import',{csv:'sin campos'}))
await assert.rejects(run('import',{csv:'{no válido'}))
await assert.rejects(run('import',{csv:JSON.stringify({...JSON.parse(saved),rows:[]})}))
const invalid=JSON.parse(saved)
invalid.bindings[0].offset=[5,null,-4]
await assert.rejects(run('import',{csv:JSON.stringify(invalid)}))
await assert.rejects(api.loadFile({name:'demasiado.json',size:33*1024*1024}))
assert.equal((await list()).rows[0].targetId,target)
assert.equal(view.wiringRoot.visible,true)

// Changing the stage assigns new UUIDs. Paths and the manual offset survive.
await run('filter',{mode:'only'})
assert.equal(view.wiringOnly,true)
controller.restoreView()
assert.equal((await list()).mode,'both')
assert.equal(view.wiringOnly,false)
controller.reset()
assert.ok(closed)
assert.equal(backend.children.length,originalCount)
setup()
const target2=Array.from(index.keys())[2]
assert.notEqual(target,target2)
await api.loadFile(new File([saved],'prueba.json'))
controller.refresh()
assert.equal((await list()).rows[0].targetId,target2)
assert.deepEqual((await list()).rows[0].targetOffset,[0,.1,.2])
await run('bind',{endpoint:'Salida',id:''})
assert.notEqual((await list()).rows[0].targetId,target2)
await run('import',{csv:saved})
assert.equal((await list()).rows[0].targetId,target2)

// The only fetch is the same-origin CSV explicitly requested by the user.
// Simulate an out-of-order local file read, a pending demo and a document swap.
const fetchBefore=globalThis.fetch
let responses=[]
try{
 globalThis.fetch=async(url,settings)=>{
  assert.equal(url,'./Nova_Cola_07_EPLAN.csv')
  assert.equal(settings.mode,'same-origin')
  assert.equal(settings.credentials,'omit')
  assert.equal(settings.redirect,'error')
  return new Promise(resolve=>responses.push(resolve))
 }
 doc.factory=false
 await assert.rejects(run('demo'),/fábrica/)
 assert.equal(responses.length,0)
 doc.factory=true
 const pendingFile=api.loadFile({name:'lento.json',size:100,text:()=>new Promise(resolve=>responses.push(resolve))})
 const pendingDemo=run('demo')
 await run('import',{csv:csv.replaceAll('C01','Nuevo')})
 responses.shift()(saved)
 responses.shift()(new Response(csv))
 assert.equal((await pendingFile).cancelled,true)
 assert.equal((await pendingDemo).cancelled,true)
 assert.equal((await list()).rows[0].id,'Nuevo')
 const bad=run('demo')
 responses.shift()(new Response('sin conexión',{status:503}))
 await assert.rejects(bad)
 assert.equal((await list()).rows[0].id,'Nuevo')
 const good=run('demo')
 responses.shift()(new Response(csv))
 assert.equal((await good).mode,'both')
 assert.equal(opened,2)
 assert.equal(camera.fov,43)
 const late=run('demo')
 controller.reset();setup()
 responses.shift()(new Response(csv))
 assert.equal((await late).cancelled,true)
 assert.equal((await list()).total,0)
}finally{globalThis.fetch=fetchBefore}
assert.ok(notices.length>=3)
const many=Array.from({length:118},(_,i)=>'K'+i+';Entrada;Salida;'+('abc'.repeat(250)))
await run('import',{csv:['Id;Origen;Destino;Función',...many].join('\n')})
let offset=0
const found=new Set()
do{
 const chunk=await list({offset,limit:5000})
 assert.ok(chunk.rows.length>0&&chunk.rows.length<=50)
 assert.ok(JSON.stringify(chunk).length<=32100)
 for(const r of chunk.rows){assert.ok(!found.has(r.id));found.add(r.id)}
 offset=chunk.next
}while(offset!==null)
assert.equal(found.size,many.length)
await run('import',{csv:'Id;Origen;Borne origen;Destino\nF1;Entrada;X1:1;Salida\nF2;Entrada;X1:2;Salida'})
const pin=(await list()).rows[0].sourceKey,target3=Array.from(index.keys())[2]
assert.equal(pin,'Entrada:X1:1')
await run('bind',{endpoint:pin,id:target3})
await run('export',{format:'json'})
await run('import',{csv:payload.data})
const pins=(await list()).rows
assert.equal(pins[0].sourceId,target3)
assert.notEqual(pins[1].sourceId,target3)
controller.reset()
console.log('EPLAN controller · import, binding, focus, CSV, JSON across scene IDs, recovery and pending reads OK')
