import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,OrthographicCamera,PerspectiveCamera,Scene} from 'three'
import {buildPlant,views} from '../../src/factory/factory.js'
import {createDomes} from '../../src/robots/reach-dome.js'
import {assembly,group} from '../../src/robots/robot.js'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b)
function index(doc){
 const map=new Map()
 doc.root.traverse(o=>map.set(o.uuid,o))
 return map
}

// Record actual projected pixels without needing a GPU or a DOM dependency.
function viewer(doc,software=false){
 let count=0,xMin,xMax,yMin,yMax,texts=[],strokes=0,labels=[]
 const finite=(...p)=>assert.ok(p.every(Number.isFinite))
 const ctx={
  setTransform:finite,
  clearRect(){
   count++;texts=[];strokes=0
   xMin=yMin=Infinity;xMax=yMax=-Infinity
  },
  beginPath(){},closePath(){},fill(){},stroke(){strokes++},setLineDash(){},
  lineTo(x,y){
   finite(x,y)
   if(strokes)return
   xMin=Math.min(xMin,x);xMax=Math.max(xMax,x)
   yMin=Math.min(yMin,y);yMax=Math.max(yMax,y)
  },
  moveTo:finite,arc:finite,roundRect:finite,fillRect:finite,
  createLinearGradient(...args){finite(...args);return {addColorStop(){}}},
  measureText:t=>({width:t.length*6}),
  fillText(t,...args){finite(...args);texts.push(t)}
 }
 const owner={defaultView:{devicePixelRatio:2},createElement(tag){
  assert.equal(tag,'canvas')
  return {style:{},getContext:k=>k==='2d'?ctx:null,setAttribute(k,v){
   if(k==='aria-label')labels.push(v)
  },remove(){this.parentElement?.children.delete(this);this.parentElement=null}}
 }}
 const parent=()=>({children:new Set(),insertBefore(o){
  o.remove()
  this.children.add(o);o.parentElement=this
 }})
 const hud=parent()
 const host={...parent(),ownerDocument:owner,clientWidth:960,clientHeight:640,querySelector:k=>k==='#walkHud'?hud:null}
 const scene=new Scene()
 scene.add(doc.root)
 const view={host,software,scene,camera:new PerspectiveCamera(38,1.5,.04,300),renderer:{domElement:{}},invalidate(){}}
 const current={doc,map:index(doc)}
 const domes=createDomes({view,current:()=>current})
 function aim([,eye,at,fov]){
  const c=view.camera
  c.position.fromArray(eye);c.up.set(0,0,1);c.lookAt(...at);c.fov=fov;c.updateProjectionMatrix()
 }
 function read(){return {count,xMin,xMax,yMin,yMax,texts,strokes,label:labels.at(-1),canvas:[...host.children][0]}}
 return {domes,view,host,hud,current,read,aim}
}
const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
const {domes,view,host,hud,current,read,aim}=viewer(doc)
const before=JSON.stringify(doc.root.children.map(o=>o.uuid))
const initial=domes.list()
assert.equal(initial.length,5)
assert.ok(initial.every(r=>!r.enabled&&r.center.length===3&&r.reach>0))
const r02=initial.find(r=>r.name.startsWith('R02'))
close(r02.reach,2.433)
close(initial.find(r=>r.name.includes('Syncro')).reach,1.49)
const robot=current.map.get(r02.id),part=robot.getObjectByName('J4_link').children[0]
const originalParent=part.parent,originalRaycast=part.raycast
assert.equal(domes.forObject(part).id,r02.id)
assert.equal(domes.forObject(doc.root),null)
assert.throws(()=>domes.set({id:doc.root.uuid,enabled:true}),/robot/)
assert.throws(()=>domes.set({all:true,enabled:1}))
assert.equal(host.children.size,0)
aim(views[3])
let records=domes.set({id:part.uuid,enabled:true})
assert.deepEqual(records.filter(r=>r.enabled).map(r=>r.id),[r02.id])
assert.equal(read().texts[0],'R02')
assert.equal(read().texts[1],'R 2,433 m')
assert.match(read().label,/Alcance geométrico/)
assert.match(read().canvas.style.cssText,/pointer-events:none/)
assert.ok(read().strokes>=6)
assert.equal(host.children.size,1)
const once=read().count
for(let i=0;i<60;i++)domes.update()
assert.equal(read().count,once)
robot.position.y+=1.25
domes.update()
assert.equal(read().count,once+1)
close(domes.forObject(part).center[1],r02.center[1]+1.25)
robot.position.y-=1.25
robot.visible=false
domes.update()
assert.equal(read().strokes,0)
robot.visible=true
domes.refresh()
assert.ok(domes.forObject(robot).enabled)
assert.equal(read().texts[0],'R02')
view.walkRoot=new Group()
domes.update()
assert.equal(hud.children.size,1)
assert.equal(host.children.size,0)
view.walkRoot=null
aim(views[0])
assert.ok(domes.set({all:true,enabled:true}).every(r=>r.enabled))
assert.equal(new Set(read().texts.filter(t=>!t.startsWith('R '))).size,5)
assert.equal(hud.children.size,0)
assert.equal(host.children.size,1)
assert.equal(view.scene.children.length,1)
assert.equal(part.parent,originalParent)
assert.equal(part.raycast,originalRaycast)
assert.equal(JSON.stringify(doc.root.children.map(o=>o.uuid)),before)
assert.equal(index(doc).size,current.map.size)
assert.ok(domes.set({all:true,enabled:false}).every(r=>!r.enabled))
assert.equal(host.children.size,0)
domes.set({id:r02.id})
assert.equal(domes.forObject(part).enabled,true)
domes.reset()
assert.equal(host.children.size,0)
current.doc=assembly()
current.map=index(current.doc)
assert.equal(domes.list().length,1)
assert.equal(domes.list()[0].enabled,false)

// A 100 cm generic arm in a Y-up document. In a 640-pixel square with a
// 400 cm orthographic extent its diameter must be 320 px in both views.
{
 const root=new Group(),arm=group('Manipulador',root)
 arm.userData.articulation=true
 const base=group('base',arm),a=group('brazo',arm,[0,20,0]),b=group('mano',arm,[0,100,0])
 group('tcp',b,[0,20,0])
 for(const [from,to] of [[base,a],[a,b]]){
  const joint=group('articulacion',arm)
  joint.userData.joint={a:from.uuid,b:to.uuid,type:'revolute',pos0:to.position.clone().sub(from.position).toArray(),pos1:[0,0,0]}
 }
 const {domes,view,host,read,current}=viewer({root,axis:'Y',unit:.01},true)
 host.clientWidth=host.clientHeight=640
 const c=view.camera=new OrthographicCamera(-200,200,200,-200,.01,2000)
 c.position.set(0,20,500);c.lookAt(0,20,0)
 const r=domes.set({id:b.uuid,enabled:true})[0]
 close(r.reach,1)
 assert.deepEqual(r.center,[0,20,0])
 assert.match(read().label,/1,00 m/)
 close(read().xMax-read().xMin,320)
 close(read().yMax,352)
 c.position.set(0,520,0);c.up.set(0,0,-1);c.lookAt(0,20,0)
 domes.update()
 close(read().xMax-read().xMin,320)
 close(read().yMax-read().yMin,320)
 host.clientWidth=320
 domes.update()
 close(read().xMax-read().xMin,160)
 view.camera=new PerspectiveCamera(55,.5,.1,800)
 view.camera.position.set(0,30,0)
 view.camera.lookAt(0,30,-100)
 domes.update()
 assert.ok(read().strokes>0)
 view.camera.position.set(0,0,-400)
 view.camera.lookAt(0,0,-600)
 domes.update()
 assert.equal(read().strokes,0)
 root.remove(arm)
 current.map.clear()
 domes.refresh()
 assert.equal(host.children.size,0)
 assert.equal(domes.list().length,0)
}
console.log('Reach domes · 5 robots, nested mesh selection, pose, visibility, camera clipping, GPU/CPU overlays and Y-up cm OK')
