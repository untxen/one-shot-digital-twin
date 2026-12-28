import * as T from 'three'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {disposeWaterBuffer,captureBackground} from '../../../src/physics/fluids/water-optics.js'
import {buildPlant} from '../../../src/factory/factory.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
const [surface,wall]=doc.tank.meshes
const camera=new T.PerspectiveCamera(42,1.3,.01,100)
camera.position.set(-5.41,-6.8,1.20)
camera.up.set(0,0,1);camera.lookAt(-5.41,-5.83,.73);camera.updateMatrixWorld()
doc.root.updateMatrixWorld()
const copied=[]
let width=800,height=600,target
const r={
 isWebGLRenderer:true,info:{render:{frame:1}},getRenderTarget:()=>target,
 getDrawingBufferSize:s=>s.set(width,height),copyFramebufferToTexture:t=>copied.push(t)
}
const frames=()=>[wall,surface].forEach(o=>o.onBeforeRender(r,null,camera,o.geometry,o.material))
const check=o=>{
 assert.equal(o.onBeforeRender,captureBackground)
 const shader={...T.ShaderLib.physical,uniforms:{}}
 o.material.onBeforeCompile(shader,r)
 assert.ok(shader.fragmentShader.includes('refract(rayIn,rearN,nWater)'))
 assert.ok(shader.fragmentShader.includes('twinBend(displacement)'))
 assert.ok(shader.vertexShader.includes('waterToEye='))
 assert.equal(o.material.userData.waterIOR,1.333)
 return shader.uniforms
}
const a=check(wall),b=check(surface)
assert.equal(a.twinScene,b.twinScene)
assert.equal(a.waterRings,b.waterRings)
frames();frames()
assert.equal(copied.length,1)
assert.ok(copied[0].isFramebufferTexture)
assert.equal(b.twinReady.value,1)
assert.equal(copied[0].image.width,800)
r.info.render.frame++;frames()
assert.equal(copied[0],copied[1])
r.info.render.frame++;r.twinRefraction=false;frames()
assert.equal(a.twinReady.value,0)
assert.equal(copied.length,2)
r.info.render.frame++;r.twinRefraction=true
let disposed=0
copied[0].addEventListener('dispose',()=>disposed++)
target=new T.WebGLRenderTarget(410,320,{type:T.HalfFloatType})
frames()
assert.equal(copied.length,3)
assert.equal(copied.at(-1).type,T.HalfFloatType)
assert.equal(copied.at(-1).image.width,410)
assert.equal(disposed,1)
r.info.render.frame++;target=null
camera.position.set(0,-90,15);camera.updateMatrixWorld()
frames();assert.equal(a.twinReady.value,0)
assert.equal(copied.length,3)
doc.liquid.setFrame(97)
assert.equal(a.tankTime.value,97/24)
assert.ok(a.tankActivity.value>0)
disposeWaterBuffer(r)
assert.equal(a.twinScene.value,null)
console.log('Optics · IOR 1.333, one shared frame copy, toggle, distance culling, HDR resize and cleanup OK')
