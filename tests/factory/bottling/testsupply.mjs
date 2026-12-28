import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Vector3,Box3,Matrix3,Matrix4} from 'three'
import {OBB} from 'three/addons/math/OBB.js'
import {MeshBVH} from 'three-mesh-bvh'
import {buildPlant} from '../../../src/factory/factory.js'
import {feeders} from '../../../src/factory/bottling/supply.js'
import {applyAt} from '../../../src/scene/animation.js'
import {tankRoute} from '../../../src/physics/experiments.js'

const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
const get=name=>doc.root.getObjectByName(name)
const bounds=o=>new Box3().setFromObject(o,true)
// The native conveyor has tall photoeyes. Test the actual triangles so
// each grip can pass between them and the delivery idlers can enter the hood.
function checkConveyor(s,name,arm,load){
 const belt=get('Entrada_'+name),pet=s.id==='R04'
 const {author,url,license}=belt.userData.provenance
 assert.equal(author,'NVIDIA')
 assert.equal(license,'CC-BY-4.0')
 assert.ok(url.endsWith('/sm_warehouse_conveyorBelt_a05_01.usda'))
 belt.updateWorldMatrix(true,true)
 const bridge=belt.getObjectByName('Rodillos_de_entrega')
 const shafts=node=>node.children.filter(o=>/^Rodillo_\d+$/.test(o.name))
 assert.equal(shafts(belt).length,29)
 assert.equal(shafts(bridge).length,pet?17:11)
 const all=[...shafts(belt),...shafts(bridge)]
 for(const shaft of all){
  assert.equal(shaft.children.reduce((sum,o)=>sum+o.geometry.index.count/3,0),400)
  assert.ok(Math.abs(bounds(shaft).max.z-s.deck)<1e-6)
  assert.equal(shaft.userData.keys.at(-1).frame,doc.end)
 }
 assert.ok(Math.abs(bounds(bridge).max.z-s.deck)<1e-6)
 // Compare signed arc length against the actual cassette/blank path, even
 // between adjacent timeline samples where a narrow shaft can turn > 180°.
 const dir=new Vector3(s.exit[0]-s.target[0],s.exit[1]-s.target[1],0).normalize()
 let worst=0
 for(let i=0;i<8;i++){
  const parcel=get(name+'_lote_'+(i+1)),start=i*150
  for(const shaft of all){
   applyAt(shaft,start+35)
   const idle=shaft.quaternion.clone()
   applyAt(shaft,start+105)
   assert.ok(idle.angleTo(shaft.quaternion)<1e-6)
  }
  for(let f=start+108;f<Math.min(doc.end,start+(pet?178:134));f+=.5){
   applyAt(parcel,f)
   const before=parcel.position.clone()
   applyAt(parcel,f+.5)
   const distance=parcel.position.clone().sub(before).dot(dir)
   for(const shaft of all){
    applyAt(shaft,f)
    const inverse=shaft.quaternion.clone().invert()
    applyAt(shaft,f+.5)
    const d=inverse.multiply(shaft.quaternion)
    const arc=2*Math.atan2(d.y,d.w)*(s.deck-shaft.position.z)
    worst=Math.max(worst,Math.abs(arc-distance))
   }
  }
 }
 assert.ok(worst<1e-6,s.id+' roller slip '+worst)
 console.log(name,all.length,'driven rollers · peak slip',worst.toExponential(2),'m')
 const assembly=[arm,load,get(pet?'Volcador_PET':'Formadora_de_cajas')]
 if(!pet)assembly.push(get('Caja_en_proceso_2'))
 const tools=[],moving=[],fixed=[],matrix=new Matrix4(),box=new Box3()
 for(const root of [belt,...assembly])root.traverse(o=>{
  if(o.userData.keys)tools.push(o)
  if(!o.isMesh)return
  const g=o.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  g.boundsTree=new MeshBVH(g,{indirect:true})
  if(root===belt)fixed.push({o,b:bounds(o)})
  else moving.push(o)
 })
 // Repeating arm trajectory plus travel to the tipper across the cycle
 // boundary. Allow 1 µm of float rounding at the supporting roller crowns.
 for(let f=0;f<=179;f+=.5){
  for(const tool of tools)applyAt(tool,f)
  belt.updateWorldMatrix(true,true)
  for(const root of assembly)root.updateWorldMatrix(true,true)
  for(const part of moving){
   box.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld)
   if(part.parent===load)box.min.z+=1e-6
   for(const {o,b} of fixed){
    if(!b.intersectsBox(box))continue
    matrix.copy(o.matrixWorld).invert().multiply(part.matrixWorld)
    assert.ok(!o.geometry.boundsTree.intersectsGeometry(part.geometry,matrix),
     s.id+' conveyor '+o.name+' / '+part.parent.name+' '+part.name+' at '+f)
   }
  }
 }
}
assert.ok(!bounds(get('Vacios_01')).intersectsBox(bounds(get('Elevador_Preformas'))))
for(const id of ['R01','R04']){
 const s=feeders[id],name=id==='R01'?'Cartones':'Preformas'
 const arm=get(id==='R01'?'R01_Carga_FANUC_M710iC_50E':'R04_Preformas_FANUC_M710iC_50E')
 const pad=arm.getObjectByName('TCP')
 const load=Array.from({length:8},(_,i)=>get(name+'_lote_'+(i+1)))
 if(id==='R04')for(const cassette of load){
  const lid=cassette.getObjectByName('Geo_teal')
  for(const part of cassette.children)if(part.isMesh){
   part.geometry.computeBoundingBox()
   const top=part.geometry.boundingBox.max.z
   if(part===lid)assert.ok(Math.abs(top)<1e-6,'PET · la tapa toca las ventosas')
   else assert.ok(top<-.003,'PET · una superficie se solapa con la tapa de '+cassette.name)
  }
  assert.ok(lid)
 }
 const lift=get('Elevador_'+name).getObjectByName('Plataforma')
 let max=0
 for(let f=0;f<doc.end;f++){
  const i=Math.floor(f/150),t=f%150,part=load[i]
  for(const o of arm.children)if(o.userData.keys)applyAt(o,f)
  for(const o of [...load,lift])applyAt(o,f)
  if(t===0){
   const base=part.position.clone()
   assert.ok(base.distanceTo(new Vector3(...s.source,s.top))<1e-5)
   assert.ok(Math.abs(load.at(-1).position.z-s.h-lift.position.z)<1e-5)
  }
  if(t<=100){
   const error=pad.getWorldPosition(new Vector3()).distanceTo(part.position)
   max=Math.max(max,error)
   if(id==='R01')assert.ok(part.position.y-s.d/2>.93,'Sweep enters case former at '+f)
   assert.ok(error<.002,id+' pickup error '+error+' at '+f)
   assert.ok(part.position.z>=Math.min(s.top,s.deck+s.h)-1e-6)
  }
  if(t===100)assert.ok(part.position.distanceTo(new Vector3(...s.target,s.deck+s.h))<1e-5)
  if(i<7)assert.ok(load[i+1].position.z+s.h<=part.position.z+1e-6||t>=90)
  if(t>108)assert.ok(Math.abs(part.position.z-s.deck-s.h)<1e-6)
 }
 checkConveyor(s,name,arm,load[0])
 console.log(name,'A05 01 clearance · 8 transfers · max error at TCP',Math.round(max*10000)/10,'mm')
}
const bots=[1,2,3].map(i=>get('MiR_100_0'+i))
let max=0
for(let f=0;f<=1200;f++){
 for(const bot of bots)applyAt(bot,f)
 const {x,y}=tankRoute(f),state=doc.tank.at(f)
 assert.ok(bots[1].position.distanceTo(new Vector3(x,y,0))<1e-6)
 assert.equal(state.litres,62);max=Math.max(max,state.angle)
 const vehicles=bots.map(o=>new OBB(o.position.clone(),new Vector3(.478,.326,.55),new Matrix3().setFromMatrix4(new Matrix4().makeRotationFromQuaternion(o.quaternion))))
 for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)assert.ok(!vehicles[i].intersectsOBB(vehicles[j]),'MiR clearance '+f)
}
// Including wall run-up from the spatial wave model at peak braking.
assert.ok(max>25&&max<32)
console.log('MiR trajectories · 62 L free surface angle up to',max,'degrees')
