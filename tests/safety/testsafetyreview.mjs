import assert from 'node:assert/strict'
import * as T from 'three'
import {assembly} from '../../src/robots/robot.js'
import {createSafetyReview,safetyPrompt} from '../../src/safety/safety-review.js'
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
await controls.ask()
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
