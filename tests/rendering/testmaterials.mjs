import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {mock} from 'node:test'
import * as T from 'three'
import {unzipSync} from 'fflate'
import {buildPlant} from '../../src/factory/factory.js'
import {hall} from '../../src/visits/walk.js'
import {loadSurfaces,mapHall,texturePaths,surfaceFile,previewMaps} from '../../src/rendering/surfaces.js'
import {generate,packageUSD} from '../../src/openusd/write.js'
import {panelData} from '../../src/factory/instruments.js'
import {liters} from '../../src/physics/fluids/pouring.js'
import {cncStatus} from '../../src/factory/cnc/cnc.js'
import {Lighting,studio} from '../../src/rendering/lighting.js'
import {clerestory} from '../../src/rendering/daylight.js'
import {adjustments,defaultPlantLight,initialPlantLight,rememberLight} from '../../src/visits/walk-lights.js'
import {check} from '../../src/copilot/commands.js'
import {createMCP} from '../../src/copilot/mcp.js'

// Keep this test independent of the browser's real storage and permissions.
const cache=new Map(),storage={
 getItem:k=>cache.get(k)??null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)
}
const original=defaultPlantLight()
assert.equal(original.preset,'plant')
assert.deepEqual(initialPlantLight(storage),original)
const saved={...original,ev:-1.45,key:1.75,fill:.5,rim:.85,environment:.6,ceiling:2.5,ceilingK:3500,shadows:false}
assert.ok(rememberLight({...saved,extra:'ignored'},storage))
assert.deepEqual(initialPlantLight(storage),saved)
const [key]=cache.keys()
assert.ok(!('extra' in JSON.parse(cache.get(key))))
for(const [field,,min,max] of adjustments){
 for(const [input,expected] of [[min-1,min],[max+1,max],['NaN',original[field]]]){
  cache.set(key,JSON.stringify({...saved,[field]:input}))
  assert.equal(initialPlantLight(storage)[field],expected,field)
 }
}
for(const bad of ['{','null','{"preset":"__proto__"}','{"preset":"constructor"}']){
 cache.set(key,bad)
 assert.deepEqual(initialPlantLight(storage),original)
}
const blocked=new Proxy({},{get(){throw Error('Storage disabled')}})
assert.equal(rememberLight(saved,blocked),false)
assert.deepEqual(initialPlantLight(blocked),original)
assert.ok(rememberLight(null,storage))
assert.equal(cache.size,0)
assert.deepEqual(initialPlantLight(storage),original)

const doc=buildPlant(readFileSync('assets/plant/plant.bin')),root=doc.root
root.updateMatrixWorld(true)
const shell=hall(root)
mapHall(shell)
assert.equal(shell.getObjectByName('Cerramiento_wall').material.userData.pbrTexture,'wall')
assert.equal(shell.getObjectByName('Cerramiento_roof').material.userData.pbrTexture,'satin')
const finishes=new Map(),panels=new Set()
let surfaces=0
root.traverse(o=>{
 const instrument=o.userData.instrument
 if(instrument){
  assert.ok(instrument.width>0&&instrument.height>0)
  panels.add(instrument.id)
 }
 const kind=o.material?.userData?.pbrTexture
 if(!kind)return
 const {uv,position}=o.geometry.attributes
 assert.equal(uv.itemSize,2)
 assert.equal(uv.count,position.count,o.name)
 assert.ok(uv.array.every(Number.isFinite),o.name)
 if(!finishes.has(kind))finishes.set(kind,o.material)
 surfaces++
})
assert.deepEqual([...finishes.keys()].sort(),['coat','concrete','fibre','jack','jacklabel','lift','liftlabel','satin','wall','wood'])
const paths=texturePaths(root),files={}
assert.equal(paths.length,20)
for(const path of paths){
 const jpeg=files[path]=readFileSync('assets/textures/'+path)
 assert.equal(jpeg.readUInt16BE(0),0xffd8,path)
 assert.equal(jpeg.readUInt16BE(jpeg.length-2),0xffd9,path)
}
// Export one compact swatch per real factory finish, keeping the full plant
// out of the test USDZ. Inspect the authored shaders as well as file contents.
const sample={root:new T.Group(),axis:'Z',unit:1,start:0,end:1,fps:24}
for(const [kind,m] of finishes){
 const swatch=new T.Mesh(new T.BoxGeometry(),m)
 swatch.name=kind
 sample.root.add(swatch)
 const {nodes,sockets}=previewMaps(m,'Looks/'+kind)
 assert.ok(nodes.includes('@'+surfaceFile(kind,'diff')+'@'))
 assert.ok(sockets.includes('inputs:diffuseColor.connect'))
 if(['wall','concrete','wood','lift','jack'].includes(kind)){
  assert.ok(sockets.includes('inputs:normal.connect'))
  assert.ok(sockets.includes('inputs:roughness.connect'))
 }
}
const text=generate(sample,false,true)
assert.match(text,/texCoord2f\[\] primvars:st/)
assert.doesNotMatch(text,/NaN|Infinity|undefined/)
const bundle=unzipSync(packageUSD('finish.usda',text,files))
for(const path of paths){
 assert.ok(text.includes('@'+path+'@'),path)
 assert.ok(files[path].equals(bundle[path]))
}
// Stub only image decoding. The real loader must share the texture
// handles across both views and release them when leaving the factory.
const decoded=new Map(),released=new Set()
const load=mock.method(T.TextureLoader.prototype,'load',(url,ready)=>{
 const t=new T.Texture()
 assert.ok(!decoded.has(url))
 decoded.set(url,t)
 t.addEventListener('dispose',()=>released.add(url))
 ready(t)
 return t
})
try{
 const view={root,renderer:{capabilities:{getMaxAnisotropy:()=>8}},invalidate(){}}
 const maps=loadSurfaces(view)
 maps.bind(shell)
 assert.equal(decoded.size,paths.length)
 for(const [kind,m] of finishes){
  assert.equal(m.map,decoded.get('./'+surfaceFile(kind,'diff')))
  assert.equal(m.map.wrapS,T.RepeatWrapping)
  assert.equal(m.map.wrapT,T.RepeatWrapping)
  if(['wall','concrete','wood','lift','jack'].includes(kind)){
   assert.equal(m.normalMap.name,surfaceFile(kind,'nor_gl'))
   assert.equal(m.roughnessMap.name,surfaceFile(kind,'rough'))
   if(['wood','lift','jack'].includes(kind)){
    assert.equal(m.metalnessMap,m.roughnessMap)
    assert.equal(m.map.colorSpace,T.SRGBColorSpace)
   }
  }else if(!kind.endsWith('label')){
   assert.equal(m.roughnessMap,m.map)
   if(kind!=='fibre')assert.equal(m.bumpMap,m.map)
  }
 }
 maps.dispose()
 assert.equal(released.size,paths.length)
}finally{load.mock.restore()}
console.log('PBR ·',surfaces,'meshes,',paths.length,'shared maps, walk shell and textured USDZ verified')

const read=(id,frame)=>panelData(id,frame,doc.pack)
for(const id of ['BLOW','RINSE','FILL','CAP','LABEL','QA','STRAP','PLC','CNC','CNC2'])assert.ok(panels.has(id),id)
for(const id of panels)for(const frame of [0,23,44,59.5,77,164,209,599,1020,1200]){
 const p=read(id,frame)
 assert.ok(p.phase&&p.unit&&p.value&&!p.value.includes('NaN'),id)
 assert.ok(p.cursor>=0&&p.cursor<1&&Number.isFinite(p.trend(p.cursor*p.span)))
 assert.equal(p.fields.length,3)
}
assert.equal(read('FILL',0).value,'0 ml')
assert.equal(read('FILL',23).value,Math.round(liters*500)+' ml')
assert.equal(read('FILL',44).value,Math.round(liters*1000)+' ml')
assert.equal(read('CNC',77).value,cncStatus(77).rpm+' rpm')
assert.equal(read('CNC2',77).value,'0 rpm')
assert.equal(read('STRAP',164).value,'0 %')
assert.equal(read('STRAP',198).value,'100 %')
assert.equal(read('PLC',1200).value,'48 PET')
assert.equal(read('BUFFER',1020).value,doc.pack.at(1020).stock+' / 6')
assert.equal(read('QA',41).fields[1][1],read('FILL',44).value)
console.log('HMI ·',panels.size,'instrument types, dose, spindle, sampling, strapping and production verified')

// Exercise the real MCP transport, command schema and renderer with an
// in-memory preview. Original light prims must remain unchanged.
const rpc=createMCP(async(name,p)=>{check(name,p);return p})
const run=async params=>(await rpc({id:1,jsonrpc:'2.0',method:'tools/call',params:{
 name:'axis_run',arguments:{command:'light.studio',params:JSON.stringify(params)}
}})).result
for(const bad of [{ceiling:-.01},{ceiling:3.01},{ceilingK:2699},{ceilingK:6501},{ceilingK:'3500'},{shadows:1}]){
 assert.equal((await run(bad)).isError,true,JSON.stringify(bad))
}
const mix=await run({preset:'plant',ceiling:2.5,ceilingK:2700,ev:-1,shadows:true})
assert.equal(mix.isError,false)
const keyLight=new T.DirectionalLight()
keyLight.position.set(1,-2,3)
const start=keyLight.position.clone(),radius=keyLight.shadow.radius,bias=keyLight.shadow.normalBias
const view={doc,root,scene:new T.Scene(),size:30,shade:'material',key:keyLight,fill:new T.DirectionalLight(),
 rim:new T.DirectionalLight(),renderer:{shadowMap:{}},invalidate(){}}
const lighting=new Lighting(view),windows=clerestory(view)
lighting.rebuild(doc)
const sync=()=>{lighting.sync();windows.update()}
sync()
const mask=view.scene.getObjectByName('Daylight apertures')
assert.ok(mask.isInstancedMesh&&mask.castShadow&&mask.visible&&!mask.material.colorWrite)
assert.ok(mask.count>0&&mask.count<=mask.instanceMatrix.count)
assert.ok(!root.getObjectByName(mask.name))
const lamps=[...lighting.units].filter(([o])=>o.userData.hallLamp)
assert.equal(lamps.length,4)
const base=lamps.map(([o,a])=>({w:o.userData.light.intensity,b:a.color.b}))
view.previewLighting={...doc.lighting,...JSON.parse(mix.content[0].text)}
sync()
assert.equal(view.renderer.toneMappingExposure,.52)
for(const [i,[o,a]] of lamps.entries()){
 assert.equal(a.intensity,base[i].w*2.5)
 assert.ok(a.color.b<base[i].b)
 assert.equal(o.userData.light.intensity,base[i].w)
}
Object.assign(view.previewLighting,{ceiling:0,ceilingK:6500,shadows:false})
sync()
assert.ok(!mask.visible&&!view.renderer.shadowMap.enabled)
for(const [i,[,a]] of lamps.entries()){
 assert.equal(a.intensity,0)
 assert.ok(a.color.b>base[i].b)
}
view.previewLighting=null
view.low=true;sync()
assert.ok(!mask.visible&&!view.renderer.shadowMap.enabled)
view.low=false;view.shade='wire';sync()
assert.ok(!mask.visible)
view.shade='material';sync()
assert.ok(mask.visible&&!keyLight.position.equals(start))
view.previewLighting=studio('warm');sync()
assert.ok(!mask.visible&&keyLight.position.equals(start))
view.previewLighting=null;sync();windows.dispose()
assert.ok(!mask.parent&&keyLight.position.equals(start))
assert.equal(keyLight.shadow.radius,radius)
assert.equal(keyLight.shadow.normalBias,bias)
assert.deepEqual(doc.lighting,original)
console.log('Lighting · saved settings, MCP, four dimmable fixtures, color temperature and daylight mask verified')
