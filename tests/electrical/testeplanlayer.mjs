import assert from 'node:assert/strict'
import * as T from 'three'
import {makeWiring} from '../../src/electrical/eplan-layer.js'
import {collect} from '../../src/rendering/cpu.js'
import {collectGPU,gpuPlan} from '../../src/rendering/trace.js'
import {SoftwareViewer} from '../../src/rendering/software.js'

function setup(axis,unit){
 const root=new T.Group(),scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.01,5000)
 scene.add(root)
 const group=(parent,name)=>{
  const o=new T.Group()
  o.name=name;parent.add(o);return o
 }
 const left=group(root,'L'),right=group(root,'R')
 const a=group(left,'A'),b=group(right,'B')
 a.position.x=-1/unit;b.position.x=1/unit
 const c=group(left,'Panel'),d=group(right,'Panel')
 c.visible=false;d.userData.label='Cuadro alternativo'
 root.add(new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial()))
 const objects=new Map()
 root.traverse(o=>objects.set(o.uuid,o))
 const doc={root,axis,unit,ground:true,lighting:{shadows:false}}
 const lights=new T.Group(),key=new T.DirectionalLight(),fill=key.clone(),rim=key.clone()
 lights.add(key,fill,rim)
 camera.position.set(0,0,4/unit)
 const view={scene,camera,root,doc,lights,key,fill,rim,size:5/unit,grid:{visible:false},floor:new T.Group(),
  host:{clientHeight:480,clientWidth:480},renderer:{toneMappingExposure:1},lighting:{env:null,units:new Map()},
  tr:{enabled:true},focus(o){this.aim=new T.Box3().setFromObject(o)},draw(){scene.updateMatrixWorld(true)},invalidate(){this.dirty=true}}
 const wiring=makeWiring({doc,map:()=>objects,view})
 return {scene,doc,view,objects,left,a,b,c,d,wiring}
}
function end(mesh,first=true,detail=true){
 const p=mesh.geometry.attributes.position
 const n=detail?8:6,v=new T.Vector3(),start=first?0:p.count-n
 for(let i=0;i<n;i++)v.add(new T.Vector3().fromBufferAttribute(p,start+i))
 return v.divideScalar(n)
}
function inspect(mesh){
 const g=mesh.geometry,positions=g.attributes.position
 assert.ok(positions.array.every(Number.isFinite))
 assert.ok(g.attributes.normal.array.every(Number.isFinite))
 assert.ok(g.index.array.every(i=>i<positions.count))
 assert.equal(g.groups.reduce((n,r)=>n+r.count,0),g.index.count)
 assert.ok(g.groups.every((r,i)=>i===0||g.groups[i-1].start+g.groups[i-1].count===r.start))
 assert.ok(g.index.array.every((id,i,arr)=>i%3||id!==arr[i+1]&&id!==arr[i+2]&&arr[i+1]!==arr[i+2]))
}
for(const [axis,unit] of [['Y',.01],['Z',1]]){
 const {view,doc,a,b,c,d,left,objects,wiring}=setup(axis,unit)
 const initial=doc.root.children.slice(),cam=view.camera
 cam.layers.enable(2)
 const mask=cam.layers.mask
 const route=[[-1,0,0],[-1,1,1],[1,1,1],[1,0,0]]
 const row={source:'A',target:'B',id:'001',cable:'W01',description:'Máquina de té',sourceTerminal:'X1',color:'GN/YE',route}
 const others=[
  {...row,id:'002',sourceTerminal:'X2',description:'Motor',color:'BU'},
  {source:'A:U:2',target:'Panel',id:'003',cable:'W02',color:'BN'},
  {source:'Cuadro alternativo',target:'/L/Panel',id:'004',color:'#abcdef'}
 ]
 const first=wiring.load([row,...others])
 assert.deepEqual(first.rows.map(r=>r.visible),[true,true,false,true])
 assert.equal(first.rows[0].sourceKey,'A:X1')
 assert.equal(first.rows[2].sourceId,a.uuid)
 assert.equal(first.rows[3].sourceId,d.uuid)
 assert.equal(first.rows[3].targetId,c.uuid)
 assert.equal(first.rows[3].displayColor,'#abcdef')
 assert.equal(first.rows[0].sourceOffset[0],0)
 assert.equal(view.wiringRoot.parent,view.scene)
 assert.deepEqual(doc.root.children,initial)
 first.rows[0].route[0][0]=200
 assert.equal(wiring.list().rows[0].route[0][0],-1)
 const only=wiring.filter({mode:'only',query:'maquina de te',cable:'W01'})
 assert.deepEqual(only.rows.map(r=>r.visible),[true,false,false,false])
 assert.equal(view.wiringOnly,true);assert.equal(view.tr.enabled,false)
 const mesh=view.wiringRoot.children[0]
 inspect(mesh)
 assert.equal(mesh.material.length,3)
 assert.ok(cam.layers.test(mesh.layers)&&!cam.layers.test(doc.root.layers))
 assert.equal(c.visible,false);assert.equal(doc.root.visible,true)
 assert.equal(view.wiringRoot.children.length,1)
 assert.ok(end(mesh).distanceTo(a.getWorldPosition(new T.Vector3()))<1e-4)
 assert.ok(end(mesh,false).distanceTo(b.getWorldPosition(new T.Vector3()))<1e-4)
 const p=mesh.geometry.attributes.position,version=p.version
 for(let i=0;i<100;i++)assert.equal(wiring.update(),false)
 assert.equal(p.version,version)
 left.position.y+=.32/unit
 a.rotation.z+=.5
 wiring.update()
 assert.equal(p.version,version+1)
 assert.equal(mesh.geometry.attributes.position,p)
 assert.ok(end(mesh).distanceTo(a.getWorldPosition(new T.Vector3()))<1e-4)
 wiring.focus('001')
 assert.ok(Math.abs(view.aim.max.z-1/unit)<.08/unit)
 assert.ok(Math.abs(view.aim.min.x+1/unit)<.08/unit)
 view.camera=new T.OrthographicCamera()
 wiring.update()
 assert.equal(cam.layers.mask,mask)
 assert.equal(view.camera.layers.mask,1<<29)
 const hidden=wiring.filter({mode:'scene'})
 assert.equal(view.camera.layers.mask,1);assert.equal(view.tr.enabled,true)
 assert.equal(hidden.rows[0].matches,true);assert.equal(hidden.rows[0].visible,false)
 const next=wiring.filter({mode:'both',id:'002'})
 assert.equal(next.query,'');assert.equal(next.cable,'')
 assert.equal(next.rows.filter(r=>r.visible).length,1)
 assert.throws(()=>wiring.bind('A:X2','Panel'))
 const linked=wiring.bind('A:X2',a.uuid,[.16,0,.03])
 assert.equal(linked.rows[0].sourceManual,false);assert.equal(linked.rows[1].sourceManual,true)
 const offset=a.localToWorld(new T.Vector3(.16,0,.03).divideScalar(unit))
 assert.ok(end(view.wiringRoot.children[0]).distanceTo(offset)<1e-4)
 assert.equal(wiring.bind('Panel','/R/Panel').rows[2].connected,true)
 const saved=wiring.save(),restored=setup(axis,unit)
 const state=restored.wiring.restore(JSON.parse(JSON.stringify(saved)))
 assert.equal(state.rows[1].sourceManual,true)
 assert.equal(state.rows[1].sourceId,restored.a.uuid)
 assert.equal(state.rows[2].targetId,restored.d.uuid)
 assert.equal(wiring.bind('A:X2','').rows[1].sourceManual,false)
 assert.equal(wiring.bind('Panel','').rows[2].connected,false)
 const prior=wiring.save()
 for(const err of [{version:2},{rows:[row,row]},{mode:'hide'},{anchors:[{id:'000'}]},{bindings:[{endpoint:'B',id:a.uuid,offset:[0,1]}]},
  {rows:[{...row,route:[[NaN,0,0],[1,2,3]]}]}]){
  assert.throws(()=>wiring.restore({...prior,...err}))
  assert.deepEqual(wiring.save(),prior)
 }
 assert.throws(()=>wiring.load(Array(2001).fill(row)))
 assert.throws(()=>wiring.filter({id:'missing'}))
 objects.delete(a.uuid);wiring.reindex()
 assert.equal(wiring.list().rows[1].connected,false)
 objects.set(a.uuid,a);wiring.reindex()
 assert.equal(wiring.list().rows[1].connected,true)
 wiring.filter({mode:'only'})
 wiring.dispose();restored.wiring.dispose()
 assert.equal(view.wiringRoot,undefined);assert.equal(view.wiringOnly,false)
 assert.equal(view.camera.layers.mask,1);assert.equal(view.tr.enabled,true)
 assert.equal(c.visible,false);assert.deepEqual(doc.root.children,initial)
}

// The isolation switch must also work in software rendering and in both
// off-line render paths. No previous grid, ground or object remains in shot.
{
 const {view,wiring}=setup('Y',1)
 wiring.load([{source:'A',target:'B',id:'L1',color:'RD'}])
 wiring.filter({mode:'only'})
 const mesh=view.wiringRoot.children[0]
 const cpu=collect(view),gpu=await collectGPU(view,gpuPlan(480,480))
 assert.equal(cpu.index.length,mesh.geometry.index.count)
 assert.equal(gpu.data.meshes.length,1)
 assert.equal(gpu.data.ground,null)
 const frame={data:new Uint8ClampedArray(200*200*4)}
 const ctx={clearRect(){},getImageData(){return frame},putImageData(){}}
 const renderer={view,domElement:{width:200,height:200},toneMappingExposure:1,ctx,cache:new WeakMap()}
 SoftwareViewer.prototype.render.call(renderer,view.scene,view.camera)
 const lit=frame.data.filter((x,i)=>i%4===3&&x>0).length
 assert.ok(lit>100&&lit<1500,lit+' pixels of cable expected')
 wiring.filter({mode:'both'})
 assert.ok(collect(view).index.length>cpu.index.length)
 wiring.filter({mode:'scene'})
 assert.equal((await collectGPU(view,gpuPlan(480,480))).data.meshes.length,1)
 wiring.dispose()
}

// Dense routing uses a smaller cross section tessellation. Keep the striped
// core group and all 16-bit indices within each batch.
{
 const {view,wiring}=setup('Z',1)
 const route=Array.from({length:64},(_,i)=>[-1+2*i/63,.1*Math.cos(i/63),.1*Math.sin(i/63)])
 wiring.load(Array.from({length:228},(_,i)=>({source:'A',target:'B',id:String(i),color:'GNYE',route})))
 assert.ok(view.wiringRoot.children.length<10)
 for(const mesh of view.wiringRoot.children)inspect(mesh)
 wiring.dispose()
}
{
 const {view,wiring,a}=setup('Z',1)
 const active=new Set()
 view.host.append=pin=>active.add(pin)
 view.host.ownerDocument={createElement:()=>({
  style:{},append(...children){this.children=children},remove(){active.delete(this)}
 })}
 wiring.load([{source:'A',sourceTerminal:'X5:2',target:'B',id:'17'}])
 wiring.filter({mode:'only',id:'17'})
 assert.equal(active.size,2)
 const [pin]=active,initial=pin.style.transform
 assert.equal(pin.children[0].children[1].textContent,'A:X5:2')
 a.position.y=.2;wiring.update();assert.notEqual(pin.style.transform,initial)
 a.position.z=5;wiring.update();assert.equal(pin.hidden,true)
 wiring.filter({mode:'both'})
 assert.equal(active.size,0)
 wiring.filter({mode:'only'})
 assert.equal(active.size,2)
 wiring.dispose();assert.equal(active.size,0)
}
console.log('EPLAN · terminals, motion, scene isolation, CPU/GPU, metre and centimetre units, JSON rollback, 14 592 routed points OK')
