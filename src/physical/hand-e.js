import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

// The display adaptation retains the two prismatic slides from the NVIDIA
// Robotiq Hand-E package. Distances below are in metres in the TCP frame.
let loading,template
export async function loadHand(){
 if(!loading)loading=new GLTFLoader().loadAsync('hand-e.glb').then(({scene})=>{
  template=scene
  return scene
 }).catch(error=>{loading=null;throw error})
 return loading
}
export function handFactory({mount,open,height},model=template){
 if(!model)throw Error('Hand-E · GLB')
 const root=model.clone(),left=root.getObjectByName('left_gripper'),right=root.getObjectByName('right_gripper')
 const reach=height>.05?.003:Math.min(.008,height*.32)
 root.name='Robotiq Hand-E'
 // Adapt the wrist spacing to this cell. The colour exercise has oversized
 // blocks, so its slide travel and jaws are enlarged for simulation.
 root.scale.set(1,Math.max(1,open/.05),(mount+reach)/.1511)
 // Lift the carriage bolts clear of the large cube while its pads close.
 if(height>.05)left.scale.z=right.scale.z=1.15
 root.position.z=-reach
 root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
 function update(opening){
  const shift=.025-T.MathUtils.clamp(opening,0,open)/2/root.scale.y
  left.position.y=shift
  right.position.y=-shift
 }
 update(open)
 // Clones share the immutable GLB, including its mesh buffers and materials.
 return {root,update,dispose:()=>root.removeFromParent()}
}
