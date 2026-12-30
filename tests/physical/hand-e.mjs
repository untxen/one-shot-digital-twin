import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {handFactory} from '../../src/physical/hand-e.js'
import {lensAngle} from '../../src/physical/cell.js'
import {makeArm} from '../../src/physical/arm.js'

async function load(file){
 const bytes=await readFile(new URL('../../assets/nvidia/'+file,import.meta.url))
 return (await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'')).scene
}
const model=await load('hand-e.glb')
const cells={
 color:{mount:.1034,open:.08,grip:.054,height:.054},
 formas:{mount:.1034,open:.056,grip:.036,height:.032},
 mezcla:{mount:.1384,open:.027,grip:.017,height:.018}
}

for(const [mode,spec] of Object.entries(cells))test('Hand-E · jaw travel, part clearance and D405 field · '+mode,()=>{
 const {root,update,dispose}=handFactory(spec,model)
 const halfLength=mode==='color'?.027:.018
 const partTop=spec.height/2+.0004
 const tan=Math.tan(lensAngle*Math.PI/360)
 const p=new T.Vector3(),ray=new T.Raycaster()
 let lidClearance=Infinity,cameraClearance=Infinity
 for(let i=0;i<=10;i++){
  const gap=T.MathUtils.lerp(spec.open,spec.grip,i/10)
  update(gap)
  root.updateMatrixWorld(true)
  for(const sign of [-1,1]){
   ray.set(new T.Vector3(),new T.Vector3(0,sign,0))
   const hit=ray.intersectObject(root,true)[0]
   assert.ok(hit&&Math.abs(hit.distance-gap/2)<.00001,'Each pad meets its commanded plane at the TCP')
  }
  root.traverse(o=>{
   if(!o.isMesh)return
   const vertices=o.geometry.attributes.position
   for(let j=0;j<vertices.count;j++){
    p.fromBufferAttribute(vertices,j).applyMatrix4(o.matrixWorld)
    // The D405 is 85 mm in +X and 73 mm in +Z from the TCP. Its vertical
    // image axis is parallel to X. Every vertex must stay behind this plane.
    cameraClearance=Math.min(cameraClearance,.085+(p.z-.073)*tan-p.x)
    // Include the underside of both moving carriages and their fasteners.
    // Skip only the 0.1 mm contact tolerance along each gripping face.
    if(Math.abs(p.x)<halfLength&&Math.abs(p.y)<spec.grip/2-.0001)
     lidClearance=Math.min(lidClearance,p.z-partTop)
   }
  })
 }
 assert.ok(cameraClearance>.02,'The tool clears the D405 field by at least 20 mm')
 assert.ok(lidClearance>.0005,'The tool clears the part top by at least 0.5 mm')
 const bounds=new T.Box3().setFromObject(root,true)
 assert.ok(Math.abs(bounds.max.z-spec.mount)<.0001,'Wrist flange')
 assert.ok(bounds.min.z+spec.height/2>0,'Fingertips clear the floor')
 dispose()
})

test('Hand-E · two Panda wrists move independently with the shared GLB',async()=>{
 const parts=await Promise.all([load('panda.glb'),load('panda.glb')])
 const [a,b]=parts.map(p=>makeArm(p,true))
 for(const arm of [a,b])arm.setEffector('hand-e',options=>handFactory(options,model))
 const mount=arm=>arm.tcp.getObjectByName('Robotiq Hand-E')
 const slide=arm=>mount(arm).getObjectByName('left_gripper')
 const initial=slide(b).position.y
 assert.ok(a.pose(.42,-.08,.009,.017,1.04)<1e-6)
 assert.notEqual(slide(a).position.y,initial)
 assert.equal(slide(b).position.y,initial)
 assert.equal(model.getObjectByName('left_gripper').position.y,0)
 assert.equal(slide(a).children[0].geometry,slide(b).children[0].geometry)
 a.setEffector('parallel')
 assert.equal(mount(a),undefined)
 assert.ok(b.pose(.33,.04,.16,.017,-.73)<1e-6)
 assert.notEqual(slide(b).position.y,initial)
 b.setEffector('parallel')
})
