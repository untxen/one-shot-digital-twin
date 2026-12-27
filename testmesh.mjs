import * as T from 'three'
import {geometryInfo,fromTriangles,editGeometry} from './src/mesh.js'
import {generate} from './src/write.js'
import {check} from './src/commands.js'
import assert from 'node:assert/strict'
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
