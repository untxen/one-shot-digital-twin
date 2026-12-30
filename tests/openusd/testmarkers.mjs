import './node-usd.mjs'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {strToU8,unzipSync} from 'fflate'
import {configuration} from '../../src/physics/soft/config.js'
const {processUSD}=await import('../../src/openusd/usd-worker.js')
const {readStage,writeStage,nativeScene}=await import('../../src/openusd/io.js')

const source=(path,content,base={})=>({path,files:{...base,[path]:typeof content==='string'?strToU8(content):content}})
const native=async input=>({...nativeScene(await processUSD(input),input),source:input})
const get=(doc,name)=>doc.root.getObjectByName(name)
function add(parent,name,userData){
 const o=new Group()
 o.name=name;o.userData=structuredClone(userData)
 o.position.set(45,-25,0)
 o.rotation.x=-Math.PI/2
 o.scale.setScalar(100)
 parent.add(o)
 return o
}
const scene={root:new Group(),axis:'Y',unit:.01,start:0,end:90,fps:30,dp:'World'}
const world=add(scene.root,'World',{})
world.position.set(0,0,0);world.rotation.set(0,0,0);world.scale.setScalar(1)
const markers={
 Ball:{softBody:configuration({mode:'ball',mass:.71,height:.42,bench:false})},
 Bumper:{softBody:configuration({mode:'bumper',stiffness:.62})},
 Stack:{softBody:configuration({mode:'stack',mass:14,count:5})},
 Motor:{softBody:configuration({mode:'isolation',stiffness:44,rpm:1050})},
 FANUC_R03:{aiStation:{version:1},endTool:'pad6'},
 Panda:{pandaCell:{mode:'mezcla'},endTool:'flex'},
 Remote:{pandaCell:{mode:'formas'},endTool:'simready:+Z:90:onrobot/simready-grippers/4f6b0c091d6e1e28296527c8bc1884c8c1ad875a/onrobot_rg2/simready_usd/onrobot_rg2.usda'}
}
for(const [name,marker] of Object.entries(markers))add(world,name,marker)
function check(doc,expected,offset=45){
 assert.equal(doc.axis,'Y')
 assert.equal(doc.unit,.01)
 for(const [name,marker] of Object.entries(expected)){
  const o=get(doc,name)
  assert.ok(o,name+' missing from '+doc.engine)
  assert.equal(o.userData.kind,'Xform')
  assert.equal(o.position.x,name==='FANUC_R03'?offset:45)
  assert.ok(Math.abs(o.rotation.x+Math.PI/2)<1e-6)
  assert.ok(Math.abs(o.scale.x-100)<1e-6)
  for(const key of ['softBody','aiStation','pandaCell','endTool'])assert.deepEqual(o.userData[key],marker[key],name+' · '+key)
 }
}
async function both(input,expected,offset){
 const docs=[await readStage(input),await native(input)]
 assert.deepEqual(docs.map(d=>d.engine),['USD · Compatible','OpenUSD · WASM'])
 for(const doc of docs)check(doc,expected,offset)
 return docs
}

const text=await writeStage(scene,'usda')
const base=source('World.usda',text)
assert.match(text,/custom string easyTwin:softBody/)
assert.match(text,/custom int easyTwin:fanucStation = 1/)
assert.match(text,/custom string easyTwin:pandaCell = "mezcla"/)
const [compatible]=await both(base,markers)
const binary=source('World.usdc',await processUSD({...base,op:'binary'}))
const [,wasm]=await both(binary,markers)

// Edit each kind of marker after reload, without copying unrelated fields
// into the override. Compose against ASCII and binary source layers.
const edited=structuredClone(markers)
edited.Ball.softBody.mass=2.1
edited.Panda.pandaCell.mode='formas'
edited.Panda.endTool='hand-e'
delete edited.FANUC_R03.endTool
edited.Added={pandaCell:{mode:'color'}}
for(const doc of [compatible,wasm]){
 const unchanged=await writeStage(doc,'layer')
 assert.doesNotMatch(unchanged,/easyTwin:(softBody|fanucStation|pandaCell)/)
 get(doc,'Ball').userData.softBody.mass=2.1
 get(doc,'Panda').userData.pandaCell.mode='formas'
 get(doc,'Panda').userData.endTool='hand-e'
 const station=get(doc,'FANUC_R03')
 delete station.userData.endTool
 station.position.x=80
 station.userData.transformed=true
 add(get(doc,'World'),'Added',edited.Added)
 const layer=await writeStage(doc,'layer')
 assert.match(layer,/over "Ball"/)
 assert.doesNotMatch(layer,/over "Bumper"/)
 const overlay=source('Override.usda',layer,doc.source.files)
 const [reload]=await both(overlay,edited,80)
 const standalone=await writeStage(reload,'usda')
 assert.doesNotMatch(standalone,/subLayers/)
 check(await readStage(source('Standalone.usda',standalone)),edited,80)
 const flattened=await processUSD({...overlay,op:'flat'})
 await both(source('Flattened.usda',flattened),edited,80)
 const packed=await writeStage(doc,'usdz')
 check(await readStage(source('Project.usdz',packed)),edited,80)
 const files=unzipSync(packed)
 check(await native({path:Object.keys(files)[0],files}),edited,80)
}

// Removing a component authors a block. Deleting its prim deactivates it.
delete get(compatible,'Ball').userData.softBody
delete get(compatible,'FANUC_R03').userData.aiStation
delete get(compatible,'Panda').userData.pandaCell
delete get(compatible,'Panda').userData.endTool
get(compatible,'Bumper').removeFromParent()
compatible.removed=['/World/Bumper']
const removed=source('Removed.usda',await writeStage(compatible,'layer'),base.files)
for(const doc of await both(removed,{Ball:{},FANUC_R03:{},Panda:{}},80))assert.equal(get(doc,'Bumper'),undefined)

// Unknown modes and station versions cannot instantiate a scene component.
const invalid=text.replace('= "mezcla"','= "invalid"').replace('fanucStation = 1','fanucStation = 2').replace('ball','other').replaceAll(/endTool = "(?:flex|pad6)"/g,'endTool = "unknown"')
await both(source('Invalid.usda',invalid),{...markers,Ball:{},FANUC_R03:{},Panda:{}})
console.log('OpenUSD · editable soft bodies, FANUC R03 and Panda markers passed in WASM and compatible mode')
process.exit(0)
