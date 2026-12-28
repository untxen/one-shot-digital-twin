import assert from 'node:assert/strict'
import {compileModel} from '../../../src/automation/models/model-engine.js'
import {blockTypes,compileBlocks,filterDemo,getBlockInputs,renameBlockReference,toBlocks} from '../../../src/automation/models/model-blocks.js'
import {modelPresets,runtime} from '../../../src/automation/models/model-runtime.js'
import {inspectFMU,exportFMU} from '../../../src/automation/models/fmu.js'
import {Flow} from '../../../src/automation/flows/flow-engine.js'
import sample from '../../../examples/deposito.axisflow.json' with {type:'json'}
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' != '+y)
const raw=expr=>({version:1,name:'Prueba',step:.01,variables:[{name:'a',role:'output',expr}]})
near(compileModel(raw(' -2 ^ 2 + 2 ^ 3 ^ 2 + sin(pi/2) ')).read().values.a,509)
for(const expr of ['1/0','a','null','constructor()','this.x','pow(7)','1=2','3;alert(1)','sqrt(-1)','9e999','max(1,2,3)','x','-1.0;',''])assert.throws(()=>compileModel(raw(expr)))
const loop=raw('b');loop.variables.push({name:'b',role:'output',expr:'a'})
assert.throws(()=>compileModel(loop),/algebraico/)
const tank=compileModel(modelPresets.tank)
near(tank.advance(4.21).values.volumen,50-44*Math.exp(-.08*4.21))
const prior=tank.read()
for(const x of [{volumen:4},{perdida:0},{caudal:NaN},{caudal:Infinity}])assert.throws(()=>tank.advance(2,x))
assert.deepEqual(tank.read(),prior)
const bad=compileModel(raw('1/(1-t)'))
assert.throws(()=>bad.advance(1))
assert.equal(bad.read().time,0)
const motor=compileModel(modelPresets.motor)
near(motor.advance(1.59).values.omega,20*(1-Math.exp(-1.59*.12/.18)))
for(const m of Object.values(modelPresets))assert.deepEqual(inspectFMU(exportFMU(m)).model,m)
let quality='buena',sim=false,actual
const e=runtime({signal:n=>({quality,value:n==='Q'?8:4}),find:()=>({userData:{light:{}}}),path:()=>'/Light',apply:(r,x)=>actual=x,simulating:()=>sim})
e.bind({port:'caudal',source:'Q',gain:.5,bias:1});e.bind({port:'nivel',target:'/Light',property:'light',gain:2})
e.run('linked');e.tick(1);near(e.read().time,0)
sim=true;e.tick(.019);near(e.read().time,0)
e.tick(.001);near(e.read().time,.02);near(e.read().values.caudal,5);near(actual,e.read().values.nivel*2)
quality='caducada';assert.throws(()=>e.tick(.02),/caducada/);assert.equal(e.mode,'paused')
sim=false;e.links.clear()
const f=new Flow(sample,(cmd,p)=>{
 if(cmd==='model.preset')return e.configure(modelPresets[p.preset])
 if(cmd==='model.step')return e.advance(p.seconds,p.inputs)
 if(cmd==='model.read')return e.read()
 throw Error(cmd)
})
while(f.id)await f.step()
const {time,values}=f.vars.medida
near(time,10)
assert.ok(values.nivel>37&&values.nivel<43)
console.log('FMI · RK4, rollback, FMU round trip, 3D mappings, stale signals and ST feedback OK',values.nivel)
const curve=compileModel(modelPresets.tank),records=[]
const end=curve.advance(60,{},records)
assert.equal(records.length,499)
near(end.values.volumen,50-44*Math.exp(-.08*60))
for(const row of records)near(row.values.volumen,50-44*Math.exp(-.08*row.time))
assert.throws(()=>curve.advance(60,{caudal:NaN},records))
assert.equal(records.length,499)
console.log('model.step · 60 s de trayectoria y 500 muestras verificadas con la solución analítica.')

// Each first-order filter owns its memory. A step followed by a sign change
// checks both exponential transients, not only the two steady-state limits.
const fresh=()=>structuredClone(filterDemo.blocks)
const model=blocks=>({version:1,name:'Banco FMI',step:.005,blocks})
const resolved=compileBlocks(fresh(),.005)
assert.deepEqual(resolved.variables,filterDemo.variables)
assert.deepEqual(resolved.blocks,filterDemo.blocks)
const filters=compileModel({...model(fresh()),variables:[{name:'obsolete',role:'output',expr:'1/0'}]})
assert.deepEqual(toBlocks(JSON.parse(JSON.stringify(filters.model))),filterDemo.blocks)
assert.equal(filters.model.variables.filter(v=>v.role==='state').length,2)
const signal=(s,v,u)=>{
 for(const {name} of filterDemo.blocks.nodes)assert.ok(Number.isFinite(s.values[name]))
 near(s.values.paso_bajo,v)
 near(s.values.paso_alto,u-v)
 near(s.values.baja,v)
 near(s.values.alta,u-v)
}
signal(filters.read(),0,1)
for(const dt of [.013,.187,.375,.425]){
 const s=filters.advance(dt)
 signal(s,1-Math.exp(-Math.PI*s.time),1)
}
const previous=filters.read().values.baja
signal(filters.advance(0,{entrada:-2}),previous,-2)
signal(filters.advance(.4),-2+(previous+2)*Math.exp(-Math.PI*.4),-2)
signal(filters.reset({entrada:0}),0,0)
const distinct=fresh()
distinct.nodes[1].start=.2
distinct.nodes[2].start=.7
distinct.nodes[1].cutoff=1
const adjusted=compileModel({...filterDemo,blocks:distinct}).advance(.31)
near(adjusted.values.baja,1-.8*Math.exp(-2*Math.PI*.31))
near(adjusted.values.alta,.3*Math.exp(-Math.PI*.31))
const collision=fresh()
collision.nodes[0].name='_mem_paso_alto'
assert.equal(new Set(compileBlocks(collision,.005).variables.map(v=>v.name)).size,6)

const block=(type,name,params={})=>({id:name,name,type,...params})
const edge=(from,to,port=0)=>({from,to,port})
const feedback={
 nodes:[block('subtract','error'),block('integrator','posicion'),block('input','objetivo'),block('gain','velocidad',{gain:2})],
 edges:[edge('objetivo','error'),edge('posicion','error',1),edge('error','velocidad'),edge('velocidad','posicion')]
}
near(compileModel(model(feedback)).advance(1).values.posicion,1-Math.exp(-2))
feedback.nodes[1].type='lowpass'
assert.doesNotThrow(()=>compileBlocks(feedback,.005))
for(const type of ['gain','highpass']){
 feedback.nodes[1].type=type
 assert.throws(()=>compileBlocks(feedback,.005),/Lazo algebraico.*error.*posicion/)
}
const math={
 nodes:[block('sine','onda',{frequency:.5,amplitude:2,offset:1}),block('parameter','factor',{start:4}),
        block('sum','suma'),block('product','producto'),block('divide','cociente'),block('limit','recorte',{min:-1,max:5})],
 edges:[edge('onda','suma'),edge('factor','suma',1),edge('suma','producto'),edge('factor','producto',1),
        edge('producto','cociente'),edge('factor','cociente',1),edge('cociente','recorte')]
}
const calc=compileModel(model(math))
const top=calc.advance(.5).values
near(top.onda,3);near(top.suma,7);near(top.producto,28);near(top.cociente,7);near(top.recorte,5)
near(calc.advance(1).values.recorte,3)
const saved=calc.read()
assert.throws(()=>calc.reset({factor:0}))
assert.deepEqual(calc.read(),saved)
math.nodes.at(-1).min=6
assert.throws(()=>compileBlocks(math,.005),/mínimo/)

// Formula migration preserves the exact ordering of the original FMI ports,
// recurrent state terms, table text and values. References are whole tokens.
for(const p of Object.values(modelPresets)){
 const restored=compileModel({...p,blocks:toBlocks(p)})
 const old=compileModel(p)
 assert.deepEqual(restored.model.variables,old.model.variables)
 assert.deepEqual(restored.advance(.391),old.advance(.391))
}
const expr='gain * (u - x) + 1e-3 * sin(2*pi*t) + u + .1E+3'
assert.deepEqual(getBlockInputs({type:'derivative',name:'x',expr}),['gain','u'])
assert.deepEqual(getBlockInputs({type:'formula',name:'z',expr:'max(u, sin('}),['u'])
assert.equal(renameBlockReference('1e-4 + e + entrada + exp(e)','e','valor'),'1e-4 + valor + entrada + exp(valor)')
assert.equal(blockTypes.derivative.params.expr.default,'0')
const migrated=toBlocks(modelPresets.tank)
assert.ok(migrated.edges.every(e=>e.from!==e.to))
const wrong=structuredClone(migrated)
wrong.edges[0].from=wrong.nodes.find(n=>n.name==='capacidad').id
assert.throws(()=>compileBlocks(wrong,.02),/expresión/)
for(const change of [
 g=>g.nodes[1].id=g.nodes[0].id, g=>g.nodes[2].name=g.nodes[1].name,
 g=>g.nodes[1].type='constructor', g=>g.nodes[1].id='__proto__',g=>g.nodes[0].name='constructor',
 g=>g.nodes[2].name='u; return 0',g=>g.nodes[1].x=NaN,g=>g.nodes[0].unit='<x>',
 g=>g.nodes[1].cutoff=0,g=>g.nodes[1].cutoff=200,g=>g.nodes[0].start='1; alert(1)',
 g=>g.edges.pop(),g=>g.edges.push(g.edges[0]),g=>g.edges[0].from='out_lp',
 g=>g.edges[0].from='missing',g=>g.edges[0].port='0',g=>g.edges[0].port=1,g=>g.edges[0].port=-1
]){
 const diagram=fresh();change(diagram)
 assert.throws(()=>compileBlocks(diagram,.005))
 assert.throws(()=>compileModel(model(diagram)))
}
for(const expr of ['0;1','sin(1);','1/0','this.value','x.constructor','2+']){
 assert.throws(()=>compileBlocks({nodes:[block('formula','test',{expr})],edges:[]},.01))
}
assert.throws(()=>compileBlocks({nodes:[block('gain','x')],edges:[edge('x','x')]},.01),/Lazo algebraico/)
assert.throws(()=>compileBlocks({nodes:Array.from({length:49},(_,i)=>block('input','u'+i)),edges:[]},.01))
console.log('Bloques FMI · filtros complementarios, realimentación, aritmética, migración y validación de conexiones OK')

