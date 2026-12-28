import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {unzlibSync,strFromU8} from 'fflate'
import {Group,Vector3} from 'three'
import {makeRobot} from '../../src/robots/kinematics.js'
import {installCables} from '../../src/robots/cables.js'

// Real joint definitions, without the rest of the factory or a WebGL context.
const library=JSON.parse(strFromU8(unzlibSync(readFileSync(new URL('../../assets/plant/plant.bin',import.meta.url)))))
const root=new Group()
function robot(asset){
 const arm=new Group(),map=new Map(),links={}
 root.add(arm)
 for(const [name,part] of Object.entries(asset.links)){
  const link=links[name]=new Group()
  arm.add(link);link.name=name;link.position.fromArray(part.p);link.quaternion.fromArray(part.q)
  map.set(link.uuid,link)
 }
 for(const j of asset.joints){
  const axis=new Group()
  arm.add(axis)
  axis.userData.joint={...j,a:links[j.a].uuid,b:links[j.b].uuid}
  map.set(axis.uuid,axis)
 }
 const rig=makeRobot({root,unit:1},map)
 assert.equal(rig.axes.length,6)
 return {arm,links,rig}
}
const arms=[robot(library.fanuc),robot(library.syncro)]
arms[1].arm.position.set(-11,3,.2);arms[1].arm.rotation.z=.51
assert.equal(installCables(root,{reuse:true}).meshes.length,0)
const cables=installCables(root)
assert.equal(cables.meshes.length,4)
const clips=()=>{
 const mounts=[]
 root.traverse(o=>{if(o.userData.cableAnchor)mounts.push(o)})
 return mounts
}
assert.equal(clips().length,16)
const pos=m=>m.geometry.getAttribute('position')
const center=(mesh,i)=>{
 const v=new Vector3()
 for(let j=0;j<7;j++)v.add(new Vector3().fromBufferAttribute(pos(mesh),i*7+j))
 return v.divideScalar(7)
}
const main=cables.meshes.filter(m=>m.name==='Manguera_protectora')
function check(){
 for(const mesh of cables.meshes){
  assert(mesh.userData.cable)
  assert(pos(mesh).count<=600)
  assert(Number.isFinite(mesh.geometry.boundingSphere.radius))
  assert(mesh.geometry.boundingSphere.radius<4)
  assert(mesh.geometry.getAttribute('normal').array.every(Number.isFinite))
 }
 for(const mesh of main){
  const mounts=clips().filter(c=>c.parent.parent===mesh.parent)
  const isFanuc=mesh.parent===arms[0].arm
  const indices=isFanuc?[0,7,12,19,26,31,37,41]:[0,7,12,18,25,30,36,41]
  const r=isFanuc ? .011 : .006
  assert.equal(mesh.userData.diameterMM,r*2000)
  const air=mesh.parent.getObjectByName("Linea_neumatica")
  assert.equal(air.userData.diameterMM,isFanuc?8:5)
  for(const [i,index] of indices.entries()){
   const c=mounts[i],p=new Vector3(0,.89*r,0)
   p.applyQuaternion(c.quaternion).add(c.position).applyQuaternion(c.parent.quaternion).add(c.parent.position)
   assert(center(mesh,index*2).distanceTo(p)<1e-6,'Detached '+c.name)
   assert(Math.abs(new Vector3().fromBufferAttribute(pos(mesh),index*14).distanceTo(p)-r)<1e-6)
  }
  for(let i=1;i<pos(mesh).count/7;i++){
   const length=center(mesh,i).distanceTo(center(mesh,i-1))
   assert(length>1e-4&&length<.28,'Invalid segment '+i+' '+length)
  }
 }
}
check()
assert(!cables.step(1/60))
for(let frame=0;frame<180;frame++){
 const t=frame*Math.PI/90
 const targets=[
  [87*Math.sin(t),38+14*Math.cos(t),49+12*Math.sin(t),90,101-10*Math.sin(t),-87*Math.sin(t)],
  [59*Math.cos(t),40*Math.sin(t),-56*Math.cos(t),37*Math.sin(t),-40*Math.cos(t),86*Math.sin(t)]
 ]
 arms.forEach(({rig},i)=>{
  rig.axes.forEach((a,j)=>a.value=targets[i][j])
  rig.forward()
 })
 assert(cables.step(1/60));check()
}
const snapshot=pos(main[0]).array.slice()
for(let i=0;i<60;i++)cables.step(1/60)
assert(!cables.step(1/60))
assert.notDeepEqual(pos(main[0]).array,snapshot,'Missing residual motion')
const rig=arms[0].rig
rig.set(rig.axes[0],-95)
assert(cables.step(0))
check()
rig.inverse(rig.worldTip().add(new Vector3(.1,0,.03)))
assert(cables.step(1/30))
check()
cables.reset()
const baked=pos(main[0]).array.slice()
cables.reset()
assert.deepEqual(pos(main[0]).array,baked,'Reset must be repeatable for export')
for(const m of cables.meshes)m.userData={orig:'/Test/'+m.name}
const reopened=installCables(root,{reuse:true})
assert.deepEqual(reopened.meshes,cables.meshes)
assert(reopened.meshes.every(m=>m.userData.orig&&m.userData.cable))
assert.equal(clips().length,16)
rig.set(rig.axes[2],53)
assert(reopened.step(1/24))
check()
console.log('Cables OK: FANUC, Syncro, 16 mounts, FK, IK, inertia, sleep, reset and reuse')
