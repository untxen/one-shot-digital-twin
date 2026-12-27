import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {Matrix4,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {buildPlant} from './src/factory.js'
import {stations,restartPick,g2Camera} from './src/pallets.js'
import {applyAt} from './src/animation.js'

// Test the authored moving meshes. A single solid OBB over a pallet would
// incorrectly report a collision every time the forks pass through a pocket.
function geometry(parent){
 const result=[]
 parent.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  g.boundsTree??=new MeshBVH(g,{indirect:true})
  result.push({o,g,bounds:g.boundingBox.clone().applyMatrix4(o.matrixWorld)})
 })
 return result
}
const relative=new Matrix4()
function clearance(A,B,f){
 for(const a of A)for(const b of B){
  if(!a.bounds.intersectsBox(b.bounds))continue
  relative.copy(a.o.matrixWorld).invert().multiply(b.o.matrixWorld)
  assert.ok(!a.g.boundsTree.intersectsGeometry(b.g,relative),
   a.o.parent.name+' / '+a.o.name+' meets '+b.o.parent.name+' / '+b.o.name+' at frame '+f)
 }
}
const near=(x,y,tol=1e-5)=>assert.ok(Math.abs(x-y)<tol,'Expected '+x+' ≈ '+y)
const view=new PerspectiveCamera(38,1.5,.05,30),ray=new Raycaster()
view.up.set(0,0,1)
function driverShot(truck,driver,meshes,frame){
 const [eye,target]=g2Camera(frame)
 view.position.fromArray(eye)
 view.lookAt(...target)
 view.updateMatrixWorld(true)
 // Visor, grippers, forearms and the tiller, expressed in chassis space.
 for(const [x,y,z,holder] of [
  [.045,1.17,1.702,driver],[.068,.92,1.106,driver],[.386,.92,1.102,driver],
  [-.278,1.308,1.16,driver],[.402,.985,1.193,driver],[.225,.941,1.16,truck],[.259,.91,.925,truck]
 ]){
  const p=new Vector3(x,y,z).applyMatrix4(truck.matrixWorld),projection=p.clone().project(view)
  assert.ok(Math.max(Math.abs(projection.x),Math.abs(projection.y))<.9,'G2 clipped at '+frame)
  ray.far=p.distanceTo(view.position)+.15
  ray.set(view.position,p.sub(view.position).normalize())
  const hit=ray.intersectObjects(meshes,false)[0]
  assert.ok(hit?.object.parent===holder,'G2 view blocked by '+hit?.object.parent.name+' at '+frame)
 }
}
export function verifyPallets(doc){
 const get=name=>doc.root.getObjectByName(name)
 doc.root.updateMatrixWorld(true)
 const vehicles=[],cargo=[]
 doc.root.traverse(o=>{
  if(o.name.startsWith('Carretilla_R0'))vehicles.push(o)
  if(o.name.startsWith('Paquete_R0'))cargo.push(o)
 })
 assert.equal(vehicles.length,2)
 const walls=['Celda_seguridad','Estanterias','Expedicion_1','Expedicion_2','SimReady_Transpaleta',
  'SimReady_Cono_2','SimReady_Cono_3','Cinta_paquetes'].flatMap(n=>geometry(get(n)))
 for(const {id,x,y,start,dock} of stations){
  const truck=get('Carretilla_'+id),lift=truck.getObjectByName('Horquillas')
  const driver=truck.getObjectByName('AGIBOT_G2_OmniPicker')
  assert.equal(driver.userData.provenance.author,'AGIBOT')
  assert.equal(driver.userData.body.mode,'kinematic')
  const full=get('Carga_'+id),empty=get('Nuevo_'+id),reserve=get('Reserva_'+id)
  const door=get('Puerta_vertical_'+id),warehouse=get('Muelle_'+dock)
  const arm=get(id==='R03'?'R03_Descarga_FANUC_M710iC_50E':'R02_Paletizado_FANUC_M710iC_50E')
  const cases=cargo.filter(o=>o.name.startsWith('Paquete_'+id+'_')).slice(0,3)
  assert.equal(cases.length,3)
  assert.equal(reserve.children.filter(c=>c.name.startsWith(id+'_')).length,4)
  assert.equal(truck.parent,warehouse)
  assert.equal(door.parent,warehouse)
  const fleet=geometry(truck),a=[...geometry(full),...cases.flatMap(geometry)],b=geometry(empty),stack=geometry(reserve)
  const robot=geometry(arm),shutter=geometry(door)
  const posts=warehouse.children.filter(o=>o.isMesh||o.name.startsWith('Guia_')||o.name==='Marcas_'+dock).flatMap(geometry)
  const moving=[...fleet,...a,...b,...robot,...shutter]
  const obstacles=[...walls,...robot,...shutter,...posts,...stack]
  const shotMeshes=[...fleet,...a,...b,...obstacles].map(p=>p.o)
  const keyed=[],scene=[truck,full,empty,door,arm,...cases]
  for(const node of scene)node.traverse(o=>{if(o.userData.keys)keyed.push(o)})
  const at=f=>{
   for(const o of keyed)applyAt(o,f)
   for(const node of scene)node.updateWorldMatrix(true,true)
   for(const {g,bounds,o} of moving)bounds.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
  }
  at(start+444)
  const offsets=cases.map(p=>p.position.clone().sub(full.position))
  near(empty.position.x,reserve.position.x)
  near(empty.position.y,reserve.position.y)
  near(empty.position.z,reserve.position.z+4*.142)
  const loads=new Set(),last=truck.position.clone(),centre=new Vector3()
  for(let t=448;t<=1016;t+=.5){
   const f=t+start
   at(f)
   const state=doc.logistics.at(f),status=state.trucks.find(s=>s.station===id)
   const list=state.pallets.filter(p=>p.id.startsWith(id+'-'))
   assert.equal(list.length,6)
   assert.equal(list.filter(p=>p.station==='Reserva '+id).length,status.reserve)
   assert.equal(list.find(p=>p.station===status.id)?.id??null,status.load)
   if(t>=474&&t<=990)near(door.position.z,2.245)
   if(t<=448||t>=1016)near(door.position.z,0)
   assert.ok(truck.position.distanceTo(last)<.067,'Discontinuous truck route at '+f)
   last.copy(truck.position)
   for(const [i,p] of cases.entries()){
    const carried=offsets[i].clone().applyQuaternion(full.quaternion).add(full.position)
    assert.ok(carried.distanceTo(p.position)<.0017,'Case shifted on the pallet at '+f)
   }
   if(t>=526&&t<=648||t>=816&&t<=938){
    const load=t<700?full:empty,serial=id+(load===full?'-01':'-02')
    assert.equal(status.load,serial)
    loads.add(serial)
    centre.set(0,-.25,lift.position.z-.0199).applyQuaternion(truck.quaternion).add(truck.position)
    assert.ok(centre.distanceTo(load.position)<.001,'Pallet detached from fork at '+f)
   }
   clearance(fleet,a,f);clearance(fleet,b,f)
   clearance(fleet,obstacles,f);clearance(a,b,f)
   clearance(a,obstacles,f);clearance(b,obstacles,f)
   if(id==='R03'&&t%16===0)driverShot(truck,driver,shotMeshes,f)
  }
  assert.deepEqual([...loads],[id+'-01',id+'-02'])
  assert.ok(full.position.x>x+2&&Math.abs(full.position.y)>5)
  assert.deepEqual(empty.position.toArray(),[x,y,.005])
  const end=doc.logistics.at(start+restartPick+84).pallets
  assert.equal(end.find(p=>p.id===id+'-01').station,dock)
  assert.equal(end.find(p=>p.id===id+'-02').boxes,1)
  at(0)
 }
 console.log('Pallet exchange · 2 stackers, 2 loads of 12, 2 top-of-stack replacements, 8 in reserve · half-frame clearance OK')
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
 verifyPallets(buildPlant(readFileSync('src/plant.bin')))
