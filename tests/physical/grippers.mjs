import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {createGripper} from '../../src/physical/grippers.js'
import {makeArm} from '../../src/physical/arm.js'
import {makeMix} from '../../src/physical/mix-bin.js'
import {makeBin} from '../../src/physical/bin.js'

const shapes={mount:.045,open:.056,grip:.036,height:.032}
const cube={mount:.045,open:.080,grip:.054,height:.054}
const mixed={mount:.080,open:.027,grip:.017,height:.018}
const stage=new T.Group()
stage.scale.setScalar(1000)
stage.position.set(-315,420,916)
stage.rotation.set(-Math.PI/2,.27,.68)
const forms=(objects)=>[...new Map(objects.map(o=>[o.userData.form,o])).values()]
const blocks=[[shapes,forms(makeBin(new T.Group()).blocks)],[mixed,forms(makeMix(new T.Group()).blocks)],
 [cube,[new T.Mesh(new T.BoxGeometry(.054,.054,.054),new T.MeshStandardMaterial())]]]

// Coordinates on the inside of a compliant pad, in mm at the TCP plane.
function samples(tool){
 const geo=tool.root.getObjectByName('Flex +Y').geometry
 const attr=geo.attributes.position
 const points=[]
 for(let i=0;i<attr.count;i++)points.push(new T.Vector3().fromBufferAttribute(attr,i))
 const z=points.reduce((best,p)=>Math.abs(p.z)<Math.abs(best)?p.z:best,Infinity)
 const slice=points.filter(p=>p.z===z)
 const inside=x=>Math.min(...slice.filter(p=>Math.abs(p.x-x)<1e-4).map(p=>p.y))
 return [inside(0),inside(Math.max(...slice.map(p=>p.x)))]
}

for(const [spec,parts] of blocks)for(const block of parts){
 const form=block.userData.form
 test('Conforming contact and twin suction · '+(form||'cube'),()=>{
  stage.add(block)
  block.position.set(0,0,.0004)
  block.rotation.set(0,0,0)
  for(const id of ['flex','vacuum','parallel']){
   const tool=createGripper(id,spec)
   stage.add(tool.root)
   tool.update(spec.open,form)
   const before=id==='flex'&&samples(tool)
   assert.equal(tool.contact(block),true,id+' · '+form)
   tool.update((spec.open+spec.grip)/2,form)
   const halfway=id==='flex'&&samples(tool)
   tool.update(spec.grip,form)
   if(id==='flex'){
    const [center,edge]=samples(tool)
    assert.ok(before[0]>halfway[0]&&halfway[0]>=center)
    assert.ok(Math.abs(center-spec.grip*500)<.7)
    if(['círculo','anillo','triángulo','cruz','rombo'].includes(form))assert.ok(edge<center-.7,form)
    if(['barra','marco','cuadrado'].includes(form))assert.ok(Math.abs(edge-center)<.45)
   }
   tool.update(spec.open,form)
   tool.release()
   block.position.x=.12
   assert.equal(tool.contact(block),false)
   block.position.x=0
   const resources=new Set()
   tool.root.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material)}})
   let released=0
   for(const resource of resources)resource.addEventListener('dispose',()=>released++)
   tool.dispose();tool.dispose()
   assert.equal(released,resources.size)
   assert.equal(tool.root.parent,null)
  }
  block.removeFromParent()
 })
}

test('Vacuum cannot seal over a bore',()=>{
 const ring=blocks[0][1].find(o=>o.userData.form==='anillo')
 const tool=createGripper('vacuum',shapes)
 stage.add(tool.root,ring)
 assert.equal(tool.contact(ring),false)
 tool.update(shapes.open,'anillo')
 assert.equal(tool.contact(ring),true)
 tool.dispose()
 ring.removeFromParent()
})

test('Panda changes tools without moving the TCP or D405',async()=>{
 const bytes=await readFile(new URL('../../assets/nvidia/panda.glb',import.meta.url))
 const {scene}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')
 const arm=makeArm(scene,true)
 const camera=new T.PerspectiveCamera()
 camera.position.set(.085,0,.073)
 arm.tcp.add(camera)
 const base=new T.Group()
 stage.add(base);base.add(scene)
 const pose=()=>assert.ok(arm.pose(.345,0,.32,.027,.56)<1e-6)
 pose()
 camera.updateWorldMatrix(true,false)
 const reference=camera.matrixWorld.clone()
 let released=0
 const factory=dimensions=>{
  assert.deepEqual(dimensions,{...mixed,mount:.1384})
  const tool=createGripper('parallel',dimensions)
  return {...tool,dispose(){released++;tool.dispose()}}
 }
 for(const id of ['flex','hand-e','vacuum','parallel']){
  arm.setEffector(id,factory)
  arm.prepare('marco')
  assert.equal(arm.effector,id)
  assert.equal(scene.getObjectByName('panda_leftfinger').visible,id==='parallel')
  assert.equal(scene.getObjectByName('panda_hand_mesh').visible,id==='parallel')
  assert.throws(()=>arm.setEffector('unknown'))
  assert.equal(arm.effector,id)
  pose()
  camera.updateWorldMatrix(true,false)
  assert.ok(reference.equals(camera.matrixWorld))
  arm.release()
 }
 assert.equal(released,1)
 assert.deepEqual(arm.tcp.children,[camera])
})
