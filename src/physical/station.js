import {Group} from 'three'
import {installCables} from '../robots/cables.js'

// Keep the factory coordinates in metres. The editor places this entire
// assembly relative to the foot of the robot at (11.92, -1.62, 0).
function extract(source){
 source.updateMatrixWorld(true)
 const root=new Group()
 root.name='R03'
 const ids=new Map(),geometries=new Map(),materials=new Map()
 function copy(node,deep=true){
  if(!node)throw Error('Missing R03 component in plant.bin')
  const result=node.clone(false)
  ids.set(node.uuid,result.uuid)
  if(node.isMesh){
   if(!geometries.has(node.geometry))geometries.set(node.geometry,node.geometry.clone())
   if(!materials.has(node.material))materials.set(node.material,node.material.clone())
   result.geometry=geometries.get(node.geometry)
   result.material=materials.get(node.material)
   result.castShadow=result.receiveShadow=true
  }
  // The new harness is bound to the copied links, never to the donor rig.
  if(deep)for(const child of node.children)if(!child.userData.cable)result.add(copy(child))
  return result
 }
 function take(name,deep=true){
  const from=source.getObjectByName(name),part=copy(from,deep)
  from.matrixWorld.decompose(part.position,part.quaternion,part.scale)
  root.add(part)
  return part
 }
 const robot=take('R03_Descarga_FANUC_M710iC_50E')
 robot.traverse(o=>{
  const joint=o.userData.joint
  if(!joint)return
  if(!ids.has(joint.a)||!ids.has(joint.b))throw Error('Missing R03 joint link')
  joint.a=ids.get(joint.a);joint.b=ids.get(joint.b)
 })
 take('Paquete_R03_Descarga_1')
 take('Carga_R03')

 // The authored conveyor has a single collider for three equal A05 modules.
 // Recenter it on CV-03 and keep that module's original world transform.
 const donor=source.getObjectByName('Cinta_paquetes')
 const belt=take('Cinta_paquetes',false)
 const module=donor.getObjectByName('SimReady_A05_01_CV03')
 const segment=copy(module)
 module.matrixWorld.decompose(belt.position,belt.quaternion,belt.scale)
 segment.position.set(0,0,0);segment.quaternion.identity();segment.scale.setScalar(1)
 belt.add(segment)
 const data=belt.userData
 data.body.half[0]/=3
 data.moduleLength=data.body.half[0]*2
 data.arrivals=data.arrivals.filter(v=>v.pickup===0)
 for(const shadow of data.contactShadows)shadow[3]/=3
 return root
}

function station(root){
 const cables=installCables(root)
 const owned=new Set()
 root.traverse(o=>{
  if(!o.isMesh)return
  owned.add(o.geometry);owned.add(o.material)
  // The hose jacket is generated here. Any PBR maps that the active editor
  // later binds to the other materials remain owned by that editor.
  if(o.userData.cable&&o.material.bumpMap)owned.add(o.material.bumpMap)
 })
 root.updateMatrixWorld(true)
 return {root,cables,dispose(){
  root.removeFromParent()
  for(const resource of owned)resource.dispose()
  owned.clear();root.clear()
 }}
}

export async function createStation(){
 const {factory}=await import('../factory/factory.js')
 // This temporary donor never enters a renderer. Let its CPU-only arrays go
 // out of scope without disposing module-level resources used in other tabs.
 const plant=await factory()
 return station(extract(plant.root))
}
