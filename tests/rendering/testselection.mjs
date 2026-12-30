import assert from 'node:assert/strict'
import * as T from 'three'
import {Selection,shadeSelection} from '../../src/rendering/selection.js'

const proxies=new WeakMap(),selection=new Selection(proxies)
const root=new T.Group(),cube=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0x4290c8}))
cube.geometry.deleteAttribute('normal')
const hidden=cube.clone()
hidden.visible=false
root.add(cube,hidden)
const anchor=new T.Group(),part=cube.clone()
selection.set([root,cube,anchor])
assert.deepEqual([...selection.labels.keys()],[cube])
proxies.set(anchor,part)
selection.sync()
assert.deepEqual([...selection.labels.keys()],[cube,part])
assert.notEqual(selection.labels.get(cube),selection.labels.get(part))
selection.build()
assert.equal(selection.mask.children[0].geometry,cube.geometry)
assert.notEqual(selection.mask.children[0].material,cube.material)
assert.equal(cube.parent,root)
assert.equal(cube.material.color.getHex(),0x4290c8)
proxies.delete(anchor)
selection.sync()
assert.equal(selection.labels.size,1)
assert.equal(selection.mask.children.length,0)
const group=new T.Group()
for(let i=0;i<2000;i++)group.add(cube.clone())
selection.set([group,cube])
assert.ok(selection.labels.size<=512)
assert.ok(selection.labels.has(cube))
selection.set([])
assert.equal(selection.labels.size,0)

// CPU mask uses the original z-buffer. Hidden geometry stays untouched and
// the orange inner line stays legible against either a light or dark canvas.
for(const background of [20,230]){
 const width=40,height=32,rgba=new Uint8ClampedArray(width*height*4).fill(background)
 const mask=new Uint8Array(width*height),depth=new Float64Array(mask.length).fill(Infinity)
 for(let x=10;x<30;x++)for(let y=8;y<24;y++){
  const i=x+y*width
  mask[i]=x<20?1:2
  depth[i]=.6
 }
 depth[8+width*16]=.2
 shadeSelection(rgba,mask,depth,width,height,1)
 const red=x=>rgba[4*(x+16*width)]
 assert.equal(red(5),background)
 assert.equal(red(6),25)
 assert.ok(red(7)>245)
 assert.equal(red(8),background)
 assert.ok(red(14)>background&&red(14)<245)
 assert.ok(red(19)>245&&red(20)>245)
}
console.log('Viewport selection · bounds, proxies, depth, dual contour and unchanged materials OK')
