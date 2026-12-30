import assert from 'node:assert/strict'
import * as T from 'three'
import {AmbientPass,defaults,settings,ambientBudget} from '../../src/rendering/ambient.js'

assert.deepEqual(settings(null),defaults)
assert.deepEqual(settings({enabled:'false',radius:NaN,strength:null}),defaults)
assert.deepEqual(settings({enabled:true,radius:-1,strength:4},'?ao=0'),{enabled:false,radius:.02,strength:2})
assert.deepEqual(settings({enabled:false,radius:5,strength:-1},'?demo=factory&ao=1'),{enabled:true,radius:2,strength:0})
assert.equal(settings({enabled:false},'?ao=x').enabled,false)
assert.deepEqual(ambientBudget(0,0),{depth:[1,1],ao:[1,1]})
assert.deepEqual(ambientBudget(500,400),{depth:[500,400],ao:[500,400]})
for(const low of [false,true]){
 const {depth,ao}=ambientBudget(3840,2160,low)
 for(const [w,h] of [depth,ao])assert.ok(Math.abs(w/h-16/9)<.005)
 assert.ok(depth[0]*depth[1]<=(low?621000:1802000))
 assert.ok(ao[0]*ao[1]<=(low?231000:771000))
}

const pass=new AmbientPass()
const scene=new T.Scene(),camera=new T.PerspectiveCamera(),helper=new T.Group()
const bg=scene.background=new T.Color(),material=scene.overrideMaterial=new T.MeshBasicMaterial()
const opaque=new T.Mesh(),glass=new T.Mesh(),light=new T.DirectionalLight(),line=new T.Line()
glass.material.transparent=true
glass.layers.enable(2)
glass.add(opaque)
scene.add(glass,helper,light,line)
const target={}
let active=target
const debug=()=>{}
const renderer={
 getDrawingBufferSize:s=>s.set(640,480),getRenderTarget:()=>active,setRenderTarget:t=>active=t,
 shadowMap:{enabled:true},autoClear:false,debug:{onShaderError:debug},
 render(s,c){
  assert.equal(s,scene)
  assert.equal(c,camera)
  assert.equal(active,pass.depth)
  assert.equal(this.shadowMap.enabled,false)
  assert.equal(scene.background,null)
  assert.equal(scene.overrideMaterial,pass.override)
  assert.equal(helper.visible,false)
  assert.deepEqual([opaque,glass,light,line].map(o=>o.layers.mask),[1,0,0,0])
  throw Error('depth pass failed')
 }
}
const view={scene,camera,renderer,tr:{getHelper:()=>helper},ambientOcclusion:defaults,doc:{unit:.01}}
assert.throws(()=>pass.draw(view),/depth pass failed/)
assert.equal(active,target)
assert.equal(renderer.autoClear,false)
assert.equal(renderer.debug.onShaderError,debug)
assert.ok(renderer.shadowMap.enabled&&helper.visible)
assert.equal(scene.background,bg)
assert.equal(scene.overrideMaterial,material)
assert.deepEqual([opaque,glass,light,line].map(o=>o.layers.mask),[1,5,1,1])
// Live reflections already provide depth. Reuse it even on a scaled canvas.
view.liveRays=true
view.livePass={base:{depthTexture:new T.DepthTexture(320,240),width:320,height:240}}
const targets=[]
renderer.render=s=>{assert.equal(s,pass.screen);targets.push(active)}
pass.draw(view)
assert.deepEqual(targets,[pass.factor,target])
assert.equal(pass.uniforms.depths.value,view.livePass.base.depthTexture)
assert.equal(pass.uniforms.radius.value,35)
assert.equal(pass.uniforms.texel.value.x,1/320)
pass.dispose()
console.log('Ambient occlusion · settings, pixel budgets, depth pass recovery and live depth OK')
