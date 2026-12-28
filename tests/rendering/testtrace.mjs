import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {MeshBVH,CENTER} from 'three-mesh-bvh'
import {PathTracingSceneGenerator} from 'three-gpu-pathtracer/src/index.js'
import {collectGPU,gpuPlan} from '../../src/rendering/trace.js'
import {unpack,waitForGPU,denoise} from '../../src/rendering/bvh-worker.js'
import {buildPlant} from '../../src/factory/factory.js'

for(const quality of ['draft','normal','fine']){
 for(const [w,h] of [[1600,900],[390,890],[700,780]]){
  const plan=gpuPlan(w,h,{width:1920,quality})
  assert.ok(plan.width*plan.height<=plan.maxPixels)
  assert.ok(plan.width<=1280&&plan.height<=1800)
  assert.ok(Math.abs(plan.height-plan.width*h/w)<1.001)
 }
}
const plan=gpuPlan(1200,930)
assert.equal(plan.width,400)
assert.equal(plan.samples,4)
function example(doc){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1.3,.01,100)
 const lights=new T.Group();lights.add(new T.DirectionalLight(),new T.PointLight(),new T.RectAreaLight())
 camera.position.set(6,1,1);camera.lookAt(0,0,0)
 const view={scene,camera,doc,root:doc.root,lights,renderer:{toneMappingExposure:.7},lighting:{env:null,units:new Map()}}
 return view
}
const view=example(buildPlant(readFileSync('assets/plant/plant.bin')))
const {data,buffers}=await collectGPU(view,plan)
const n=data.meshes.length
assert.ok(data.materials.some(m=>m.ior===1.333&&m.transmission>.9))
assert.ok(data.materials.some(m=>m.ior===1.54&&m.transmission>.9))
assert.ok(n>200)
const copy=structuredClone(data,{transfer:buffers})
for(const b of buffers)assert.equal(b.byteLength,0)
let count=0
view.root.traverseVisible(o=>{if(o.isMesh){count++;assert.ok(o.geometry.attributes.position.array.byteLength)}})
assert.equal(count,n)
const {scene,camera}=unpack(copy)
assert.equal(scene.children.filter(o=>o.isMesh||o.isLight).length,n+3)
assert.ok(camera.projectionMatrix.equals(view.camera.projectionMatrix))
assert.ok(camera.matrixWorld.equals(view.camera.matrixWorld))
const generator=new PathTracingSceneGenerator(scene)
generator.setBVHWorker({async generate(g){return new MeshBVH(g,{strategy:CENTER,maxLeafSize:5,indirect:true})}})
const {bvh,geometry}=await generator.generateAsync()
assert.ok(bvh.indirect)
assert.ok(geometry.index.count>100000)
assert.ok(geometry.attributes.materialIndex)
assert.ok(geometry.attributes.position.count===geometry.attributes.normal.count)
const geo=new T.BoxGeometry()
const texture=new T.DataTexture(new Uint8Array(4*4*4).fill(200),4,4,T.RGBAFormat)
texture.needsUpdate=true
const cube=new T.Mesh(geo,new T.MeshStandardMaterial({map:texture}))
const v=example({root:cube,lighting:{}})
const test=await collectGPU(v,plan)
const unpacked=unpack(test.data)
assert.equal(unpacked.scene.children[0].material.map.image.data[0],200)

let ticks=0,deleted=0
const gl={
 SYNC_GPU_COMMANDS_COMPLETE:1,ALREADY_SIGNALED:2,CONDITION_SATISFIED:3,WAIT_FAILED:4,
 fenceSync(){return {}},flush(){},deleteSync(){deleted++},isContextLost(){return false},
 clientWaitSync(sync,flags,ns){assert.equal(ns,0);return ticks===4?3:0}
}
await waitForGPU(gl,async()=>{ticks++})
assert.equal(ticks,4);assert.equal(deleted,1)
gl.clientWaitSync=()=>4
await assert.rejects(waitForGPU(gl,async()=>{}),/GPU/)
assert.equal(deleted,2)
const w=320,h=370,guide=new Uint8ClampedArray(w*h*4)
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=4*(x+y*w)
 guide.set(x<w/2?[230,55,50,255]:[25,80,210,255],i)
}
const noisy=guide.slice()
for(let i=8;i<guide.length;i+=4*13)noisy.set([0,0,0,255],i)
const start=performance.now(),smooth=denoise(noisy,guide,w,h,4)
const elapsed=performance.now()-start
const error=a=>a.reduce((n,x,i)=>n+(x-guide[i])**2,0)
assert.ok(error(smooth)<.2*error(noisy))
assert.ok(smooth[4*(w/2-1)]>200&&smooth[4*(w/2)]<35)
console.log('Guided filter ms',Math.round(elapsed),'synthetic MSE ratio',error(smooth)/error(noisy))
console.log('GPU budgets, scene transfer, textures, acceleration and nonblocking fences OK',n,'meshes,',geometry.index.count/3,'triangles')
