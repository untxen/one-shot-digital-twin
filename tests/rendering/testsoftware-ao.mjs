import assert from 'node:assert/strict'
import * as T from 'three'
import {SoftwareViewer} from '../../src/rendering/software.js'

// Use the real triangle rasterizer and replace only the 2D pixel transport.
let pixels
const context={
 clearRect(){},
 getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
 putImageData:image=>{pixels=image.data}
}
globalThis.document={createElement:()=>({getContext:()=>context})}
const scene=new T.Scene()
const ao={enabled:true,strength:1,radius:.35}
const view={
 root:scene,doc:{unit:1},grid:{visible:false},lighting:{units:new Map()},
 key:new T.DirectionalLight(),fill:new T.DirectionalLight(),rim:new T.DirectionalLight(),
 ambientOcclusion:ao
}
const viewer=view.renderer=new SoftwareViewer(view)
viewer.toneMappingExposure=.5
viewer.setSize(520,360)
const material=new T.MeshBasicMaterial({color:0xffffff})
const cube=new T.Mesh(new T.BoxGeometry(1,1,1),material)
const ball=new T.Mesh(new T.SphereGeometry(.5,32,16),material)
cube.position.y=ball.position.y=.5
const plane=new T.Mesh(new T.PlaneGeometry(4,4,8,8),material)
plane.rotation.x=-Math.PI*.5
const perspective=new T.PerspectiveCamera(42,520/360,.03,1000)
const ortho=new T.OrthographicCamera(-2.2,2.2,1.52,-1.52,.05,30)
function image(camera,enabled,renderer=viewer){
 ao.enabled=enabled
 renderer.render(scene,camera)
 return pixels
}
function difference(a,b){
 let amount=0
 for(let i=0;i<a.length;i+=4){
  if(a[i+3]!==b[i+3]||b[i]>a[i]||b[i+1]>a[i+1]||b[i+2]>a[i+2])assert.fail('AO brightened a pixel or changed its coverage.')
  amount+=a[i]-b[i]
 }
 return amount
}
for(const camera of [perspective,ortho]){
 camera.position.set(1.7,2.2,2.8)
 camera.lookAt(0,.35,0)
 for(const mesh of [plane,ball,cube]){
  scene.clear();scene.add(mesh)
  assert.deepEqual(image(camera,false),image(camera,true))
 }
 for(const mesh of [ball,cube]){
  scene.clear();scene.add(plane,mesh)
  const plain=image(camera,false)
  const amount=difference(plain,image(camera,true))
  assert.ok(amount>1000,'A contacting object must occlude the receiving surface.')
  ao.strength=2
  assert.ok(difference(plain,image(camera,true))>amount)
  ao.strength=0
  assert.deepEqual(plain,image(camera,true))
  ao.strength=1
  mesh.position.y=1
  assert.deepEqual(image(camera,false),image(camera,true))
  mesh.position.y=.5
 }
}
const plain=image(perspective,false)
const reference=difference(plain,image(perspective,true))
const normals=viewer.normals
ao.radius=.1
assert.ok(difference(plain,image(perspective,true))<reference)
ao.radius=.35
assert.equal(viewer.normals,normals)
// Express the same physical scene in centimetres.
scene.scale.setScalar(100)
perspective.position.multiplyScalar(100);perspective.near*=100;perspective.far*=100
perspective.updateProjectionMatrix();view.doc.unit=.01
const scaled=difference(image(perspective,false),image(perspective,true))
assert.ok(Math.abs(scaled-reference)/reference<.001)
// A secondary camera inherits the main view's options but not its post pass.
const sensor=new SoftwareViewer(Object.create(view))
sensor.setSize(520,360);sensor.toneMappingExposure=.5
assert.deepEqual(image(perspective,false,sensor),image(perspective,true,sensor))
assert.equal(sensor.normals,undefined)
view.shade='wire'
assert.deepEqual(image(perspective,false),image(perspective,true))
view.shade='material'
view.selection={visible:true,labels:new Map([[cube,1]])}
const off=image(perspective,false),on=image(perspective,true)
let outline=0
for(let i=0;i<off.length;i+=4){
 if(off[i]<240||off[i+1]>=160||off[i+2]>=60)continue
 outline++
 assert.deepEqual(off.subarray(i,i+4),on.subarray(i,i+4))
}
assert.ok(outline>100)
console.log('Software AO · contact, convex objects, projection, scene units, strength, radius, overlay and sensor isolation OK')
