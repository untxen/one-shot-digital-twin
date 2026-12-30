import test from 'node:test'
import assert from 'node:assert/strict'
import {collectGPU,gpuPlan} from '../../src/rendering/trace.js'
import {cpuOcclusion} from '../../src/rendering/cpu-ao.js'
import * as T from 'three'
import {collect} from '../../src/rendering/cpu.js'
import {cpuRender} from '../../src/rendering/cpu-worker.js'
const width=128
function setup(unit=.01){
 const scale=1/unit
 const camera=new T.OrthographicCamera(-.8*scale,.8*scale,.4*scale,-.4*scale,.01*scale,4*scale)
 camera.up.set(0,0,-1);camera.position.y=2*scale;camera.lookAt(0,0,0)
 const root=new T.Group(),light=new T.DirectionalLight('white',0)
 const tile=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshStandardMaterial({color:'#bbbbbb'}))
 tile.rotation.x=-Math.PI/2
 const wall=new T.Mesh(new T.BoxGeometry(.4,.36,1.5),new T.MeshStandardMaterial({color:'#888888'}))
 wall.position.y=.18
 root.scale.setScalar(scale)
 root.add(tile,wall)
 return {camera,root,tile,wall,draw(){},host:{clientWidth:width,clientHeight:width/2},
 doc:{unit,axis:'Y',lighting:{shadows:true,background:'#000000'}},key:light,rim:light,fill:light,
 lighting:{env:null,units:new Map()},lights:new T.Group(),scene:new T.Scene(),renderer:{toneMappingExposure:1},size:2*scale}
}
function run(view,settings,quality='normal',w=width){
 view.ambientOcclusion=settings
 const data=collect(view,w,quality)
 const pixels=new Uint8ClampedArray(data.width*data.height*4)
 cpuRender(data,r=>pixels.set(r.pixels,4*r.y*r.width))
 return pixels
}
function stripe(pixels,x,y=0,h=64){
 let sum=0
 for(let j=y;j<y+h;j++)sum+=pixels[4*(j*width+x)]
 return sum/h
}
const off={enabled:false,strength:1,radius:.35},on={...off,enabled:true}

test('AO radius is metric in a Y-up document. Controls darken contacts, never the open floor',()=>{
 const cm=setup(.01),metres=setup(1)
 for(const quality of ['draft','normal','fine']){
  const clear=run(cm,off,quality),contact=run(cm,on,quality)
  const near=run(cm,{...on,radius:.1},quality),strong=run(cm,{...on,strength:2},quality)
  assert.deepEqual(run(cm,{...on,strength:0},quality),clear)
  assert.deepEqual(run(metres,on,quality),contact)
  assert.ok(stripe(contact,82)<stripe(clear,82)-20)
  assert.ok(stripe(strong,82)<stripe(contact,82)-20)
  assert.ok(stripe(near,86)>stripe(contact,86)+5)
  assert.equal(stripe(contact,115),stripe(clear,115))
  // Check rows on both sides of each progress report boundary.
  for(let y=0;y<64;y+=8)assert.ok(stripe(contact,82,y,8)<stripe(clear,82,y,8)-15)
 }
})

test('Only indirect illumination is attenuated. Glass and water do not cast opaque ambient shadows',()=>{
 const view=setup()
 view.scene.environmentIntensity=0
 view.tile.material.emissive.set(0x660000)
 view.key=new T.DirectionalLight(0x00ff00,.6)
 view.fill=new T.AmbientLight(0x0000ff,.8)
 const clear=run(view,off),ao=run(view,on)
 let blue=0
 for(let k=0;k<ao.length;k+=4){
  assert.equal(clear[k],ao[k])
  assert.equal(clear[k+1],ao[k+1])
  if(clear[k+2]>ao[k+2])blue++
 }
 assert.ok(blue>100)
 for(const optical of [{waterIOR:1.333},{bottleOptics:'pet'}]){
  view.wall.material.userData=optical
  const clear=run(view,off),ao=run(view,on)
  assert.equal(stripeChannel(ao),stripeChannel(clear))
 }
 function stripeChannel(pixels){
  let sum=0
  for(let row=0;row<64;row++)sum+=pixels[(row*width+82)*4+2]
  return sum
 }
})

test('Bounded deterministic probes, including transparent stacks',()=>{
 const p=new T.Vector3(),n=new T.Vector3(0,1,0),light=new T.Color(1,1,1)
 for(const [samples,reflections,budget] of [[1,false,2],[1,true,3],[4,true,8]]){
  let rays=0
  const bvh={raycastFirst(ray,side,near,far){
   rays++
   assert.ok(near>0&&far===.35&&ray.direction.dot(n)>0)
   assert.ok(Math.abs(1-ray.direction.length())<1e-6)
   return {distance:near+.01,faceIndex:0}
  }}
  const ao=cpuOcclusion({width:1,height:1,size:2,samples,reflections,ambientOcclusion:on,materials:[{optics:{}}],ids:[0]},bvh)
  ao.begin(0,0)
  for(let k=0;k<samples;k++)ao.sample(p,n,light)
  ao.finish(light)
  const result=new T.Color()
  ao.resolve(0,0,result)
  assert.ok(result.equals(light))
  assert.equal(rays,3*budget)
 }
})

test('GPU physical path tracing keeps its own visibility, without CPU AO',async()=>{
 const view=setup(1)
 const plan=gpuPlan(128,64,{quality:'normal'})
 assert.ok(plan.bounces>1)
 view.ambientOcclusion=on
 const a=await collectGPU(view,plan)
 view.ambientOcclusion=off
 const b=await collectGPU(view,plan)
 assert.deepEqual(a.data,b.data)
})
