import assert from 'node:assert/strict'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {makeSafetyDraft} from '../../src/safety/safety-changes.js'
import {analyzeSafety} from '../../src/safety/safety-audit.js'
import {editGeometry} from '../../src/scene/mesh.js'
import {generate} from '../../src/openusd/write.js'

function scene(axis='Z',unit=1){
 const root=new T.Group(),robot=new T.Mesh(new T.BoxGeometry(.8/unit,.8/unit,.8/unit))
 robot.name='Robot'
 robot.position[axis.toLowerCase()]=.4/unit
 root.add(robot)
 return {axis,unit,root,robot,start:0,end:1200,fps:24,ground:true}
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b)
const inspect=doc=>analyzeSafety({doc,profile:{id:'robots'},frame:0})
const guard=(doc,segments=[{start:[-1,2,0],end:[1,2,0]}])=>({target:doc.robot.uuid,type:'guard',segments})
for(const axis of ['Y','Z'])for(const unit of [1,.01,.001]){
 const doc=scene(axis,unit)
 const audit=inspect(doc),proposal=audit.findings.find(f=>f.proposal).proposal
 const original=structuredClone(proposal),draft=makeSafetyDraft(doc,proposal)
 assert.deepEqual(proposal,original)
 assert.equal(doc.root.children.length,1)
 assert.equal(draft.parent,null)
 const meta=draft.userData.safetyDraft
 assert.equal(meta.verified,false)
 assert.equal(meta.panels,4)
 assert.equal(meta.markers,0)
 assert.equal(meta.target,doc.robot.uuid)
 near(meta.metres,5.2)
 const dimensions=new T.Box3().setFromObject(draft,true).getSize(new T.Vector3()).multiplyScalar(unit)
 near(dimensions[axis.toLowerCase()],1.8)
 near(dimensions.x,1.45)
 let count=0
 draft.traverse(o=>{
  assert.ok(o.userData.safetyDraft)
  assert.match(o.name,/BORRADOR/)
  assert.equal(o.userData.body,undefined)
  if(o.isMesh){
   assert.ok(o.material.isMeshStandardMaterial)
   assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
   count+=o.geometry.index.count/3
  }
 })
 assert.ok(count>0&&count<10000)
 const wire=draft.getObjectByName('BORRADOR_Malla')
 const moved=editGeometry(wire,'move',{indices:[0],delta:[1,0,0]})
 near(moved.attributes.position.getX(0),wire.geometry.attributes.position.getX(0)+1)
 doc.root.add(draft)
 assert.deepEqual(inspect(doc).metrics,audit.metrics)
 // USD keeps the BORRADOR prefix even when custom browser metadata is lost.
 if(axis==='Z'&&unit===1){
  const usd=generate(doc)
  assert.match(usd,/def Mesh "BORRADOR_Rotulo"/)
  assert.doesNotMatch(usd,/PhysicsCollisionAPI/)
  draft.traverse(o=>delete o.userData.safetyDraft)
  assert.deepEqual(inspect(doc).metrics,audit.metrics)
 }
}
// Rotated parent, non-uniform scale. Input points are still in world space.
{
 const doc=scene('Y',.01)
 doc.root.position.set(100,50,100)
 doc.root.scale.set(.5,.8,1.5)
 doc.root.rotation.y=.57
 const draft=makeSafetyDraft(doc,guard(doc,[{start:[-100,50,400],end:[100,50,400]}]))
 doc.root.add(draft)
 const bounds=new T.Box3().setFromObject(draft,true)
 near(bounds.min.y*.01,.5);near(bounds.max.y*.01,2.3)
 near(bounds.min.x*.01,-1.075);near(bounds.max.z*.01,4.075)
}
// The open gate is well above the mock-up, the vehicle hasn't arrived yet
// and the painted walkway sits below the fence mesh. Keep all three clear.
for(const name of ['Puerta_1','Vehiculo','Carga_lateral','Pasillo','Prensa','Instancia']){
 const doc=scene()
 const g=new T.BoxGeometry(.2,.2,name==='Pasillo'?.01:.8)
 const actor=name==='Instancia'?new T.InstancedMesh(g,new T.MeshStandardMaterial(),1):new T.Mesh(g)
 actor.name=name
 if(name==='Instancia')actor.setMatrixAt(0,new T.Matrix4().makeTranslation(0,2,.4))
 else if(name==='Vehiculo')actor.userData.keys=[{p:[0,0,.4]},{p:[0,4,.4]}]
 else if(name==='Carga_lateral'){
  actor.userData.body={half:[.4,.75,.3]}
  actor.userData.keys=[{p:[-3,2.7,.4]},{p:[3,2.7,.4]}]
 }
 else actor.position.set(0,2,name==='Puerta_1'?3:name==='Pasillo'?0:.4)
 doc.root.add(actor)
 const d=makeSafetyDraft(doc,guard(doc))
 assert.equal(d.userData.safetyDraft.panels,0,name)
 assert.equal(d.userData.safetyDraft.markers,1,name)
 assert.match(d.userData.safetyDraft.notes[0],/Tramo 1/)
 if(name==='Carga_lateral')assert.match(d.userData.safetyDraft.notes[0],/trayectoria animada \(Carga lateral\)/)
}
{
 const doc=scene()
 doc.root.add(new T.Mesh(mergeGeometries([-3,3].map(x=>new T.BoxGeometry(.2,.2,1).translate(x,2,.5)))))
 const a=guard(doc).segments[0]
 const d=makeSafetyDraft(doc,guard(doc,[a,{start:[0,1,0],end:[0,3,0]}]))
 assert.equal(d.userData.safetyDraft.panels,2)
 assert.equal(d.userData.safetyDraft.markers,1)
 assert.match(d.userData.safetyDraft.notes[0],/solape/)
 const mark={type:'marker',target:doc.robot.uuid,point:[0,1,0]}
 const m=makeSafetyDraft(doc,mark)
 assert.equal(m.userData.safetyDraft.markers,1)
 for(const p of [null,{},guard(doc,[]),guard(doc,Array(9).fill(a)),guard(doc,[{...a,end:a.start}]),
  guard(doc,[{...a,end:[8,2,1]}]),guard(doc,[{...a,end:[17,2,0]}]),{...mark,type:'execute'},
  {...mark,target:'unknown'},{...mark,point:[Infinity,1,2]},{...mark,point:['1',1,2]},{...mark,point:[1,2]}])
  assert.throws(()=>makeSafetyDraft(doc,p))
 for(const invalid of [{unit:0},{unit:NaN},{axis:'X'}])assert.throws(()=>makeSafetyDraft({...doc,...invalid},mark))
}
console.log('Borradores de revisión · 6 combinaciones de ejes y unidades, puertas, rutas, instancias, solapes, edición y exportación USD.')
