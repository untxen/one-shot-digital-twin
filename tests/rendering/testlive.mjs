import assert from 'node:assert/strict'
import * as T from 'three'
import {FrameMeter,rayBudget,LiveRays} from '../../src/rendering/live-rays.js'
import {Viewer} from '../../src/rendering/view.js'

// Resolution caps also apply at 4K, rotated displays and collapsed panes.
for(const [w,h] of [[3840,2160],[1200,2400],[1,1],[0,0],[9000,1800]]){
 let prev=0
 for(let i=0;i<5;i++){
  const {scene:[x,y],rays:[u,v],steps,contact}=rayBudget(w,h,i)
  assert.ok(x>=u&&y>=v&&u>=1&&v>=1&&x*y<=2100000&&u*v<=660000)
  assert.ok(u*v>=prev&&steps<=24&&contact<=8)
  prev=u*v
 }
}
const meter=new FrameMeter()
for(let i=0;i<=30;i++)meter.sample(i*50)
assert.equal(meter.level,0)
assert.equal(meter.sample(5000),undefined)
for(let i=1;i<=180;i++)meter.sample(5000+i*16)
assert.equal(meter.level,1)

// Use the same projection convention as the shader. The march test
// compares positive linear depth even for an orthographic viewport.
for(const c of [new T.PerspectiveCamera(51,1.3,.04,350),new T.OrthographicCamera(-1,1,1,-1,.01,10000)]){
 const m=c.projectionMatrix.elements
 for(const d of [.14,1,45,210]){
  const z=new T.Vector3(0,0,-d).applyMatrix4(c.projectionMatrix).z
  assert.ok(Math.abs(d-(m[14]-z*m[15])/(m[10]-z*m[11]))<1e-8)
 }
}
const cpu={software:true,liveRays:false}
assert.equal(Viewer.prototype.setLiveRays.call(cpu,true),false)
for(const hdr of [true,false]){
 const calls=[],back={name:'previous'}
 let dst=back
 const renderer={
  debug:{onShaderError:null},extensions:{has:()=>hdr},setRenderTarget:t=>{dst=t},getRenderTarget:()=>dst,
  getDrawingBufferSize:s=>s.set(1920,1080),
  render:(s,c)=>{c.updateMatrixWorld();calls.push(dst)}
 }
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1.3,.04,350)
 const standard=new T.MeshStandardMaterial(),glass=new T.MeshStandardMaterial({transparent:true,opacity:.5})
 const original=standard.onBeforeCompile
 const mesh=new T.Mesh(new T.BoxGeometry(),[standard,glass])
 scene.add(mesh)
 const view={renderer,scene,camera,doc:{lighting:{shadows:true}},size:12,key:new T.DirectionalLight(),invalidate(){}}
 const pass=new LiveRays(renderer)
 pass.draw(view)
 assert.deepEqual(calls,[pass.base,pass.effects,back])
 assert.equal(dst,back)
 assert.equal(pass.uniforms.orthographic.value,false)
 assert.equal(pass.base.depthTexture.isDepthTexture,true)
 assert.equal(glass.onBeforeCompile,original)
 const shader={fragmentShader:T.ShaderLib.standard.fragmentShader}
 standard.onBeforeCompile(shader)
 assert.equal(shader.fragmentShader.includes('roughnessFactor));'),hdr)
 const old=pass.effects.width
 view.low=true;view.doc.lighting.shadows=false
 pass.draw(view)
 assert.ok(pass.effects.width<old)
 assert.equal(pass.uniforms.contactPower.value,0)
 renderer.render=()=>renderer.debug.onShaderError()
 assert.throws(()=>pass.draw(view),/WebGL/)
 assert.equal(renderer.debug.onShaderError,null)
 renderer.render=()=>{throw Error('interrupted')}
 assert.throws(()=>pass.draw(view),/interrupted/)
 assert.equal(dst,back)
 pass.dispose()
 assert.equal(standard.onBeforeCompile,original)
}
console.log('Live rays · projection, adaptive resolution, compositing order, HDR material masks, CPU fallback and cleanup OK')
