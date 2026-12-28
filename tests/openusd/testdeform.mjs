import './node-usd.mjs'
import assert from 'node:assert/strict'
import {packageUSD} from '../../src/openusd/write.js'
const {processUSD}=await import('../../src/openusd/usd-worker.js')
const {nativeScene}=await import('../../src/openusd/io.js')

// Two faces share a moving point. The Three loader expands those corners,
// while the authored samples only refer to the four original points.
const mesh=`def Mesh "Agua"
{
 custom bool easyTwin:liquid = true
 point3f[] points = [(1,0,0),(0,1,0),(0,0,0),(1,1,0)]
 point3f[] points.timeSamples = {
   0: [(1,0,0),(0,1,0),(0,0,0),(1,1,0)],
   2: [(1,0,0),(0,1,0),(0,0,0.3),(1,1,0)],
   8: [(1,0,0),(0,1,0),(0,0,0),(1,1,0)],
 }
 int[] faceVertexCounts = [3,3]
 int[] faceVertexIndices = [2,0,1,1,0,3]
 uniform token subdivisionScheme = "none"
 texCoord2f[] primvars:st = [(1,0),(0,1),(0,0),(1,1)] (
  interpolation = "vertex"
 )
}`
const text=`#usda 1.0
(
 upAxis = "Z"
 startTimeCode = 0
 endTimeCode = 8
)
def Xform "World"
{
 ${mesh}
 ${mesh.replace('"Agua"','"Gotas"').replace('0.3','0.4')}
 ${mesh.replace('"Agua"','"Otros"').replace('liquid = true','liquid = false')}
 ${mesh.replace('"Agua"','"Variable"').replace('0.3),(1,1,0)','0.3)')}
}`
const usda={path:'tank.usda',files:{'tank.usda':new TextEncoder().encode(text)}}
const binary=await processUSD({...usda,op:'binary'})
const path='tank.usdz',src={path,files:{[path]:packageUSD('tank.usdc',binary,{})}}
const data=await processUSD(src)
assert.equal(data.liquidTracks.length,2)
assert.equal(data.liquidTracks[0].samples.length,4*3*3)
assert.equal(data.liquidWarnings.length,1)
assert.match(data.liquidWarnings[0],/Variable/)
const doc=nativeScene(structuredClone(data),src)
assert.equal(doc.liquid.meshes.length,2)
assert.equal(doc.root.getObjectByName('Otros').userData.liquid,undefined)
const g=doc.root.getObjectByName('Agua').geometry
assert.equal(g.attributes.position.count,4)
assert.equal(g.attributes.uv.count,4)
assert.deepEqual(Array.from(g.index.array),[2,0,1,1,0,3])
for(const [f,h] of [[1,.15],[2,.30],[5,.15],[8,0],[12,0],[.5,.075],[-1,0]]){
 doc.liquid.setFrame(f)
 assert.ok(Math.abs(g.attributes.position.getZ(2)-h)<1e-6)
 assert.ok(Math.abs(g.boundingBox.max.z-h)<1e-6)
 assert.ok(g.attributes.normal.array.every(Number.isFinite))
 const drops=doc.root.getObjectByName('Gotas').geometry
 assert.ok(Math.abs(drops.attributes.position.getZ(2)-h*4/3)<1e-6)
}
console.log('OpenUSD WASM · USDC within USDZ, indexed liquid samples, interpolation, seeking and topology validation OK')
process.exit(0)
