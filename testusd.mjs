import './node-usd.mjs'
import {AnimationMixer,LoopOnce} from 'three'
import {unzipSync} from 'fflate'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {processUSD}=await import('./src/usd-worker.js')
const {nativeScene}=await import('./src/io.js')
const {makeRobot}=await import('./src/kinematics.js')
const files=unzipSync(readFileSync('examples/Nova_Cola_07.usdz'))
const path=Object.keys(files)[0],src={path,files}
const input=await processUSD(src),doc=nativeScene(input,src)
const map=new Map()
doc.root.traverse(o=>map.set(o.uuid,o))
const rig=makeRobot(doc,map)
const meshes=[...map.values()].filter(o=>o.isMesh)
console.log('Reopened factory with OpenUSD WASM',meshes.length,'meshes',rig?.axes.length,'axes',rig?.ends.length,'robots')
assert.ok(meshes.length>440)
assert.equal(rig.axes.length,30)
assert.equal(rig.ends.length,5)
assert.equal(doc.cables?.meshes.length,10)
assert.equal(doc.curtain?.meshes.length,9)
assert.ok(doc.liquid?.meshes.length===21)
const surface=doc.liquid.meshes.find(m=>m.name.includes('Superficie_libre'))
const initialWave=surface.geometry.attributes.position.array.slice()
assert.ok(doc.root.getObjectByName('Flejadora_doble'))
assert.ok(doc.root.getObjectByName('Caja_en_proceso_1'))
assert.equal(doc.curtain.read().material,'pvc')
assert.ok(doc.root.animations?.length>0,'Missing USD animation')
console.log('Dynamic hoses, tracks',doc.cables.meshes.length,doc.root.animations.reduce((n,a)=>n+a.tracks.length,0))
const mixer=new AnimationMixer(doc.root)
for(const clip of doc.root.animations)mixer.clipAction(clip).setLoop(LoopOnce,1).play()
const mir=doc.root.getObjectByName('MiR_100_01'),tanker=doc.root.getObjectByName('MiR_100_02')
const start=tanker.position.clone()
const sleeve=doc.cables.meshes[0].geometry.attributes.position
const old=sleeve.array.slice()
for(let f=0;f<=90;f++){
 mixer.setTime(f/24)
 doc.liquid.setFrame(f)
 doc.cables.step(1/24)
 doc.curtain.step(1/24)
}
assert.ok(Math.abs(mir.position.x+8.75)<.05)
assert.ok(tanker.position.distanceTo(start)>1)
assert.ok(doc.curtain.read().contacts>0)
assert.ok(old.some((v,i)=>Math.abs(v-sleeve.array[i])>.1))
assert.ok(initialWave.some((x,i)=>Math.abs(x-surface.geometry.attributes.position.array[i])>.015))
console.log('Replayed USDZ · hoses, MiR motion, curtain and',doc.liquid.meshes.length,'liquid meshes')
process.exit(0)
