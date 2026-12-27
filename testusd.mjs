import './node-usd.mjs'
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
assert.equal(rig.axes.length,24)
assert.equal(rig.ends.length,4)
process.exit(0)
