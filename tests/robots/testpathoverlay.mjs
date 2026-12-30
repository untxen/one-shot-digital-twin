import assert from 'node:assert/strict'
import {PerspectiveCamera,OrthographicCamera,Vector3} from 'three'
import {createPathOverlay} from '../../src/robots/path-overlay.js'

// Keep the real camera matrices, CSS pixel sizes and SVG attributes in Node.
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={}}
 setAttribute(k,v){this.attrs[k]=String(v)}
 append(child){child.parent=this;this.children.push(child)}
 after(child){this.parent.append(child)}
 remove(){this.parent.children.splice(this.parent.children.indexOf(this),1)}
 find(k,v){
  if(this.attrs[k]===String(v))return this
  for(const child of this.children){
   const found=child.find(k,v)
   if(found)return found
  }
 }
}
globalThis.document={createElementNS:(_,tag)=>new Element(tag)}
const host=new Element('div'),canvas=new Element('canvas')
host.append(canvas)
host.clientWidth=800;host.clientHeight=400
const view={host,renderer:{domElement:canvas},camera:new OrthographicCamera(-2,2,1,-1,.1,10)}
const picks=[]
const overlay=createPathOverlay(view,(index,event)=>picks.push([index,event]))
const handle=i=>host.find('data-waypoint',i),path=id=>host.find('data-path',id).attrs
const a=new Vector3(-1,0,-1),b=new Vector3(1,.5,-1)
overlay.update({points:[a,b],selected:0,samples:[a,b],actual:a,target:b})
assert.equal(handle(0).attrs.transform,'translate(200.00 200.00)')
assert.equal(handle(1).attrs.transform,'translate(600.00 100.00)')
assert.equal(handle(1).children.at(-1).textContent,'2')
assert.equal(path('route').d,'M200.00 200.00L600.00 100.00')
assert.match(path('direction').d,/^M.+L.+L/)
assert.equal(path('error').d,path('route').d)
assert.equal(path('tcp').transform,handle(0).attrs.transform)
let stopped=0,prevented=0
const event={button:0,preventDefault(){prevented++},stopPropagation(){stopped++}}
handle(1).onpointerdown(event)
handle(1).onpointerdown({...event,button:2})
handle(1).onclick(event)
assert.equal(stopped,3);assert.equal(prevented,3)
assert.deepEqual(picks,[[1,event]])

// The moving TCP does not replace the controls during a pointer drag.
const stable=handle(1)
overlay.update({actual:b})
assert.equal(handle(1),stable)
assert.equal(path('error').d,'')
assert.equal(path('tcp').transform,handle(1).attrs.transform)
host.clientWidth=600
view.camera.position.x=1
overlay.sync()
assert.equal(handle(1).attrs.transform,'translate(300.00 100.00)')
assert.equal(path('tcp').transform,handle(1).attrs.transform)

// A regularly spaced series can hide every direction arrow under a waypoint.
const row=[.4,1,1.6].map(x=>new Vector3(x,0,-1))
host.clientWidth=800
overlay.update({points:row,samples:row})
assert.match(path('direction').d,/^M.+L.+L/)

// A segment through the near plane should end *at* that plane, without a
// mirrored line continuing behind the eye. Offscreen endpoints can still
// have a visible connecting segment.
view.camera=new PerspectiveCamera(90,2,1,100)
const front=new Vector3(0,0,-2),behind=new Vector3(1,0,2)
overlay.update({points:[front,behind],samples:[front,behind],actual:null,target:null})
assert.equal(handle(1).attrs.display,'none')
assert.equal(path('route').d,'M400.00 200.00L450.00 200.00')
assert.equal(path('tcp').display,'none')
const sides=[new Vector3(-10,0,-1),new Vector3(10,0,-1)]
overlay.update({points:sides,samples:sides})
assert.match(path('route').d,/^M-?0\.00 200\.00L800\.00 200\.00$/)
overlay.update({points:[front,behind,front],samples:[front,behind,front],selected:2})
assert.equal(handle(0).attrs.display,'none')
assert.equal(handle(2).attrs.display,'inline')
assert.equal(path('route').d,'M400.00 200.00L450.00 200.00L400.00 200.00')
overlay.update({points:[],samples:[]})
assert.equal(handle(0),undefined)
assert.equal(path('route').d,'')
assert.equal(path('direction').d,'')
overlay.dispose()
overlay.sync()
assert.deepEqual(host.children,[canvas])
console.log('Robot path overlay · projection, frustum clipping, direction, TCP, picking and cleanup OK')
