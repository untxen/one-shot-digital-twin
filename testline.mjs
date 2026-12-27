import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Flow,normalize} from './src/flow-engine.js'
import {runST,parseST} from './src/structured-text.js'
import {buildPlant,views} from './src/factory.js'
import {makeRobot} from './src/kinematics.js'
import {simulate} from './src/physics.js'

const text=f=>readFileSync('examples/'+f,'utf8').trim()
const graph=normalize(JSON.parse(text('linea.axisflow.json')))
assert.equal(graph.nodes.find(n=>n.id==='receta').params.code,text('linea.st'))
assert.equal(graph.nodes.find(n=>n.id==='enclavar').params.code,text('parada.st'))
for(const i of [0,1,2,3,458])assert.deepEqual(runST(text('linea.st'),{Piezas:i}),{Carril:i%4,Giro:40+8*(i%4),Hombro:i%4<2?49:46})
assert.deepEqual(runST(text('parada.st'),{PrimerPulso:1,Total:0}),{Contactos:1,Parada:true,Permiso:false})
assert.deepEqual(runST(text('parada.st'),{PrimerPulso:0,Total:0}),{Contactos:0,Parada:false,Permiso:true})
assert.deepEqual(runST('A := 4 + 2 * -3; // arithmetic\nIF a < 0 AND NOT Sensor THEN B := ABS(a); ELSE B := 0; END_IF;',{sensor:false}),{A:-2,B:2})
for(const code of ['D := 1 / 0;','A := unknown + 1;', 'A := 1; A := FALSE;', 'X := globalThis.fetch();', 'WHILE TRUE DO A := A + 1; END_WHILE;', 'IF TRUE THEN A := 1;', 'X := NOT 1;', 'X := 1e500;', 'A := 1' , 'A := 1;'.repeat(300)])assert.throws(()=>runST(code))
assert.throws(()=>parseST('IF TRUE THEN '.repeat(18)+'END_IF;'.repeat(18)))

const doc=buildPlant(readFileSync('src/plant.bin')),map=new Map(),path=new Map()
doc.root.traverse(o=>{
 map.set(o.uuid,o)
 const parts=[]
 for(let a=o;a!==doc.root;a=a.parent)parts.unshift(a.name)
 path.set('/'+parts.join('/'),o)
})
const rig=makeRobot(doc,map),mir=[...map.values()].find(o=>o.name==='MiR_100_03')
const cycle=async impact=>{
 let timeline=false,sim=false,physics,frames=0,source=null
 const axes=[]
 const execute=async (name,p,signal)=>{
  signal.throwIfAborted()
  switch(name){
   case 'factory.open':return {playing:false,loop:true}
   case 'factory.camera':assert.ok(views[p.index]);return {}
   case 'timeline.set':timeline=p.playing;return {playing:timeline}
   case 'signal.map':assert.equal(p.profile,'demo');assert.equal(p.source,'Linea.Contador');source=p.name;return {}
   case 'signal.read':assert.equal(source,p.name);assert.ok(sim);return {value:7,quality:'buena'}
   case 'simulation.start':assert.equal(timeline,false);sim=true;return {}
   case 'robot.tool':{
    const end=rig.ends.find(e=>e.b===path.get(p.id))
    assert.ok(end);rig.choose(end)
    return {}
   }
   case 'robot.axis':{
    const e=rig.axes[p.index-1]
    assert.ok(sim&&rig.chain(rig.end).includes(e))
    assert.ok(p.value>=e.j.min&&p.value<=e.j.max)
    rig.set(e,p.value)
    axes.push([e.o.name,p.value])
    return {}
   }
   case 'simulation.stop':sim=false;rig.stop();return {}
   case 'factory.impact':physics=await simulate(doc,map);timeline=true;return {}
   case 'scene.info':return {contacts:{...physics.stats},frame:frames*24/60,playbackPhysics:timeline}
   case 'flow.wait':{
    if(!physics||!timeline)return {}
    for(let i=0;i<Math.round(p.seconds*60);i++){
     const keys=mir.userData.keys,f=(++frames)*24/60
     const n=keys.findIndex(x=>x.frame>=f),a=keys[n-1],b=keys[n]
     mir.position.x=a.p[0]+(b.p[0]-a.p[0])*(f-a.frame)/(b.frame-a.frame)
     physics.step(1/60)
    }
    return {}
   }
   default:throw Error('Missing test adapter for '+name)
  }
 }
 const input=structuredClone(graph)
 if(!impact)input.nodes.find(n=>n.id==='vigilar').params.seconds=0
 const engine=new Flow(input,execute)
 try{
  while(engine.id)await engine.step()
  assert.equal(engine.steps,27)
  assert.equal(axes.length,4)
  assert.deepEqual(axes.map(x=>x[1]),[64,46,36,0])
  assert.equal(sim,false);assert.equal(timeline,false)
  assert.equal(engine.vars.control.Parada,impact)
  assert.equal(engine.vars.control.Permiso,!impact)
  assert.equal(engine.vars.resultado,impact?'Parada simulada por impacto':'Sin impactos en el intervalo')
  console.log('Línea 07',axes,engine.vars.control)
 }finally{physics?.stop();mir.position.x=mir.userData.keys[0].p[0]}
}
await cycle(true)
// Test the no-contact branch without moving cargo, as if the transport never started.
const original=mir.userData.keys
mir.userData.keys=original.map(k=>({...k,p:[-1,k.p[1],0]}))
await cycle(false)
mir.userData.keys=original
const cancel=new Flow(graph,async()=>({}))
cancel.stop()
await assert.rejects(cancel.step(),/Detenido/)
console.log('ST, physical contacts, FANUC program, both branches and cancellation OK')
