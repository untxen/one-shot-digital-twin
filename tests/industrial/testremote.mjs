import assert from 'node:assert/strict'
import {remoteModel,modelAddress} from '../../src/industrial/remote-model.js'
import {mountSignals} from '../../src/industrial/signals.js'

const endpoint='http://127.0.0.1:4197'
for(const bad of ['ftp://localhost','http://192.168.10.11:8080','http://localhost.example','https://user:pass@example.org',
 'https://example.org/o?auth=123','https://example.org/o#x','https://host/file.fmu','file:///usr/a','https://host\\bad']){
 assert.throws(()=>modelAddress(bad))
}
assert.equal(modelAddress('https://models.example.org/tank/'),'https://models.example.org/tank')
assert.equal(modelAddress('http://[::1]:4197/'),'http://[::1]:4197')
assert.throws(()=>remoteModel(endpoint,'Bearer una_clave'),/prefijo/)
const vars=[
 {name:'nivel',causality:'output',type:'Real',unit:'%',description:'Medida de nivel'},
 {name:'caudal',causality:'input',type:'Real',unit:'L/s'},
 {name:'permiso',causality:'input',type:'Boolean'},
 {name:'cuenta',causality:'input',type:'Integer'},
 {name:'maximo',causality:'parameter',type:'Real',unit:'L'},
 ...Array.from({length:98},(_,i)=>({name:'x'+i,causality:'output',type:'Real'}))
]
const model={name:'Depósito remoto',writable:true,fmiVersion:'2.0',variables:vars}
const sample={time:1,values:{nivel:50,caudal:2.5,permiso:true,cuenta:1,maximo:65}}
const transport=globalThis.fetch,requests=[],token='demo_'+crypto.randomUUID()
let failure=0
globalThis.fetch=async (url,options)=>{
 requests.push([url,options])
 assert.equal(options.redirect,'error')
 assert.equal(options.credentials,'omit')
 assert.equal(options.cache,'no-store')
 assert.equal(options.mode,'cors')
 assert.equal(options.referrerPolicy,'no-referrer')
 if(options.signal.aborted)throw options.signal.reason
 if(options.headers.Authorization!=='Bearer '+token)return Response.json({error:'denegado'},{status:401})
 if(failure)return Response.json({error:'datos privados del servidor'},{status:failure})
 if(url===endpoint+'/model')return Response.json(model)
 if(url===endpoint+'/inputs'){
  assert.equal(options.method,'POST')
  Object.assign(sample.values,JSON.parse(options.body).values)
 }else assert.equal(url,endpoint+'/values')
 return Response.json(sample)
}
const client=remoteModel(endpoint,token)
await assert.rejects(remoteModel(endpoint).connect(),/denegado/)
assert.equal((await client.connect()).variables.length,100)
assert.equal(client.metadata(100).variables.length,3)
assert.equal(client.sample.values.maximo.value,65)
assert.ok(client.sample.values.x0.error)
assert.ok(!JSON.stringify(client).includes(token))
assert.throws(()=>client.metadata(-1))
const count=requests.length
for(const [field,value] of [['nivel','1'],['maximo','4'],['desconocida','4'],['permiso','sí'],['cuenta','3.5'],['caudal',''],['caudal','NaN'],['caudal','1e9999']]){
 await assert.rejects(client.write(field,value))
}
assert.equal(requests.length,count)
assert.equal((await client.write('caudal','4,5')).caudal.value,4.5)
assert.equal((await client.write('permiso',0)).permiso.value,false)
assert.equal((await client.write('cuenta','12')).cuenta.value,12)
client.close()
assert.throws(()=>client.metadata())
await assert.rejects(client.read(),/cerró/)
model.writable=false
const readOnly=remoteModel(endpoint,token)
await readOnly.connect()
await assert.rejects(readOnly.write('caudal',1),/solo/i)
readOnly.close()
model.writable=true
vars.push(vars[0])
await assert.rejects(remoteModel(endpoint,token).connect(),/únicos/)
vars.pop()
model.name=token
await assert.rejects(remoteModel(endpoint,token).connect(),/credencial/)
model.name='Depósito remoto'
const http=globalThis.fetch
for(const r of [new Response('html'),new Response('{',{headers:{'Content-Type':'application/json'}}),Response.json({name:'Modelo',variables:[]}),Response.json({large:'x'.repeat(2**21)})]){
 globalThis.fetch=async()=>r
 await assert.rejects(remoteModel(endpoint).connect())
}
globalThis.fetch=http

// Lightweight browser doubles exercise the same profile controls that open a live session.
const controls=new Map(),storage=new Map()
const $=name=>{
 if(!controls.has(name))controls.set(name,{
  value:'',hidden:true,checked:false,textContent:'',classList:{toggle(){},add(){},remove(){}},
  querySelectorAll:()=>[],querySelector:()=>null,replaceChildren(){this.innerHTML=''},addEventListener(){},
  showModal(){this.open=true},close(){this.open=false}
 })
 return controls.get(name)
}
const keep=Object.fromEntries(['location','localStorage','window','setInterval'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]))
const put=(key,value)=>Object.defineProperty(globalThis,key,{configurable:true,value})
put('location',{hostname:'app.example.org',search:'?panel=signals&remote=1'})
put('window',new EventTarget())
put('localStorage',{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)})
put('setInterval',()=>{})
let exported,running=false,applied=[]
const api=mountSignals({$,esc:String,icon:()=>'',notice(){},download:text=>{exported=text},scene:()=>({name:'Prueba'}),
 objects:()=>new Map(),find:()=>({userData:{}}),path:()=>'/Tanque',simulating:()=>running,
 run:()=>{running=true},apply:(row,value)=>applied.push([row.name,value])})
const manual=key=>$(key).onclick({isTrusted:true})
const callsBefore=requests.length
await api.action('signal.open',{})
assert.equal(requests.length,callsBefore)
assert.equal($('#ioProtocol').value,'remote')
assert.equal($('#ioAddress').value,endpoint)
$('#ioBearer').value=token
await manual('#ioConnect')
assert.equal($('#ioState').textContent,'En línea')
assert.equal($('#ioBearer').value,'')
assert.equal($('#ioDriver').hidden,true)
assert.match($('#ioNodes').innerHTML,/Medida de nivel/)
const profile='Depósito remoto'
assert.equal((await api.action('signal.browse',{profile,offset:100})).total,103)
await api.action('signal.map',{profile,source:'nivel',name:'altura',property:'z',target:'Tanque',gain:.025,bias:-.1})
await api.action('signal.map',{profile,source:'permiso',name:'activo'})
await assert.rejects(api.action('signal.map',{profile,source:'desconocido',name:'fallo'}))
await api.tick(true)
assert.equal(api.read('altura').value,1.15)
assert.equal(api.read('activo').value,false)
assert.equal(applied.length,0)
$('#ioSource').value='caudal'
$('#ioSource').oninput()
assert.equal($('#ioInputRow').hidden,false)
$('#ioInputValue').value='3,75'
await $('#ioWrite').onclick({isTrusted:false})
assert.equal(sample.values.caudal,4.5)
await manual('#ioWrite')
assert.equal(sample.values.caudal,3.75)
await manual('#ioExport')
const publicState=JSON.stringify([exported,[...storage],await api.action('signal.list',{}),await api.action('signal.browse',{profile})])
assert.ok(!publicState.includes(token))
assert.ok(!publicState.includes('Authorization'))
await manual('#ioRun')
sample.time=2
sample.values.nivel=70
const value=await api.action('signal.read',{name:'altura'})
assert.equal(value.modelTime,2)
assert.deepEqual(applied,[['altura',1.65]])
failure=503
await api.tick(true)
assert.equal(api.read('altura').value,null)
assert.match(api.read('altura').quality,/HTTP 503/)
failure=0
sample.values.nivel='100'
await api.tick(true)
assert.match(api.read('altura').quality,/incompatible/)
assert.equal(applied.length,1)
sample.values.nivel=40
await api.tick(true)
assert.equal(api.read('altura').value,.9)
await manual('#ioDisconnect')
assert.equal(api.read('altura').quality,'sin datos')
await assert.rejects(api.action('signal.browse',{profile}))
globalThis.fetch=transport
for(const [k,d] of Object.entries(keep)){
 if(d)Object.defineProperty(globalThis,k,d)
 else delete globalThis[k]
}
console.log('Remote model · typed HTTP profile, 103 variables, mapping, simulation, explicit input, session token and disconnect OK')

// Optional test against the bundled demo, launched separately on the same machine.
if(process.argv.includes('--demo')){
 const live=remoteModel('http://127.0.0.1:4198')
 const info=await live.connect(),v=await live.read()
 assert.equal(info.total,6)
 assert.equal(typeof v.nivel.value,'number')
 assert.equal(typeof v.alarma.value,'boolean')
 console.log('Live demo ·',info.name,v.nivel.value.toFixed(3)+'%',v.nivel.modelTime+' s')
 live.close()
}
