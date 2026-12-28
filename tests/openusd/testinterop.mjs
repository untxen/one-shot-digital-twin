import './node-usd.mjs'
import assert from 'node:assert/strict'
import {strFromU8,strToU8,unzipSync} from 'fflate'
import {makeRobot} from '../../src/robots/kinematics.js'
import {projectArchive} from '../../src/openusd/stage-archive.js'
import {pointSampleParts} from '../../src/scene/animation.js'
const {processUSD}=await import('../../src/openusd/usd-worker.js')
const {nativeScene,writeStage,filesFor}=await import('../../src/openusd/io.js')

// Exercise the streamed writer across several compression boundaries. The
// UTF-8 bytes must match a single write even for non-ASCII names and keys.
{
 const pts=new Float32Array([0,.125,-.5,1.5,2,3])
 const clip=Array.from({length:18000},(_,frame)=>({frame,points:pts}))
 const head='#usda 1.0\n# Línea y depósito · 水\n'
 function* parts(){yield '';yield head;yield* pointSampleParts(clip);yield '\n'}
 const chunks=[...parts()]
 assert.ok(chunks.length>10)
 assert.ok(Math.max(...chunks.map(s=>s.length))<52000)
 const body=clip.map(({frame})=>'    '+frame+': [(0,0.125,-0.5),(1.5,2,3)],').join('\n')
 const expected=head+'point3f[] points.timeSamples = {\n'+body+'\n}\n'
 const sidecar=strToU8('créditos')
 const unpacked=unzipSync(await projectArchive('Stage.usda',parts(),{'capas/README.txt':sidecar}))
 assert.equal(strFromU8(unpacked['Stage.usda']),expected)
 assert.deepEqual(unpacked['capas/README.txt'],sidecar)
 function* broken(){yield 'a'.repeat(320000);throw Error('test failed stream')}
 await assert.rejects(projectArchive('Stage.usda',broken(),{}),/test failed stream/)
}

// A self-contained, Z-up articulated cell. The minimal MDL sidecar is an
// opaque resource to this test. No external renderer, assets or server.
const tetra=`point3f[] points = [(0,0,0), (.1,0,0), (0,.1,0), (0,0,.2)]
        int[] faceVertexCounts = [3,3,3,3]
        int[] faceVertexIndices = [0,2,1, 0,1,3, 0,3,2, 1,2,3]
        uniform token subdivisionScheme = "none"`
const robot=`#usda 1.0
(
    defaultPrim = "Robot"
    upAxis = "Z"
    metersPerUnit = 1
    timeCodesPerSecond = 24
    framesPerSecond = 30
    startTimeCode = 0
    endTimeCode = 48
    customLayerData = {
        string workOrder = "LOT-2049"
    }
)
def Xform "Robot" (
    prepend apiSchemas = ["PhysicsArticulationRootAPI", "PhysxArticulationAPI", "FactoryCalibrationAPI"]
    customData = {
        string serial = "BX-017"
        dictionary factory = { int revision = 7 }
    }
)
{
    bool physxArticulation:enabledSelfCollisions = false
    int physxArticulation:solverPositionIterationCount = 12
    custom string factory:station = "Weld A"
    custom rel factory:tcp = </Robot/Tool/TCP>
    def Xform "Base" (prepend apiSchemas = ["PhysicsRigidBodyAPI", "PhysicsMassAPI"])
    {
        float physics:mass = 12
    }
    def PhysicsFixedJoint "Mount"
    {
        rel physics:body1 = </Robot/Base>
    }
    def Xform "Arm" (
        prepend apiSchemas = ["PhysicsRigidBodyAPI", "PhysicsMassAPI", "PhysxRigidBodyAPI", "PhysicsFilteredPairsAPI"]
    )
    {
        double3 xformOp:translate = (0,0,.4)
        uniform token[] xformOpOrder = ["xformOp:translate"]
        float physics:mass = 3
        point3f physics:centerOfMass = (.01,.02,.08)
        float3 physics:diagonalInertia = (.04,.03,.02)
        quatf physics:principalAxes = (1,0,0,0)
        bool physxRigidBody:enableCCD = true
        float physxRigidBody:angularDamping = .0625
        rel physics:filteredPairs = </Robot/Base>
        def Mesh "visual" (prepend apiSchemas = ["MaterialBindingAPI"])
        {
            ${tetra}
            rel material:binding = </Robot/Looks/Steel>
        }
        def Mesh "collision" (
            prepend apiSchemas = ["PhysicsCollisionAPI", "PhysicsMeshCollisionAPI", "MaterialBindingAPI", "PhysxCollisionAPI", "PhysxConvexDecompositionCollisionAPI"]
        )
        {
            ${tetra}
            uniform token purpose = "guide"
            bool physics:collisionEnabled = true
            token physics:approximation = "convexDecomposition"
            float physxCollision:contactOffset = .004
            float physxCollision:restOffset = .001
            int physxConvexDecompositionCollision:hullVertexLimit = 32
            rel material:binding:physics = </Robot/Looks/Contact>
        }
        def Mesh "spare" (prepend apiSchemas = ["PhysicsCollisionAPI", "PhysicsMeshCollisionAPI"])
        {
            ${tetra}
            bool physics:collisionEnabled = false
            token physics:approximation = "convexHull"
        }
    }
    def Xform "Tool" (prepend apiSchemas = ["PhysicsRigidBodyAPI", "PhysicsMassAPI"])
    {
        double3 xformOp:translate = (0,0,.6)
        uniform token[] xformOpOrder = ["xformOp:translate"]
        float physics:mass = .25
        def Xform "TCP" {}
    }
    def PhysicsRevoluteJoint "J1" (
        prepend apiSchemas = ["PhysicsDriveAPI:angular", "PhysxJointAPI"]
    )
    {
        rel physics:body0 = </Robot/Base>
        rel physics:body1 = </Robot/Arm>
        point3f physics:localPos0 = (0,0,.4)
        point3f physics:localPos1 = (0,0,0)
        quatf physics:localRot0 = (.70710678,.70710678,0,0)
        quatf physics:localRot1 = (.70710678,.70710678,0,0)
        uniform token physics:axis = "Z"
        float physics:lowerLimit = -110
        float physics:upperLimit = 125
        float physics:breakForce = 170
        float physics:breakTorque = 31
        bool physics:collisionEnabled = false
        bool physics:jointEnabled = true
        bool physics:excludeFromArticulation = false
        uniform token drive:angular:physics:type = "acceleration"
        float drive:angular:physics:targetPosition = 12
        float drive:angular:physics:targetVelocity = 3
        float drive:angular:physics:stiffness = 0
        float drive:angular:physics:damping = 0
        float drive:angular:physics:maxForce = 18
        float physxJoint:armature = .125
        float physxJoint:jointFriction = .25
        custom token factory:encoder = "Absolute"
    }
    def PhysicsPrismaticJoint "J2" (prepend apiSchemas = ["PhysicsDriveAPI:linear"])
    {
        rel physics:body0 = </Robot/Arm>
        rel physics:body1 = </Robot/Tool>
        point3f physics:localPos0 = (0,0,.2)
        uniform token physics:axis = "X"
        float physics:lowerLimit = 0
        float physics:upperLimit = .05
        float drive:linear:physics:targetPosition = .012
        float drive:linear:physics:stiffness = 1500
        float drive:linear:physics:damping = 10
    }
    def Scope "Looks"
    {
        def Material "Contact" (prepend apiSchemas = ["PhysicsMaterialAPI", "PhysxMaterialAPI"])
        {
            float physics:staticFriction = .8
            float physics:dynamicFriction = .45
            float physics:restitution = .15
            token physxMaterial:frictionCombineMode = "max"
        }
        def Material "Steel"
        {
            token outputs:mdl:surface.connect = </Robot/Looks/Steel/Shader.outputs:out>
            def Shader "Shader"
            {
                uniform token info:implementationSource = "sourceAsset"
                uniform asset info:mdl:sourceAsset = @./looks/Steel.mdl@
                uniform token info:mdl:sourceAsset:subIdentifier = "Steel"
                color3f inputs:tint = (.48,.54,.67)
                token outputs:out
            }
        }
    }
}
`
const path='Isaac/Robot.usda',mdl='Isaac/looks/Steel.mdl'
const source={path,files:{[path]:strToU8(robot),[mdl]:strToU8('mdl 1.7; export material Steel(color tint = color(1.0)) = material();\n')}}

// Check the composed stage, not just the unmodified sublayer. An authored
// override may mask data even when the original file is byte-identical.
function verifyAttributes(text){
 for(const prop of [
  'defaultPrim = "Robot"','metersPerUnit = 1','upAxis = "Z"',
  'timeCodesPerSecond = 24','startTimeCode = 0','endTimeCode = 48',
  '"PhysicsArticulationRootAPI"','"PhysxArticulationAPI"','"FactoryCalibrationAPI"',
  '"PhysxRigidBodyAPI"','"PhysxCollisionAPI"','"PhysxConvexDecompositionCollisionAPI"',
  '"PhysxMaterialAPI"','"PhysxJointAPI"',
  'string serial = "BX-017"','int revision = 7','factory:station = "Weld A"',
  'factory:tcp = </Robot/Tool/TCP>','factory:encoder = "Absolute"',
  'physxArticulation:solverPositionIterationCount = 12','physxArticulation:enabledSelfCollisions = 0',
  'physxRigidBody:enableCCD = 1','physxRigidBody:angularDamping = 0.0625',
  'physics:filteredPairs = </Robot/Base>','physxCollision:contactOffset = 0.004',
  'physxCollision:restOffset = 0.001','physxConvexDecompositionCollision:hullVertexLimit = 32',
  'physxMaterial:frictionCombineMode = "max"','physxJoint:armature = 0.125',
  'physxJoint:jointFriction = 0.25','material:binding = </Robot/Looks/Steel>',
  'outputs:mdl:surface.connect = </Robot/Looks/Steel/Shader.outputs:out>',
  'info:implementationSource = "sourceAsset"','info:mdl:sourceAsset:subIdentifier = "Steel"',
  'inputs:tint = (0.48, 0.54, 0.67)','physics:mass = 4.5','drive:angular:physics:targetPosition = -22'
 ])assert.ok(text.includes(prop),'Missing or changed USD field · '+prop)
 assert.match(text,/info:mdl:sourceAsset = @(?:\.\/)?Isaac\/looks\/Steel\.mdl@/)
}

const before=await processUSD(source)
function openRobot(){
 const doc=nativeScene(structuredClone(before),source)
 doc.source=source
 return doc
}
const doc=openRobot()
const map=new Map()
doc.root.traverse(o=>map.set(o.uuid,o))
const rig=makeRobot(doc,map)
assert.deepEqual(rig.axes.map(e=>e.j.type),['revolute','prismatic'])
assert.equal(rig.ends.length,1)
assert.ok(rig.axes[0].j.rot0[0]>.7&&rig.axes[0].j.rot0[3]>.7)
assert.equal(before.physics.colliders.length,2)
assert.equal(before.physics.articulationRoots[0].path,'/Robot')
assert.equal(before.physics.colliders.find(c=>c.name==='collision').approximation,'convexDecomposition')
assert.equal(before.physics.colliders.find(c=>c.name==='spare').enabled,false)
const arm=doc.root.getObjectByName('Arm'),j=doc.root.getObjectByName('J1')
assert.equal(arm.userData.body.mass,3)
assert.equal(j.userData.joint.target,12)
assert.equal(j.userData.joint.stiffness,0)
assert.equal(j.userData.joint.damping,0)
// The same changes and dirty flags used by the inspector.
arm.userData.body.mass=4.5
arm.userData.bodyEdit=true
j.userData.joint.target=-22
j.userData.jointEdit=true

const layer=await writeStage(doc,'layer')
const bytes=await writeStage(doc,'usdz'),files=unzipSync(bytes)
const entry=Object.keys(files)[0]
assert.equal(strFromU8(files[entry]),layer)
assert.match(layer,/subLayers\s*=\s*\[@\.\/Isaac\/Robot\.usda@\]/)
for(const name of [path,mdl])assert.deepEqual(files[name],source.files[name])
// customLayerData is per-layer metadata. It must remain on the original
// layer in the package, even when flattening cannot inherit it from there.
assert.match(strFromU8(files[path]),/string workOrder = "LOT-2049"/)
const edited={files:{...filesFor(doc),[entry]:strToU8(layer)},path:entry}
const text=await processUSD({...edited,op:'flat'})
verifyAttributes(text)
const crate=await processUSD({...edited,op:'binary'})
assert.equal(strFromU8(crate.subarray(0,8)),'PXR-USDC')
const binary={path:'Edited.usdc',files:{'Edited.usdc':crate,[mdl]:source.files[mdl]}}
const fromCrate=await processUSD({...binary,op:'flat'})
verifyAttributes(fromCrate)
const packed=await processUSD({files:{'Edited.usdz':bytes},path:'Edited.usdz'})
const reopened=await processUSD(binary)

// Kit opens the root layer of the extracted project. It needs both the
// original layer tree and its local MDL asset, at the same relative paths.
const isaac=unzipSync(await writeStage(doc,'isaac'))
for(const name of [path,mdl])assert.deepEqual(isaac[name],source.files[name])
const project={files:isaac,path:'EasyTwin.usda'}
assert.ok(isaac[project.path])
const kitStage=await processUSD(project)
const kitText=await processUSD({...project,op:'flat'})
verifyAttributes(kitText)
// A layer that already exists on Windows must not be overwritten.
const conflict=openRobot()
conflict.source={path,files:{...source.files,'easytwin.usda':strToU8('#usda 1.0\n')}}
const renamed=unzipSync(await writeStage(conflict,'isaac'))
assert.deepEqual(renamed['easytwin.usda'],conflict.source.files['easytwin.usda'])
assert.ok(renamed['EasyTwin_1.usda'])

// Apart from mass and angular position, the full physics records should be
// identical. In particular maxForce, velocity, zero gains, local frames,
// break limits, collision shape, material bindings and disabled proxies.
const expected=structuredClone({physics:before.physics,joints:before.joints})
expected.physics.rigidBodies.find(b=>b.name==='Arm').mass.mass=4.5
const J1=expected.joints.find(o=>o.name==='J1')
J1.drive.targetPosition=J1.drives.angular.targetPosition=-22
for(const [format,result] of [['USDZ',packed],['USDC',reopened],['Isaac project',kitStage]]){
 assert.deepEqual(result.physics.colliders,expected.physics.colliders,format+' · mass edit must not recreate mesh colliders')
 assert.deepEqual(result.physics,expected.physics,format+' · preserve mass properties, material and articulation')
 assert.deepEqual(result.joints,expected.joints,format+' · preserve joint frames, relationships and drive attributes')
}
for(const flattened of [text,fromCrate,kitText]){
 assert.match(flattened,/framesPerSecond = 30\b/)
 assert.ok(flattened.includes('material:binding:physics = </Robot/Looks/Contact>'))
}
// Changing one contact property only affects the active collision proxy.
// The disabled proxy and the visible surface must remain untouched.
for(const [key,value] of [['shape','ball'],['friction',.61]]){
 const changed=openRobot()
 const u=changed.root.getObjectByName('Arm').userData
 u.body[key]=value
 u.bodyEdit=true
 const path='Edit_'+key+'.usda'
 const stage={path,files:{...filesFor(changed),[path]:strToU8(await writeStage(changed,'layer'))}}
 const result=await processUSD(stage)
 const original=structuredClone(before.physics)
 const collider=original.colliders.find(c=>c.name==='collision')
 if(key==='shape')collider.approximation='boundingSphere'
 else{
  const [base]=original.materials
  const newPath=result.physics.colliders.find(c=>c.name==='collision').material
  assert.ok(newPath&&newPath!==base.path,'Do not mutate a shared contact material')
  collider.material=newPath
  original.materials.push({...base,path:newPath,name:newPath.split('/').pop(),
   staticFriction:Math.fround(value),dynamicFriction:Math.fround(value)})
  const composed=await processUSD({...stage,op:'flat'})
  assert.equal(composed.match(/physxMaterial:frictionCombineMode = "max"/g)?.length,2)
  assert.equal(composed.match(/"PhysxMaterialAPI"/g)?.length,2)
 }
 assert.deepEqual(result.physics,original,key+' · edit only the active collider')
 assert.deepEqual(result.joints,before.joints)
}
console.log('OpenUSD WASM · USDZ, USDC and Isaac project ZIP, two axes, isolated collider edits, PhysX, MDL and vendor metadata preserved')
process.exit(0)
