import * as T from 'three'
import {geometryInfo,fromTriangles,editGeometry} from '../../src/scene/mesh.js'
import {unzipSync} from 'fflate'
import {generate,packageUSD} from '../../src/openusd/write.js'
import {check} from '../../src/copilot/commands.js'
import assert from 'node:assert/strict'
const binary=Uint8Array.of(0,255,1,128,255,0,254,128)
assert.deepEqual(unzipSync(packageUSD('binary.usdc',binary,{}))['binary.usdc'],binary)
const spec={vertices:[[0,0,0],[1,0,0],[1,1,0],[0,1,0]],faces:[[0,1,2],[0,2,3]]}
check('mesh.create',spec)
const o=new T.Mesh(fromTriangles(spec),new T.MeshStandardMaterial()),before=o.geometry
o.geometry=editGeometry(o,'extrude',{face:0,distance:.5})
assert.equal(geometryInfo(o).faces,10)
assert.equal(o.geometry.boundingBox.max.z,.5)
assert.equal(before.boundingBox.max.z,0)
o.geometry=editGeometry(o,'move',{face:0,delta:[0,0,.25]})
assert.equal(o.geometry.boundingBox.max.z,.75)
assert.throws(()=>editGeometry(o,'move',{indices:[999],delta:[1,0,0]}))
const doc={root:new T.Group(),unit:1,axis:'Z',start:0,end:24,fps:24,gravity:9.81}
doc.root.add(o);o.name='Workpiece';o.userData.kind='Mesh'
assert.match(generate(doc),/faceVertexCounts = \[3, 3, 3, 3, 3, 3, 3, 3, 3, 3\]/)
console.log('Mesh creation, extrusion, vertex move and USD export OK')
