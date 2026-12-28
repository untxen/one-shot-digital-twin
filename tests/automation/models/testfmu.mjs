import assert from 'node:assert/strict'
import {strToU8,strFromU8,zipSync,unzipSync} from 'fflate'
import {exportFMU,inspectFMU} from '../../../src/automation/models/fmu.js'
import {compileModel} from '../../../src/automation/models/model-engine.js'

const xml='modelDescription.xml',json='resources/easytwin.json'
const motor={version:1,name:'Motor "P&Q" <prueba>',step:.02,variables:[
 {name:'gain',role:'parameter',unit:'1/s',start:2},
 {name:'drive',role:'input',unit:'rad/s',start:1},
 {name:'power',role:'output',unit:'W',expr:'torque * speed'},
 {name:'speed',role:'state',unit:'rad/s',expr:'gain*(drive-speed)'},
 {name:'torque',role:'output',unit:'N.m',expr:'0.3+cos(t)'},
 {name:'angle',role:'state',unit:'rad',expr:'speed'}
]}
const bytes=exportFMU(motor),files=unzipSync(bytes),parsed=inspectFMU(bytes.buffer)
assert.deepEqual(Object.keys(files).sort(),[xml,json,'sources/model.c'])
assert.deepEqual(parsed.model,compileModel(motor).model)
assert.equal(parsed.kind,'CoSimulation')
assert.equal(parsed.version,'2.0')
assert.equal(parsed.name,motor.name)
assert.deepEqual(parsed.variables.map(v=>v.role),['parameter','input','output','output','output','output'])
assert.deepEqual(parsed.variables.map(v=>v.start),[2,1,null,0,null,0])
const desc=strFromU8(files[xml]),src=strFromU8(files['sources/model.c'])
assert.ok(desc.includes('<SourceFiles><File name="model.c"/></SourceFiles>'))
assert.ok(desc.includes('<InitialUnknowns><Unknown index="3"/><Unknown index="5"/></InitialUnknowns>'))
assert.ok(src.includes(desc.match(/guid="([^"]+)"/)[1]))
assert.ok(src.includes(desc.match(/modelIdentifier="([^"]+)"/)[1]+'_'))
assert.ok(src.includes('fmi2DoStep')&&src.includes('fmi2SetReal')&&src.includes('fmi2GetReal'))
assert.ok(!src.includes(motor.name)&&src.indexOf('v[4] = ')<src.indexOf('v[2] = '))
assert.equal(inspectFMU(files[xml]).model,undefined)
const engine=compileModel(parsed.model)
engine.reset({gain:3})
for(const dt of [.137,.2,.29,.373])engine.advance(dt,{drive:2.5})
assert.ok(Math.abs(engine.read().values.speed-2.5*(1-Math.exp(-3)))<3e-7)

const units=['L','L/s','1/s','%','kg.m2','N.m.s','rpm','m3/s','m2','m3','s','1']
const unitFile=exportFMU({...motor,variables:units.map((unit,i)=>({name:'x'+i,unit,role:'input'}))})
assert.equal(strFromU8(unzipSync(unitFile)[xml]).match(/<BaseUnit /g).length,units.length)
assert.deepEqual(inspectFMU(unitFile).variables.map(v=>v.unit),units)

const foreign='<?xml version="1.0"?><fmiModelDescription fmiVersion="3.0" modelName="Grúa &amp; motor" instantiationToken="x">'+
 '<ModelExchange modelIdentifier="test"/><CoSimulation modelIdentifier="test"/>'+
 '<TypeDefinitions><Float64Type name="Velocity" unit="m/s"/></TypeDefinitions><ModelVariables>'+
 '<Float64 name="vel" causality="input" valueReference="419" declaredType="Velocity" start="-1.3e1"/>'+
 '<Boolean name="switch" causality="output" valueReference="3" start="true"/>'+
 '<String name="label" valueReference="8"><Start value="A&#x20;B"/></String>'+
 '<UInt64 name="key" valueReference="9" start="18446744073709551615"/>'+
 '</ModelVariables><ModelStructure/></fmiModelDescription>'
const external={[xml]:strToU8(foreign),'binaries/win64/test.dll':strToU8('ignored')}
const meta=inspectFMU(zipSync(external,{level:0}))
assert.deepEqual(meta,inspectFMU(foreign))
assert.equal(meta.name,'Grúa & motor')
assert.equal(meta.kind,'ModelExchange + CoSimulation')
assert.equal(meta.variables[0].unit,'m/s')
assert.deepEqual(meta.variables.map(v=>v.start),[-13,true,'A B','18446744073709551615'])
assert.equal(meta.model,undefined)
assert.equal(inspectFMU(foreign.replace('ModelExchange','ScheduledExecution')).kind,'CoSimulation + ScheduledExecution')

for(const path of ['../test','/abs','a\\bad','C:/bad','x/../y','MODELDESCRIPTION.XML'])
 assert.throws(()=>inspectFMU(zipSync({...external,[path]:strToU8('bad')})))
for(const text of ['<!DOCTYPE fmiModelDescription SYSTEM "x">'+foreign,foreign.replace('&amp;','&external;'),
 foreign.replace('3.0','1.0'),foreign.slice(0,-5),foreign.replace('name="key"','name="vel"')])
 assert.throws(()=>inspectFMU(text))
const oversized=bytes.slice(),view=new DataView(oversized.buffer)
view.setUint32(view.getUint32(oversized.length-6,true)+24,9*1024**2,true)
assert.throws(()=>inspectFMU(oversized))
const invalid=zipSync(external,{level:0})
invalid[30+xml.length+4]^=1
assert.throws(()=>inspectFMU(invalid))
assert.throws(()=>inspectFMU(zipSync({...files,[json]:strToU8(JSON.stringify({...motor,name:'bad'}))})))
assert.throws(()=>exportFMU({...motor,variables:[{name:'bad',role:'output',expr:'eval(1)'}]}))
console.log('FMI · 2.0 source CS round-trip, 3.x metadata, units, RK4, ZIP integrity, paths and XML entity rejection OK')
