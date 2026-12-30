import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Scene} from 'three'
import {Flow} from '../../src/automation/flows/flow-engine.js'
import {mountPandas} from '../../src/physical/panda-panel.js'
import {inspectStep} from '../../src/physical/step-details.js'

const graph={version:1,name:'Panda',nodes:[
 {id:'pose',command:'panda.observe',next:'photo'},
 {id:'photo',command:'panda.capture',as:'photo',next:'vision'},
 {id:'vision',command:'panda.analyze',params:{engine:'local',prompt:'Anillos'}}
]}

test('Panda · a paused flow cannot analyze another workcell’s cached photo',async t=>{
 const stage={root:new Group(),unit:1},objects=new Map(),calls=[]
 const [a,b]=['A','B'].map(name=>{
  const marker=new Group()
  marker.name=name;marker.userData.pandaCell={mode:'formas'}
  stage.root.add(marker);objects.set(marker.uuid,marker)
  return marker
 })
 let selection=b,serial=0
 const editor=mountPandas({
  view:{scene:new Scene(),invalidate(){}},doc:()=>stage,objects:()=>objects,selected:()=>selection,
  blocked:()=>false,notice:assert.fail,prepare(){},flow:{status:()=>({running:false})},
  async create(){
   const id=++serial
   return {root:new Group(),rev:1,dispose(){},clearPlan(){},async move(){},
    async photo(){return {id,revision:1,image:'photo-'+id}},
    async analyze(photo){
     calls.push(photo.id)
     return {targets:[],ids:[],answer:'Seen '+photo.id,marked:photo.image,model:'local'}
    }}
  }
 })
 t.after(()=>editor.reset())
 editor.refresh()
 const run=()=>new Flow(graph,(name,p,signal)=>editor.command(name.slice(6),p,signal))
 const cached=await editor.command('capture')
 assert.equal(cached.robot,'B')
 selection=a
 const first=run()
 await first.step()
 const photo=await first.step()
 assert.equal(photo.robot,'A')
 assert.notEqual(photo.id,cached.id)
 selection=b
 await assert.rejects(first.step(),/Ha cambiado el Panda/)
 assert.deepEqual(calls,[])
 first.stop()

 // A fresh run follows the new selection. Losing focus between steps does
 // not switch robots or invalidate the exposure.
 const second=run()
 await second.step()
 const shot=await second.step()
 selection=null
 const result=await second.step()
 assert.equal(result.robot,'B')
 assert.deepEqual(calls,[shot.id])
 assert.equal(inspectStep(result).image,inspectStep(shot).image)
 assert.equal(inspectStep(result).prompt,'Anillos')
 assert.equal(inspectStep(result).response,'Seen '+shot.id)
 assert.ok(Number.isFinite(inspectStep(result).elapsedMs))

 // Removing and restoring the same marker creates a new live camera.
 selection=a
 const third=run()
 await third.step()
 objects.delete(a.uuid);editor.refresh()
 objects.set(a.uuid,a);editor.refresh()
 await assert.rejects(third.step(),/Ha cambiado el Panda/)
})
