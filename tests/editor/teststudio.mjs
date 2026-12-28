import '../openusd/node-usd.mjs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {generate,packageUSD} from '../../src/openusd/write.js'
const {processUSD}=await import('../../src/openusd/usd-worker.js')
const {nativeScene}=await import('../../src/openusd/io.js')
import {assembly,group} from '../../src/robots/robot.js'
import {lights,lamp} from '../../src/rendering/lighting.js'
import {normalize,Flow} from '../../src/automation/flows/flow-engine.js'
import {catalog,check,template} from '../../src/copilot/commands.js'
import {createMCP} from '../../src/copilot/mcp.js'
import {collect} from '../../src/rendering/cpu.js'
import {cpuRender} from '../../src/rendering/cpu-worker.js'
import {unzipSync} from 'fflate'
for(const [name,info] of Object.entries(catalog))check(name,info.sample,true)
const graph=normalize(template)
const calls=[]
const engine=new Flow(graph,async n=>calls.push(n))
while(engine.id)await engine.step()
assert.deepEqual(calls,graph.nodes.map(n=>n.command))
assert.throws(()=>normalize({...graph,start:'missing'}))
assert.throws(()=>check('robot.axis',{index:1,value:'invalid'}))
const loop=new Flow({name:'Test',version:1,start:'a',nodes:[
 {id:'a',command:'flow.set',params:{name:'x',value:0},next:'b'},
 {id:'b',command:'flow.repeat',params:{count:3},next:'c',otherwise:'d'},
 {id:'c',command:'flow.add',params:{name:'x',value:1},next:'b'},
 {id:'d',command:'flow.if',params:{left:'$x',operator:'eq',right:3},next:'e',otherwise:'c'},
 {id:'e',command:'scene.info',params:{},as:'scene'}
]},async()=>({ok:true}))
while(loop.id)await loop.step()
assert.equal(loop.vars.x,3);assert.equal(loop.vars.scene.ok,true)
console.log('Axis Flow · sample, loops, variables, branching and validation OK')
const rpc=createMCP(async(name,p)=>{check(name,p);return {name,p}})
const send=(name,params)=>rpc({jsonrpc:'2.0',id:123,method:'tools/call',params:{name,arguments:params}})
assert.equal((await send('axis_inspect',{})).result.isError,false)
assert.equal((await send('axis_run',{command:'ui.action',params:'{"action":"bogus"}'})).result.isError,true)
assert.equal((await send('axis_run',{command:'scene.info',params:'{}'})).result.isError,false)
assert.equal((await send('axis_run',{command:'scene.info',params:'{"__proto__":{}}'})).result.isError,true)
console.log('MCP · tools and input validation OK')
const doc=assembly()
for(const [type,[,kind]] of Object.entries(lights)){
 const o=group('Lamp_'+type,doc.root.children[0],[1,1,2])
 o.userData={kind,light:{...lamp(type),exposure:1.75,temperature:4300,kelvin:true,intensity:14.5,color:[.94,.72,.69]}}
}
const text=generate(doc),path='scene.usda',files=unzipSync(packageUSD(path,text,{}))
const loaded=await processUSD({files,path})
assert.equal(loaded.lights.length,Object.keys(lights).length)
const stage=nativeScene(loaded,{files,path})
for(const type of Object.keys(lights)){
 const l=stage.root.getObjectByName('Lamp_'+type).userData.light
 assert.equal(l.type,type)
 assert.equal(l.exposure,1.75);assert.equal(l.temperature,4300);assert.equal(l.kelvin,true);assert.equal(l.intensity,14.5)
 assert.equal(l.shadow,lamp(type).shadow)
 assert.ok(Math.abs(l.color[0]-.94)<1e-5)
}
const spot=stage.root.getObjectByName('Lamp_spot')
spot.userData.light.intensity=27;spot.userData.lightEdit=true
stage.source={files,path}
const overlay=generate(stage)
const result=await processUSD({files:{...files,'edit.usda':overlay},path:'edit.usda'})
assert.equal(result.lights.find(x=>x.name==='Lamp_spot').intensity,27)
assert.equal(result.lights.find(x=>x.name==='Lamp_spot').shaping.coneAngle,28)
console.log('UsdLux · 7 types, USDZ, temperature, exposure, shadows and edited layer OK')
const camera=new T.PerspectiveCamera(33,1,.05,60);camera.up.set(0,0,1);camera.position.set(4,-9,5);camera.lookAt(0,0,2.4)
const sun=new T.DirectionalLight(0xffefdd,2.4);sun.position.set(-2,-4,4);sun.castShadow=true
const lightsGroup=new T.Group();lightsGroup.add(sun)
const off=new T.DirectionalLight(0,0)
const data=collect({camera,root:doc.root,draw(){},host:{clientWidth:320,clientHeight:320},doc:{lighting:{shadows:true},ground:true},lights:lightsGroup,key:sun,rim:off,fill:off,lighting:{units:new Map()},scene:{environmentIntensity:.7},renderer:{toneMappingExposure:1},size:5,floor:new T.Group()},160,'normal')
let end=false,orange=0
cpuRender(data,r=>{for(let i=0;i<r.pixels.length;i+=4)if(r.pixels[i]>r.pixels[i+1]*1.3)orange++;end=r.complete})
assert.ok(end&&orange>100)
console.log('CPU · ray-traced arm, colored pixels',orange)
