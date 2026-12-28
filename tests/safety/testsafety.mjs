import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,BoxGeometry,Group,Mesh,Vector3} from 'three'
import {analyzeSafety,analyzeAllSafety} from '../../src/safety/safety-audit.js'
import {profiles,getProfile} from '../../src/safety/safety-rules.js'
import {makeSafetyDraft} from '../../src/safety/safety-changes.js'
import {buildPlant} from '../../src/factory/factory.js'
import {operators} from '../../src/factory/operators.js'
import {assembly} from '../../src/robots/robot.js'

function review(doc,id='robots',frame=0,signals={}){
 const map=new Map()
 doc.root.traverse(o=>{if(o!==doc.root)map.set(o.uuid,o)})
 const result=analyzeSafety({doc,map,profile:getProfile(id),frame,signals})
 let probes=0,unblocked=0
 const v=point=>{
  assert.ok(Array.isArray(point)&&point.length===3&&point.every(Number.isFinite))
  return new Vector3(...point)
 }
 for(const f of result.findings){
  assert.ok(['high','medium','info'].includes(f.severity))
  assert.ok(['observed','unknown'].includes(f.status))
  assert.ok(f.title&&f.observation&&f.action)
  for(const {id,name} of f.objects)assert.ok(map.has(id)&&name)
  const l=f.location
  if(!l)continue
  assert.deepEqual(structuredClone(l),l)
  if(l.kind==='perimeter'){
   const center=v(l.center),z=doc.axis==='Z'
   assert.equal(l.rays.length,72)
   for(const [i,r] of l.rays.entries()){
    assert.equal(r.sector,['+X',z?'+Y':'+Z','-X',z?'-Y':'-Z'][Math.floor(i/18)])
    const angle=i*Math.PI/36-Math.PI/4
    const direction=z?new Vector3(Math.cos(angle),Math.sin(angle),0):new Vector3(Math.cos(angle),0,Math.sin(angle))
    const end=v(r.end),delta=end.clone().sub(center)
    if(delta.lengthSq()>1e-14)assert.ok(delta.normalize().distanceTo(direction)<1e-7)
    if(r.hit){
     const panel=map.get(r.hit)
     assert.ok(panel)
     assert.ok(new Box3().setFromObject(panel).distanceToPoint(end)*doc.unit<1e-7)
    }else unblocked++
    probes++
   }
  }else{
   assert.equal(l.kind,'objects')
   assert.ok(l.points.length)
   assert.equal(new Set(l.points.map(p=>p.id)).size,l.points.length)
   for(const {id,point} of l.points){
    const bounds=new Box3().setFromObject(map.get(id))
    const expected=bounds.getCenter(new Vector3())
    if(f.id==='access-height')expected[doc.axis.toLowerCase()]=bounds.min[doc.axis.toLowerCase()]
    assert.ok(expected.distanceTo(v(point))*doc.unit<1e-7)
   }
   if(l.segment)for(const [i,p] of l.segment.entries()){
    assert.ok(new Box3().setFromObject(map.get(l.points[i].id)).distanceToPoint(v(p))*doc.unit<1e-7)
   }
  }
 }
 assert.equal(probes,result.metrics.probes??0)
 assert.equal(unblocked,result.metrics.openProbes??0)
 assert.equal(new Set(result.findings.map(f=>f.id)).size,result.findings.length)
 return result
}
function mesh(parent,name,size,position){
 const o=new Mesh(new BoxGeometry(...size))
 o.name=name
 o.position.fromArray(position)
 parent.add(o)
 return o
}

assert.equal(profiles.length,9)
assert.throws(()=>getProfile('desconocido'))
assert.throws(()=>analyzeSafety({profile:{id:'wrong'}}))
assert.throws(()=>analyzeAllSafety({profiles:[]}))
assert.throws(()=>analyzeAllSafety({profiles:[{id:'wrong'}]}))
assert.throws(()=>analyzeAllSafety({profiles:[getProfile('ot'),getProfile('ot')]}))
assert.throws(()=>review({root:new Group(),axis:'X',unit:1}))
assert.throws(()=>review({root:new Group(),axis:'Z',unit:0}))
assert.equal(review({root:new Group(),axis:'Z',unit:1}).findings[0].status,'unknown')
assert.ok(review({root:new Group(),axis:'Z',unit:1},'eu').findings.every(f=>!f.location))

// The same physical installation, authored in metres, centimetres or
// millimetres. Rotate its parent so an axis-aligned approximation fails.
for(const [axis,unit] of [['Z',1],['Y',.01],['Z',.001]]){
 const root=new Group(),cell=new Group(),doc={root,axis,unit}
 root.add(cell)
 root.scale.setScalar(1/unit)
 root.rotation.x=axis==='Y'?-Math.PI/2:0
 cell.position.set(1.3,-1.7,.1)
 cell.rotation.z=.51
 const robot=mesh(cell,'A17',[.7,.7,1.8],[0,0,.9])
 robot.userData.apis=['PhysicsArticulationRootAPI']
 // World geometry without a panel, or an empty label, cannot protect a cell.
 mesh(cell,'Caja',[1,1,1],[1.5,0,.5])
 mesh(cell,'Valla simbólica',[.4,.4,.4],[0,1.4,.9])
 mesh(cell,'Safety fence',[4,.04,1.8],[0,-9,.9])
 const hidden=mesh(cell,'Valla',[4,.04,1.8],[0,-1.2,.9])
 hidden.material.visible=false
 const empty=review(doc)
 assert.equal(empty.metrics.openProbes,72)
 const {center,rays}=empty.findings[0].location
 for(const r of rays)assert.ok(Math.abs(new Vector3(...center).distanceTo(new Vector3(...r.end))*unit-3.5)<1e-7)
 assert.equal(empty.findings[0].status,'observed')
 const proposal=empty.findings[0].proposal
 assert.equal(proposal.target,robot.uuid)
 assert.equal(proposal.type,'guard')
 assert.equal(proposal.segments.length,4)
 for(const {start,end} of proposal.segments){
  const u=axis==='Y'?1:2
  assert.ok(Math.abs(start[u]*unit-.1)<1e-6&&Math.abs(start[u]-end[u])<1e-6)
  const width=1.56*.7*(Math.cos(.51)+Math.sin(.51))
  assert.ok(Math.abs(new Vector3(...start).distanceTo(new Vector3(...end))*unit-width)<1e-6)
 }
 const draft=makeSafetyDraft(doc,proposal)
 assert.equal(draft.parent,null)
 root.add(draft)
 assert.deepEqual(review(doc),empty)
 const fence=new Group()
 fence.name='Resguardo'
 cell.add(fence)
 const gate=mesh(fence,'Puerta',[.08,4.1,1.8],[-2,0,.9])
 mesh(fence,'Panel',[.08,4.1,1.8],[2,0,.9])
 mesh(fence,'Panel',[4.1,.08,1.8],[0,-2,.9])
 const partial=review(doc)
 assert.ok(partial.metrics.openProbes>0&&partial.metrics.openProbes<36)
 assert.ok(partial.findings[0].observation.includes('1,96 m'))
 mesh(fence,'Panel',[4.1,.08,1.8],[0,2,.9])
 const enclosed=review(doc)
 assert.equal(enclosed.metrics.openProbes,0)
 for(const r of enclosed.findings[0].location.rays){
  const p=cell.worldToLocal(new Vector3(...r.end))
  assert.ok(Math.abs(Math.max(Math.abs(p.x),Math.abs(p.y))-1.96)<1e-6)
 }
 assert.equal(enclosed.findings[0].status,'unknown')
 assert.equal(enclosed.findings[0].proposal,undefined)
 assert.equal(enclosed.findings.find(f=>f.id==='interlocking').status,'unknown')
 gate.position.z+=2
 assert.ok(review(doc).metrics.openProbes>0)
 fence.visible=false
 assert.equal(review(doc).metrics.openProbes,72)
 fence.visible=true
 fence.name='BORRADOR_resguardo'
 assert.equal(review(doc).metrics.openProbes,72)
 robot.visible=false
 assert.equal(review(doc).metrics.robots,0)
}

// Do not mistake a handle held by its own operator for an AGV in a crossing.
const hall={root:new Group(),axis:'Y',unit:.01}
mesh(hall.root,'Carretilla',[40,100,60],[0,50,0])
mesh(hall.root,'Operaria',[50,180,50],[0,90,0])
mesh(hall.root,'AGV',[50,80,40],[250,40,0])
const mobile=review(hall,'mobile').findings[0]
assert.equal(mobile.objects[0].name,'AGV')
assert.match(mobile.observation,/2,00 m/)
assert.deepEqual(mobile.proposal.point,[125,0,0])
assert.deepEqual(mobile.location.segment,[[225,80,0],[25,80,0]])
const hazard=mesh(hall.root,'A_17',[40,100,60],[0,50,0])
hazard.userData.safetyRole='hazard'
assert.equal(review(hall,'guards').metrics.openProbes,72)
assert.equal(review(hall,'robots').metrics.openProbes,0)

// Coincident meshes with the same label are still different pieces of
// equipment. Count inventory traversals and candidate tests on this fixture
// to verify that each object is scanned once per call, across all profiles.
{
 const root=new Group(),doc={root,axis:'Z',unit:1}
 for(const name of ['Robot','Robot','Prensa'])mesh(root,name,[.7,.7,1.8],[0,0,.9])
 const panel=mesh(root,'Valla',[.08,4,1.8],[2,0,.9])
 panel.geometry.computeBoundingBox()
 const box=panel.geometry.boundingBox,contains=box.containsPoint,update=root.updateWorldMatrix
 let traversals=0,candidates=0
 root.updateWorldMatrix=function(...args){traversals++;return update.apply(this,args)}
 box.containsPoint=function(...args){candidates++;return contains.apply(this,args)}
 const result=analyzeAllSafety({doc,profiles})
 assert.equal(traversals,1)
 assert.equal(candidates,3)
 assert.equal(result.metrics.probes,3*72)
 assert.equal(result.coverage.find(p=>p.id==='robots').metrics.probes,2*72)
 const measured=result.findings.filter(f=>f.location?.kind==='perimeter')
 assert.equal(measured.length,3)
 assert.equal(new Set(measured.map(f=>f.id)).size,3)
 assert.equal(measured[0].title,measured[1].title)
 assert.equal(measured[0].observation,measured[1].observation)
 assert.deepEqual(measured[0].profileIds,profiles.filter(p=>['machinery','robots','guards','eu'].includes(p.id)).map(p=>p.id))
 assert.ok(!measured[2].profileIds.includes('robots'))
 const narrower=analyzeAllSafety({doc,profiles:[getProfile('guards'),getProfile('robots')]})
 assert.equal(narrower.metrics.probes,3*72)
 assert.equal(narrower.metrics.openProbes,result.metrics.openProbes)
 assert.equal(traversals,2)
 assert.equal(candidates,6)
 panel.visible=false
 const changed=analyzeAllSafety({doc,profiles})
 assert.equal(traversals,3)
 assert.equal(changed.metrics.openProbes,3*72)
 assert.ok(changed.metrics.openProbes>result.metrics.openProbes)
}

const demo=assembly()
const arm=review(demo)
assert.equal(arm.metrics.robots,1)
assert.equal(arm.metrics.openProbes,72)
assert.ok(makeSafetyDraft(demo,arm.findings[0].proposal).userData.safetyDraft.panels>0)

const factory=buildPlant(readFileSync('assets/plant/plant.bin'))
const people=await operators(factory)
assert.equal(people.length,4)
const baseline=review(factory,'machinery')
assert.equal(baseline.metrics.robots,5)
assert.equal(baseline.metrics.joints,30)
assert.equal(baseline.metrics.people,4)
assert.ok(baseline.metrics.guards>=9&&baseline.metrics.gates>=8&&baseline.metrics.stops>=10)
assert.ok(baseline.metrics.vehicles>=5&&baseline.metrics.openProbes<baseline.metrics.probes)
assert.equal(baseline.findings.find(f=>f.id==='stop').location.points.length,baseline.metrics.stops)
assert.equal(baseline.findings.find(f=>f.id==='interlocking').location.points.length,baseline.metrics.gates)
assert.equal(baseline.findings.find(f=>f.id==='mobile').proposal.type,'marker')
assert.match(baseline.findings.find(f=>f.id==='mobile').objects[0].name,/^MiR_100_/)
assert.ok(review(factory,'controls').findings.find(f=>f.id==='stop-height').objects.length)
assert.equal(baseline.findings.find(f=>f.title.includes('Cobot')).proposal,undefined)
const gate=factory.root.getObjectByName('Puerta_vertical_R03')
gate.position.z+=2.245
assert.ok(review(factory,'machinery').metrics.openProbes>baseline.metrics.openProbes)
assert.ok(review(factory,'guards').findings.find(f=>f.id==='access-height').objects.some(o=>o.id===gate.uuid))
gate.position.z-=2.245
const signals=Object.freeze({mqtt:1,opcua:2,demo:1,token:'sensitive',ws:'sensitive',modbus:-2})
const reports=new Map()
for(const p of profiles){
 const result=review(factory,p.id,0,signals)
 reports.set(p.id,result)
 assert.ok(result.findings.length>0)
 assert.ok(p.sources.every(s=>s.title&&s.url.startsWith('https://')))
 assert.ok(!JSON.stringify(result).includes('sensitive'))
 if(p.id==='eu')assert.equal(result.findings.find(f=>f.id==='scope').location,undefined)
 if(['ot','nis2','nist'].includes(p.id)){
  assert.equal(result.metrics.connections,3)
  assert.ok(result.findings.every(f=>!f.proposal&&!f.location&&f.objects.length===0))
  assert.ok(result.findings.some(f=>f.status==='unknown'))
 }
}
const map=new Map()
factory.root.traverse(o=>map.set(o.uuid,o))
const query={doc:factory,map,frame:0,signals,profiles}
let attempted=0,all
const blocked=()=>{attempted++;throw Error('La revisión local no usa IA ni red.')}
const fetch=globalThis.fetch
try{
 globalThis.fetch=blocked
 all=analyzeAllSafety({...query,send:blocked,ask:blocked})
}finally{
 globalThis.fetch=fetch
}
assert.equal(attempted,0)
assert.ok(!JSON.stringify(all).includes('sensitive'))
assert.match(all.summary,/Pose 0\./)
assert.deepEqual(all.metrics,{...baseline.metrics,connections:3})
assert.equal(new Set(all.findings.map(f=>f.id)).size,all.findings.length)
assert.ok(all.findings.length<all.coverage.reduce((n,p)=>n+p.observed+p.unknown,0))
assert.deepEqual(all.coverage.map(p=>p.id),profiles.map(p=>p.id))
for(const f of all.findings){
 assert.ok(f.id&&f.profileIds.length)
 assert.deepEqual(f.profileIds,profiles.filter(p=>f.profileIds.includes(p.id)).map(p=>p.id))
}
// Restore each profile's complete findings from the shared result. Compare
// the observations, placement geometry and draft proposals, not only counts.
const contents=items=>items.map(({id,profileIds,...item})=>item).sort((a,b)=>a.title.localeCompare(b.title))
for(const [i,{id,title}] of profiles.entries()){
 const {summary,findings,metrics}=reports.get(id)
 assert.deepEqual(all.coverage[i],{id,title,summary,metrics,
  observed:findings.filter(f=>f.status==='observed').length,unknown:findings.filter(f=>f.status==='unknown').length})
 assert.deepEqual(contents(all.findings.filter(f=>f.profileIds.includes(id))),contents(findings))
}
assert.deepEqual(all.findings.find(f=>f.id==='protocols').profileIds,profiles.filter(p=>['ot','nis2','nist'].includes(p.id)).map(p=>p.id))
assert.equal(all.findings.filter(f=>f.id.startsWith('evidence-')).length,3)
assert.deepEqual(analyzeAllSafety(query),all)
console.log('Revisión local conjunta ·',all.coverage.length,'perfiles,',all.findings.length,'hallazgos únicos,',all.metrics.probes,'sondeos, sin IA ni red.')
console.log('Revisión de seguridad · 9 perfiles, 3 escalas, 2 ejes, vallado abierto, parcial y cerrado, borradores inertes y perfiles OT agregados.',baseline.metrics)
