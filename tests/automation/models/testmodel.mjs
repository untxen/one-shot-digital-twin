import assert from 'node:assert/strict'
import {compileModel} from '../../../src/automation/models/model-engine.js'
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

