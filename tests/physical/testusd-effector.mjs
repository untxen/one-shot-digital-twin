import './node-effector.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {strToU8,unzipSync} from 'fflate'
import {Box3} from 'three'
import tools from '../../assets/nvidia/effectors/index.json' with {type:'json'}
import {loadUSDTool,cloneUSDTool,releaseUSDTool} from '../../src/physical/usd-effector.js'

// Independent reference counts from pxr Usd.PrimRange.Stage with instance
// proxies enabled. Triangles = sum(faceVertexCount - 2) over authored meshes.
const originals={
 'hand-e':[22,55410,3],'2f-85':[11,85986,9],'2f-140':[11,84888,13],
 'egk-25':[38,30306,3],'egu-50':[38,44276,3],'ezu-35':[29,31666,4],
 'inspire-rh56':[70,771932,35],'ability-left-large':[23,63384,11],
 'ability-left-small':[23,63040,11],'ability-right-large':[23,63370,11],
 'ability-right-small':[23,63040,11],allegro:[36,78256,18],
 'svh-left':[56,40910,32],'svh-right':[56,40910,32]
}
function inspect(root){
 const paths=new Map(),materials=new Map(),joints=[]
 let meshes=0,triangles=0
 root.traverse(o=>{
  if(o===root)return
  const {path,joint}=o.userData
  assert.equal(path,(o.parent===root?'':o.parent.userData.path)+'/'+o.name)
  assert.ok(!paths.has(path))
  paths.set(path,o)
  if(joint)joints.push(joint)
  if(!o.isMesh)return
  meshes++
  triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3
  for(const mat of [o.material].flat())materials.set(mat.name,mat)
 })
 for(const j of joints){
  if(j.body0)assert.ok(paths.has(j.body0),j.body0)
  if(j.body1)assert.ok(paths.has(j.body1),j.body1)
  assert.equal(j.type,j.jointType)
 }
 return {paths,materials,counts:[meshes,triangles,joints.length]}
}

test('Non-isolated browser and altered ZIP fail explicitly without populating the cache',async t=>{
 globalThis.crossOriginIsolated=false
 try{await assert.rejects(loadUSDTool('hand-e'),/OpenUSD/)}finally{globalThis.crossOriginIsolated=true}
 t.mock.method(globalThis,'fetch',async()=>new Response('wrong package'))
 await assert.rejects(loadUSDTool('hand-e'),/SHA-256/)
 assert.throws(()=>cloneUSDTool('hand-e'))
})

test('Original Hand-E poses, material instances, joint frames and independent mounts',async t=>{
 const request=t.mock.method(globalThis,'fetch')
 await Promise.all([loadUSDTool('hand-e'),loadUSDTool('hand-e')])
 assert.equal(request.mock.callCount(),1)
 const a=cloneUSDTool('hand-e'),b=cloneUSDTool('hand-e')
 const {materials}=inspect(a)
 assert.equal(materials.size,5)
 assert.ok(Math.abs(materials.get('Nobel').color.r-.7019608)<1e-6)
 const base=a.getObjectByName('base_link')
 assert.deepEqual(base.position.toArray(),[0,0,.15])
 const joint=a.getObjectByName('Slider_1').userData.joint
 assert.equal(joint.type,'prismatic')
 assert.equal(joint.body1,'/RobotIq_Hand_E_base/left_gripper')
 assert.ok(Math.abs(joint.upperLimit-.025)<1e-6)
 assert.equal(joint.localRot0[1],1)
 const mesh=a.getObjectByProperty('isMesh',true)
 assert.equal(mesh.geometry,b.getObjectByProperty('isMesh',true).geometry)
 const bounds=new Box3().setFromObject(a,true)
 assert.ok(Math.abs(bounds.max.x-.0375)<1e-7)
 assert.ok(Math.abs(bounds.min.y+.091)<1e-7)
 base.position.x=.5
 assert.equal(b.getObjectByName('base_link').position.x,0)
 releaseUSDTool(a);releaseUSDTool(a)
 assert.equal(b.getObjectByName('base_link').position.x,0)
 releaseUSDTool(b)
})

for(const [id,expected] of Object.entries(originals)){
 const entry=tools[id]
 // The SVH source packages are streamed at runtime. An optional offline
 // mirror can be supplied for full release validation, never fetched here.
 if(entry.remote&&!process.env.EASYTWIN_REMOTE_ZIPS)continue
 test('Original NVIDIA SimReady hierarchy and topology · '+id,async()=>{
  await loadUSDTool(id,async()=>{
   const bytes=await readFile(process.env.EASYTWIN_REMOTE_ZIPS+'/'+id+'.zip')
   return {path:entry.root,files:unzipSync(bytes)}
  })
  const model=cloneUSDTool(id)
  assert.equal(model.userData.upAxis,'Z')
  assert.equal(model.userData.metersPerUnit,1)
  assert.deepEqual(model.scale.toArray(),[1,1,1])
  assert.deepEqual(model.quaternion.toArray(),[0,0,0,1])
  const {counts,paths}=inspect(model)
  assert.deepEqual(counts,expected)
  assert.ok(paths.has(model.userData.defaultPrim))
  releaseUSDTool(model)
 })
}

test('Live catalog · authored units, shader interface inputs, local transforms and retry',async()=>{
 const id='external-tool'
 const path='catalog/tool.usda'
 const files={[path]:strToU8(`#usda 1.0
(
    defaultPrim = "Tool"
    metersPerUnit = 0.01
    upAxis = "Y"
)
def Xform "Tool" {
    double3 xformOp:translate = (0, 3, 0)
    uniform token[] xformOpOrder = ["xformOp:translate"]
    def Material "Case" {
        color3f inputs:bodyColor = (0.25, 0.5, 0.75)
        token outputs:surface.connect = </Tool/Case/PBR.outputs:surface>
        def Shader "PBR" {
            uniform token info:id = "UsdPreviewSurface"
            color3f inputs:diffuseColor.connect = </Tool/Case.inputs:bodyColor>
            token outputs:surface
        }
    }
    def Mesh "Pad" (
        prepend apiSchemas = ["MaterialBindingAPI"]
    ) {
        point3f[] points = [(0,0,0), (10,0,0), (0,10,0)]
        int[] faceVertexCounts = [3]
        int[] faceVertexIndices = [0,1,2]
        rel material:binding = </Tool/Case>
    }
    def Cube "CollisionGuide" {
        uniform token purpose = "guide"
        double size = 0.1
    }
}`)}
 await assert.rejects(loadUSDTool(id,async()=>{throw Error('offline')}),/offline/)
 await loadUSDTool(id,async()=>({path,files}))
 const root=cloneUSDTool(id)
 assert.equal(root.userData.upAxis,'Y')
 assert.deepEqual(root.scale.toArray(),[.01,.01,.01])
 assert.deepEqual(root.getObjectByName('Tool').position.toArray(),[0,3,0])
 assert.deepEqual(root.getObjectByName('Pad').material.color.toArray(),[.25,.5,.75])
 assert.equal(root.getObjectByName('CollisionGuide').visible,false)
 assert.equal(new Box3().setFromObject(root,true).max.y,.13)
 releaseUSDTool(root)
})
