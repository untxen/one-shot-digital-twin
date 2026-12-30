import assert from 'node:assert/strict'
import * as T from 'three'
import {assembly} from '../../src/robots/robot.js'
import {createSafetyReview,safetyPrompt} from '../../src/safety/safety-review.js'
import {auditEnglish} from '../../src/editor/english-safety.js'
import {riskZone} from '../../src/safety/safety-overlay.js'
import {check} from '../../src/copilot/commands.js'

const doc=assembly(),map=new Map()
doc.root.traverse(o=>map.set(o.uuid,o))
const state={doc,map,revision:0,frame:0,signals:{mqtt:1,opcua:2},blocked:false}
let controls,sent='',applied,opens=0
const view={scene:new T.Scene(),focus(){},invalidate(){}}
view.scene.add(doc.root)
const ui=createSafetyReview({view,current:()=>state,mount:f=>{
 controls=f
 return {open:()=>opens++,close(){},update(){}}
},prepare(){},apply:o=>{applied=o;doc.root.add(o);state.revision++},focus(){},send:async text=>{sent=text;return 'Revisar el acceso al robot.'}})
const run=(name,p={})=>{check(name,p);return ui.action(name,p)}
const profiles=run('safety.profiles')
assert.equal(profiles.length,9)
for(const profile of profiles){
 const r=run('safety.audit',{profile:profile.id,show:false})
 assert.ok(r.findings.length)
 assert.ok(r.profile.sources.every(s=>s.url.startsWith('https://')))
 assert.ok(safetyPrompt(r).length<=22000)
 assert.ok(run('safety.report',{format:'markdown'}).includes(profile.title))
}
const all=run('safety.audit',{profile:'all',show:false,context:'Nota <script> local'})
assert.equal(all.engine,'local-rules')
assert.equal(all.coverage.length,profiles.length)
assert.equal(all.metrics.connections,3)
assert.equal(all.ai,'')
assert.equal(sent,'')
await assert.rejects(controls.ask(),/confirma/)
await assert.rejects(controls.ask({isTrusted:false,type:'click'}),/confirma/)
assert.equal(sent,'')
const localReport=run('safety.report',{format:'markdown'})
assert.ok(localReport.includes('Análisis local sin IA')&&!localReport.includes('Revisión opcional de Copilot'))
assert.ok(!localReport.includes('<script>'))
for(const p of profiles)assert.ok(localReport.includes(p.title),p.id)
// The same review is printable in either language without re-running rules,
// sending a request, interpreting user text or changing links and object IDs.
const originalDocument=globalThis.document
try{
 globalThis.document={documentElement:{lang:'en'}}
 const en=run('safety.report',{format:'markdown'})
 assert.match(en,/Safety review · Easy Twin/)
 assert.match(en,/Nota &lt;script&gt; local/)
 assert.match(en,/Local review of 9 profiles/)
 assert.match(safetyPrompt(all),/Respond in English/)
 assert.ok(!en.includes('direcciones sin corte'))
 for(const p of profiles){
  assert.notEqual(auditEnglish(p.title),p.title)
  assert.ok(en.includes(auditEnglish(p.title)),p.id)
 }
 for(const {url,title} of all.profile.sources){
  assert.ok(en.includes(url))
  assert.notEqual(auditEnglish(title),title)
 }
 for(const f of all.findings){
  for(const key of ['title','observation','action'])assert.notEqual(auditEnglish(f[key]),f[key],f.id)
  for(const {id} of f.objects)assert.ok(en.includes(id))
 }
 globalThis.document.documentElement.lang='es'
 assert.equal(run('safety.report',{format:'markdown'}),localReport)
 assert.match(safetyPrompt(all),/Responde en español/)
 assert.equal(sent,'')
}finally{
 if(originalDocument===undefined)delete globalThis.document
 else globalThis.document=originalDocument
}
const localItem=all.findings.find(f=>f.localizable)
assert.ok(localItem.profileIds.includes('robots'))
assert.equal(run('safety.report',{index:localItem.index}).id,localItem.id)
assert.ok(!all.findings.some(f=>f.profileIds.includes('nis2')&&f.localizable))
const click={isTrusted:true,type:'click'}
await controls.ask(click)
assert.equal(opens,1)
assert.ok(sent.length<22001)
const combined=JSON.parse(sent.split('DATOS DE LA REVISIÓN EN JSON\n')[1])
assert.equal(combined.perfil.length,9)
assert.equal(combined.hallazgos.length,all.findings.length)
assert.ok(profiles.every(p=>combined.hallazgos.some(f=>f.perfiles.includes(p.id))))
assert.ok(run('safety.report',{format:'markdown'}).includes('Revisión de Copilot'))
sent='';opens=0
const r=run('safety.audit',{profile:'robots',context:'Prueba de integración'})
assert.equal(opens,1)
assert.ok(!sent)
const f=r.findings.find(f=>f.proposal)
assert.ok(f?.localizable)
const marked=run('safety.report',{index:f.index})
const zone=riskZone(marked,doc,map)
assert.equal(zone.rays.length,72)
assert.equal(zone.boxes[0].length,8)
assert.ok(zone.sectors.some(a=>a.open>0))
assert.throws(()=>riskZone({},doc,map))
assert.throws(()=>run('safety.locate',{index:0}))
await controls.ask(click)
assert.equal(opens,2)
assert.ok(sent.includes('Prueba de integración'))
assert.ok(run('safety.report').ai.includes('acceso'))
assert.equal(controls.preview(f.id).verified,false)
assert.throws(()=>controls.confirm(f.id,{isTrusted:false,type:'click'}))
assert.ok(!applied)
state.frame++
assert.throws(()=>controls.confirm(f.id,{isTrusted:true,type:'click'}))
assert.ok(!applied)
assert.ok(run('safety.report').stale)
controls.clear()
const r2=run('safety.audit')
const id=r2.findings.find(f=>f.proposal).id
controls.preview(id)
controls.confirm(id,{isTrusted:true,type:'click'})
assert.equal(applied.parent,doc.root)
assert.ok(applied.userData.safetyDraft.panels>0)
assert.equal(view.safetyPreview,null)
assert.ok(run('safety.report').stale)
assert.throws(()=>run('safety.apply'))
ui.reset()
assert.throws(()=>run('safety.report'))
console.log('Seguridad • 9 perfiles, revisión aislada, vista previa, rechazo de órdenes automáticas y de informe obsoleto OK')
