import * as T from 'three'
import {deformationSteps,pointSampleParts} from '../scene/animation.js'
import {configuration,isSoftMode} from '../physics/soft/config.js'
import {writeLight} from '../rendering/lighting.js'
import {previewMaps} from '../rendering/surfaces.js'
import {isaacBelt} from './isaac-belts.js'
import {zipSync,strToU8} from 'fflate'
import {isTool} from '../catalog/effectors.js'
import {writeObjectSettings} from './object-settings.js'
const num=n=>Number.isFinite(n)?Number(n.toPrecision(8)):0
const tuple=a=>'('+a.map(num).join(', ')+')'
const str=s=>JSON.stringify(s)
const quat=a=>tuple([a[3],a[0],a[1],a[2]])
const id=s=>(s||'Objeto').replace(/[^\p{L}\d_]/gu,'_').replace(/^\d/,'_$&')
function mat4(v){
 const a=v.elements,out=[]
 for(let i=0;i<16;i+=4)out.push(tuple(a.slice(i,i+4)))
 return '('+out.join(', ')+')'
}
function attr(name,a){
 const parts=[]
 for(let i=0;i<a.count;i++)parts.push(a.itemSize===2?tuple([a.getX(i),a.getY(i)]):tuple([a.getX(i),a.getY(i),a.getZ(i)]))
 return name+' = ['+parts.join(', ')+']'
}
function mesh(g,clip){
 const index=g.index?g.index.array:null,v=g.attributes.position
 const len=index?.length||v.count
 if(len%3)throw Error('La malla no está triangulada.')
 const parts=[attr('point3f[] points',v),'int[] faceVertexCounts = ['+Array(len/3).fill(3).join(', ')+']','int[] faceVertexIndices = ['+(index||Array.from({length:len},(_,i)=>i)).join(', ')+']','uniform token subdivisionScheme = "none"','uniform bool doubleSided = true']
 if(clip?.length)parts.push(pointSampleParts(clip))
 else if(g.attributes.normal)parts.push(attr('normal3f[] normals',g.attributes.normal)+' (\n    interpolation = "vertex"\n)')
 if(g.attributes.uv)parts.push(attr('texCoord2f[] primvars:st',g.attributes.uv)+' (\n    interpolation = "vertex"\n)')
 return parts
}
function driveAxis(j){
 if(j?.drive)return {prismatic:'linear',revolute:'angular'}[j.type]
}
function jointFields(j,paths){
 const out=[]
 for(const [i,n] of ['a','b'].entries()){
  if(paths.has(j[n]))out.push('rel physics:body'+i+' = <'+paths.get(j[n])+'>')
  else out.push('rel physics:body'+i+' = None')
  out.push('point3f physics:localPos'+i+' = '+tuple(j['pos'+i]||[0,0,0]),'quatf physics:localRot'+i+' = '+quat(j['rot'+i]||[0,0,0,1]))
 }
 out.push('bool physics:jointEnabled = '+!!j.enabled,'bool physics:collisionEnabled = '+!!j.contact)
 if(['prismatic','revolute'].includes(j.type)){
  out.push('uniform token physics:axis = '+str(j.axis),'float physics:lowerLimit = '+num(j.min),'float physics:upperLimit = '+num(j.max))
  const axis=driveAxis(j)
  if(axis){
   const drive='drive:'+axis+':physics:'
   if(j.driveType)out.push('uniform token '+drive+'type = '+str(j.driveType))
   const values={targetPosition:j.target??0,stiffness:j.stiffness??2400,damping:j.damping??110,targetVelocity:j.targetVelocity,maxForce:j.maxForce}
   for(const [name,value] of Object.entries(values))if(Number.isFinite(value))out.push('float '+drive+name+' = '+num(value))
  }
 }
 return out
}
// The stage reads these fields from its root layer, not from subLayers.
// In particular a preview timeline may extend a source with no authored end.
function stageHeader(doc,overlay,defaultPrim,credits){
 const source=overlay&&doc.source,metadata=source&&doc.stageMetadata
 const fields={defaultPrim,metersPerUnit:doc.unit,upAxis:doc.axis,startTimeCode:doc.start,endTimeCode:doc.end,timeCodesPerSecond:doc.fps,framesPerSecond:doc.fps}
 if(metadata){
  const keys={defaultPrim:'dp',metersPerUnit:'unit',upAxis:'axis',startTimeCode:'start',endTimeCode:'end',timeCodesPerSecond:'fps',framesPerSecond:'fps'}
  for(const [field,key] of Object.entries(keys)){
   if(doc.stageInitial&&doc.stageInitial[key]!==doc[key])continue
   if(field==='defaultPrim'&&doc.removed?.includes('/'+metadata.defaultPrim))continue
   fields[field]=metadata[field]
  }
 }
 let out='#usda 1.0\n(\n'
 if(credits)out+='    doc = """'+credits.replaceAll('\\','\\\\').replaceAll('"""','\\"\\"\\"').trimEnd()+'\n"""\n'
 for(const [key,value] of Object.entries(fields)){
  if(typeof value==='string'&&(key==='defaultPrim'||key==='upAxis'))out+='    '+key+' = '+str(value)+'\n'
  else if(Number.isFinite(value))out+='    '+key+' = '+value+'\n'
 }
 if(source)out+='    subLayers = [@./'+source.path+'@]\n'
 return out+')\n\n'
}
function keyMatrix(k){
 return new T.Matrix4().compose(new T.Vector3(...k.p),new T.Quaternion(...k.q),new T.Vector3(...k.s))
}
// Nova Cola's arms store sibling links with synchronized transforms. Measure
// the relative twist between their two joint frames, in USD angular degrees.
// The unwrapped angle is independent of the quaternion hemisphere.
function angularTargets(a,b,j){
 const qa=new T.Quaternion(),qb=new T.Quaternion()
 const localA=new T.Quaternion(...(j.rot0||[0,0,0,1])),localB=new T.Quaternion(...(j.rot1||[0,0,0,1]))
 const axis=j.axis.toLowerCase(),targets=[]
 let previous=0
 for(const [i,key] of b.userData.keys.entries()){
  const parent=a.userData.keys?.[i]
  if(a.userData.keys?.length&&parent?.frame!==key.frame)return
  if(parent)qa.fromArray(parent.q)
  else qa.copy(a.quaternion)
  const relative=qa.multiply(localA).invert().multiply(qb.fromArray(key.q).multiply(localB)).normalize()
  const angle=T.MathUtils.radToDeg(2*Math.atan2(relative[axis],relative.w))
  previous=angle+360*Math.round((previous-angle)/360)
  if(!Number.isFinite(previous)||previous<j.min-1e-4||previous>j.max+1e-4)return
  targets.push({frame:key.frame,value:num(Math.abs(previous)<1e-9?0:previous)})
 }
 return targets
}
function dynamicArms(root){
 const overrides=new Map()
 root.traverse(arm=>{
  if(!arm.userData.articulation||arm.userData.orig)return
  const links=new Map(arm.children.filter(o=>o.userData.body&&!o.userData.orig).map(o=>[o.uuid,o]))
  const axes=[]
  arm.traverse(o=>{if(o.userData.joint&&!o.userData.orig)axes.push(o)})
  const pending=new Map(),moving=new Set()
  for(const o of axes){
   const j=o.userData.joint,a=links.get(j.a),b=links.get(j.b)
   if(!j.enabled||driveAxis(j)!=='angular'||!a||!b?.userData.keys?.length)return
   const samples=angularTargets(a,b,j)
   if(!samples)return
   pending.set(o,{joint:{...j,target:samples[0].value},samples})
   moving.add(b)
  }
  // Convert the entire arm or leave the original keyframed assembly intact.
  if(!axes.length||moving.size!==axes.length||links.size!==axes.length+1)return
  const base=[...links.values()].find(o=>!moving.has(o))
  overrides.set(arm,{base})
  for(const [o,data] of pending)overrides.set(o,data)
  for(const o of links.values()){
   overrides.set(o,{body:{...o.userData.body,mode:'dynamic',shape:'hull'},first:o.userData.keys?.[0]})
  }
 })
 return overrides
}
// A fixed-base articulation has a dynamic root link tied to the world.
// Match the authored stage transforms, excluding the viewer's root transform.
function worldAnchor(base,root,first){
 const world=new T.Matrix4(),local=new T.Matrix4()
 for(let o=base;o&&o!==root;o=o.parent){
  world.premultiply(o===base&&first?keyMatrix(first):local.compose(o.position,o.quaternion,o.scale))
 }
 const p=new T.Vector3(),q=new T.Quaternion()
 world.decompose(p,q,new T.Vector3())
 return {type:'fixed',enabled:true,b:base.uuid,pos0:p.toArray(),rot0:q.normalize().toArray()}
}
// Trim and stamped markings may be planar. Keep those meshes visible but
// exclude them from convex cooking, which needs four non-coplanar points.
function hasVolume(g){
 const p=g.attributes.position
 if(p.count<4)return false
 const origin=new T.Vector3().fromBufferAttribute(p,0),v=new T.Vector3()
 let edge,normal
 for(let i=1;i<p.count;i++){
  v.fromBufferAttribute(p,i).sub(origin)
  if(!edge){if(v.lengthSq()>1e-12)edge=v.clone().normalize()}
  else if(!normal){if(v.cross(edge).lengthSq()>1e-12)normal=v.clone().normalize()}
  else if(Math.abs(normal.dot(v))>1e-6)return true
 }
 return false
}
// The MiR payload and carton columns use Rapier's combined local bounds.
// Individual printed labels and cardboard faces are not separate solids.
function measuredBox(o,body){
 if(o.isMesh||!o.children.length||!o.children.every(c=>c.isMesh&&!c.userData.body&&!c.userData.keys?.length))return body
 const bounds=new T.Box3(),local=new T.Matrix4()
 for(const c of o.children){
  local.compose(c.position,c.quaternion,c.scale)
  bounds.union(new T.Box3().setFromBufferAttribute(c.geometry.attributes.position).applyMatrix4(local))
 }
 if(bounds.isEmpty())return body
 const half=bounds.getSize(new T.Vector3()).multiplyScalar(.5).max(new T.Vector3(.001,.001,.001))
 return {...body,half:half.toArray(),offset:bounds.getCenter(new T.Vector3()).toArray()}
}
// Nova Cola uses several small Rapier boxes on the same moving assembly.
// In USD a rigid body owns its descendant collision shapes. Keep rigid bodies
// on separate branches when the fork carriage moves relative to its chassis.
function isaacAssemblies(root){
 const bodies=new Map(),children=new Map()
 const driven=o=>!o.userData.orig&&o.userData.body?.mode==='kinematic'&&o.userData.body.shape==='box'
 const attached=o=>driven(o)&&!o.userData.keys?.length
 function combine(owner,parts,base){
  let mass=base.mass
  for(const part of parts.filter(attached)){
   const child=bodies.get(part)||part.userData.body
   mass+=child.mass
   // An attached collider inherits the motion of the nearest rigid ancestor.
   bodies.set(part,{...child,mode:'fixed'})
  }
  bodies.set(owner,{...base,mass})
 }
 // Fold the complete pallet, including the skids, into W07's shipment
 // after its own subassembly has been resolved. Never re-enable a child.
 const groups=[]
 root.traverse(o=>{if(driven(o))groups.push(o)})
 for(const o of groups.reverse()){
  // W07 stores lift motion in the operator controller, off the global
  // timeline. Its fork carriage is still a separate rigid assembly.
  const lifts=o.children.filter(c=>!c.userData.body&&(c.userData.keys?.length||o.userData.rackMotion)&&c.children.some(attached))
  if(lifts.length){
   // The original truck Xform keeps its full route. Its two rigid children
   // inherit that route, and the carriage also retains its own lift samples.
   const chassis=new T.Group(),parts=o.children.filter(c=>!lifts.includes(c))
   chassis.name='Chasis'
   children.set(o,[chassis,...lifts])
   children.set(chassis,parts)
   bodies.set(o,null)
   combine(chassis,parts,o.userData.body)
   for(const lift of lifts)combine(lift,lift.children,{mode:'kinematic',shape:'compound',mass:0})
  }else if(o.children.some(attached))combine(o,o.children,o.userData.body)
 }
 return {bodies,children}
}
export function generate(...args){
 let result=''
 for(const part of stageParts(...args))result+=part
 return result
}
// A textured factory with point animation is hundreds of megabytes of text.
// Yield prim fields in file order so a ZIP writer never has to flatten it.
export function* stageParts(doc,overlay=!!doc.source||!!doc.packages?.size,textured=false,options={}){
 const paths=new Map(),materials=new Map(),phys=new Map(),names=new Map(),defs=[]
 const root=doc.root,clips=doc.source?new Map():yield* deformationSteps(doc)
 const isaac=options.dynamicArticulations&&doc.factory&&!doc.source
 const arms=isaac?dynamicArms(root):null,assemblies=isaac?isaacAssemblies(root):null
 const childrenOf=o=>assemblies?.children.get(o)||o.children
 const defsName=unique('AxisLooks'),sceneName=unique('AxisPhysics')
 function unique(n){while(root.children.some(o=>o.name===n)||doc.reserved?.includes(n))n+='_';return n}
 function assign(o,path){
  const taken=new Set()
  for(const c of childrenOf(o)){
   let n=overlay&&c.userData.orig?c.userData.orig.split('/').pop():id(c.name)
   while(taken.has(n))n+='_'
   taken.add(n);paths.set(c.uuid,path+'/'+n);names.set(c,n);assign(c,path+'/'+n)
  }
 }
 assign(root,'')
 const dp=(doc.dp&&root.children.find(c=>c.name===doc.dp))||root.children[0]
 if(overlay&&doc.source&&/[@\r\n]/.test(doc.source.path))throw Error('Renombra la capa de origen sin el carácter @.')
 yield stageHeader(doc,overlay,names.get(dp),options.credits)
 const removed=new Set(doc.removed||[])
 // A variant can live on a Material or another prim omitted from Three's
 // scene tree. Build the missing over path without recreating that geometry.
 const selections=new Map(),extraChildren=new Map()
 if(overlay&&doc.variants?.length){
  const present=new Set(paths.values())
  for(const {primPath,setName,selection} of doc.variants){
   if(!selection||!primPath?.startsWith('/')||[...removed].some(p=>primPath===p||primPath.startsWith(p+'/')))continue
   if(!selections.has(primPath))selections.set(primPath,new Map())
   selections.get(primPath).set(setName,selection)
   for(let p=primPath;p&&!present.has(p);){
    const parent=p.slice(0,p.lastIndexOf('/'))
    if(!extraChildren.has(parent))extraChildren.set(parent,new Set())
    extraChildren.get(parent).add(p)
    p=parent
   }
  }
 }
 function variantMeta(path,indent){
  const entries=selections.get(path)
  if(!entries)return ''
  return 'variants = {\n'+[...entries].map(([set,value])=>indent+'    string '+str(set)+' = '+str(value)).join('\n')+'\n'+indent+'}'
 }
 function extraVariants(path,pad){
  let text=''
  for(const child of extraChildren.get(path)||[]){
   const indent=pad+'    ',meta=variantMeta(child,indent)
   text+=pad+'over '+str(child.slice(child.lastIndexOf('/')+1))+(meta?' (\n'+indent+meta+'\n'+pad+')':'')+'\n'
   text+=pad+'{\n'+extraVariants(child,indent)+pad+'}\n'
  }
  return text
 }
 function physicsMaterial(body,base='',friction=true,bounce=true){
  const key=[base,friction?body.friction:'',bounce?body.bounce:''].join('|')
  if(!phys.has(key)){
   const name='Fisica_'+phys.size
   phys.set(key,name)
   const props=[]
   if(friction)props.push('float physics:staticFriction = '+num(body.friction),'float physics:dynamicFriction = '+num(body.friction))
   if(bounce)props.push('float physics:restitution = '+num(body.bounce))
   const ref=base?'\n        prepend references = <'+base+'>':''
   defs.push('    def Material '+str(name)+' (\n        prepend apiSchemas = ["PhysicsMaterialAPI"]'+ref+'\n    )\n    {\n        '+props.join('\n        ')+'\n    }')
  }
  return 'rel material:binding:physics = </'+defsName+'/'+phys.get(key)+'>'
 }
 function boxCollider(o,b,pad){
  let name='Colision'
  while(childrenOf(o).some(c=>names.get(c)===name))name+='_'
  const fields=[
   'uniform token purpose = "guide"',
   'token visibility = "invisible"',
   'double size = 2',
   'float3[] extent = [(-1, -1, -1), (1, 1, 1)]',
   'double3 xformOp:translate = '+tuple(b.offset||[0,0,0]),
   'float3 xformOp:scale = '+tuple(b.half),
   'uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:scale"]',
   'bool physics:collisionEnabled = true',
   physicsMaterial(b)
  ]
  return pad+'def Cube '+str(name)+' (\n'+pad+'    prepend apiSchemas = ["PhysicsCollisionAPI", "MaterialBindingAPI"]\n'+
   pad+')\n'+pad+'{\n'+fields.map(field=>pad+'    '+field+'\n').join('')+pad+'}\n'
 }
 function* prim(o,depth,ancestor=null){
  const u=o.userData,arm=arms?.get(o),j=arm?.joint||u.joint,orig=overlay&&u.orig
  let b=assemblies?.bodies.has(o)?assemblies.bodies.get(o):arm?.body||u.body
  const path=paths.get(o.uuid),n=names.get(o),pad='    '.repeat(depth),ii=pad+'    '
  const attributes=[],meta=[],apis=[],del=[]
  if(isaac&&u.conveyor)b=isaacBelt(o,b,doc,apis,attributes)
  if(isaac&&!orig&&u.body?.mode==='kinematic'&&b?.shape==='box'&&!b.half)b=measuredBox(o,b)
  if(u.liquid&&!orig)attributes.push('custom bool easyTwin:liquid = true')
  if(u.curtain)attributes.push('custom string easyTwin:curtain = '+str(JSON.stringify(u.curtain)))
  // Store editable settings only. Unchanged markers inherit from the source
  // layer, and an explicit block prevents a removed marker from reappearing.
  writeObjectSettings(u,orig,attributes)
  if(u.endTool||u.originalEndTool){
   const tool=isTool(u.endTool)?u.endTool:undefined
   if(tool!==(orig?u.originalEndTool:undefined))attributes.push('custom string easyTwin:endTool = '+(tool?str(tool):'None'))
  }
  if(u.softBody||u.aiStation||u.pandaCell||u.softOriginal||u.stationOriginal||u.pandaOriginal){
   const soft=isSoftMode(u.softBody?.mode)?JSON.stringify(configuration(u.softBody)):undefined
   const station=u.aiStation?.version===1
   const cell=['mezcla','formas','color'].includes(u.pandaCell?.mode)?u.pandaCell.mode:undefined
   if(soft!==(orig?u.softOriginal:undefined))attributes.push('custom string easyTwin:softBody = '+(soft?str(soft):'None'))
   if(station!==!!(orig&&u.stationOriginal))attributes.push('custom int easyTwin:fanucStation = '+(station?'1':'None'))
   if(cell!==(orig?u.pandaOriginal:undefined))attributes.push('custom string easyTwin:pandaCell = '+(cell?str(cell):'None'))
  }
  if(u.conveyor&&b?.shape==='box'&&['fixed','kinematic'].includes(b.mode)){
   const c=u.conveyor
   attributes.push('custom bool axis:conveyor:enabled = '+!!c.enabled,'custom token axis:conveyor:axis = '+str(c.axis),
    'custom double axis:conveyor:speed = '+num(c.speed),'custom double axis:conveyor:friction = '+num(c.friction))
   for(const name of ['half','offset'])if(b[name])attributes.push('custom double3 axis:conveyor:'+name+' = '+tuple(b[name]))
  }else if(orig&&u.conveyorOriginal)attributes.push('custom bool axis:conveyor:enabled = None')
  if(!u.conveyor&&b?.shape==='box'&&b.half){
   for(const name of ['half','offset'])if(b[name])attributes.push('custom double3 axis:collision:'+name+' = '+tuple(b[name]))
  }else if(orig&&u.boxOriginal)attributes.push('custom double3 axis:collision:half = None')
  if(u.cable&&!orig)attributes.push('custom string easyTwin:cableId = '+str(o.uuid))
  let type=j||u.light?u.kind:o.isMesh?'Mesh':o.isLight?u.kind||'SphereLight':u.kind==='Camera'?'Camera':'Xform'
  if(overlay&&u.ref)meta.push('prepend references = @./'+u.ref.path+'@<'+u.ref.prim+'>')
  if(u.provenance)attributes.push('custom string axis:source = '+str(u.provenance.url),'custom string axis:author = '+str(u.provenance.author||'NVIDIA'),'custom string axis:license = '+str(u.provenance.license||'CC-BY-4.0'),'custom string axis:changes = "Simplified geometry, remapped materials and scene placement"')
  if(u.shipping?.length)attributes.push('custom string easyTwin:shipping = '+str(JSON.stringify(u.shipping)))
  if(u.catalog)attributes.push('custom string axis:source = '+str(u.catalog.url),'custom string axis:license = '+str(u.catalog.license))
  if(u.label)meta.push('displayName = '+str(String(u.label)))
  if(selections.has(path))meta.push(variantMeta(path,ii))
  if(orig&&doc.gravityEdit&&doc.physicsScene===path)attributes.push('float physics:gravityMagnitude = '+num(doc.gravity))
  const oldBody=orig&&u.bodyOriginal,oldJoint=orig&&u.jointOriginal
  // Only edits of contact properties should reach existing colliders. A
  // visual mesh below an imported rigid body must remain purely visual.
  const added=!orig||u.bodyEdit&&!oldBody
  const removedBody=orig&&u.bodyEdit&&!b&&oldBody
  const box=isaac&&!orig&&b?.shape==='box'&&!!b.half
  const pass=b?{
   separate:box||b.shape==='compound',
   body:b,arm:!!arm,create:added,shape:u.bodyEdit&&b.shape!==oldBody?.shape,
   friction:u.bodyEdit&&b.friction!==oldBody?.friction,bounce:u.bodyEdit&&b.bounce!==oldBody?.bounce
  }:removedBody?{disabled:true}:ancestor
  if(j){
   if(!orig||u.jointEdit){
    const inherited=oldJoint&&new Set(jointFields(oldJoint,paths))
    for(const field of jointFields(j,paths))if(!inherited||!inherited.has(field))attributes.push(field)
    if(arm?.samples)attributes.push('float drive:angular:physics:targetPosition.timeSamples = {\n'+arm.samples.map(k=>ii+'    '+k.frame+': '+k.value+',').join('\n')+'\n'+ii+'}')
    const axis=driveAxis(j),previous=driveAxis(oldJoint)
    if(axis!==previous){
     if(axis)apis.push('PhysicsDriveAPI:'+axis)
     if(previous)del.push('PhysicsDriveAPI:'+previous)
    }
   }
  }else{
   if(!orig||u.transformed){
    if(!arm?.first)o.updateMatrix()
    attributes.push('matrix4d xformOp:transform:axis = '+mat4(arm?.first?keyMatrix(arm.first):o.matrix))
    if(!arm?.body&&u.keys?.length)attributes.push('matrix4d xformOp:transform:axis.timeSamples = {\n'+u.keys.map(k=>ii+'    '+k.frame+': '+mat4(keyMatrix(k))+',').join('\n')+'\n'+ii+'}')
    attributes.push('uniform token[] xformOpOrder = ["xformOp:transform:axis"]')
   }
   if(!o.visible&&!orig||u.visEdit)attributes.push('token visibility = '+str(o.visible?'inherited':'invisible'))
   if((!orig||u.lightEdit)&&u.light)writeLight(u.light,attributes,apis,num,tuple)
   if((!orig||u.lightEdit)&&o.isLight)attributes.push('float inputs:intensity = '+num(o.intensity),'color3f inputs:color = '+tuple(o.color.toArray()))
   if(!orig&&type==='Camera')attributes.push('float focalLength = 42')
   if(!orig&&u.articulation)apis.push('PhysicsArticulationRootAPI')
   const hasAPI=api=>orig&&u.apis?.includes(api)
   if(b&&(added||u.bodyEdit)){
    if(b.mode!=='fixed'){
     if(added||oldBody.mode==='fixed'){
      if(!hasAPI('PhysicsRigidBodyAPI'))apis.push('PhysicsRigidBodyAPI')
      attributes.push('bool physics:rigidBodyEnabled = true')
     }
     if(added||oldBody.mode!==b.mode)attributes.push('bool physics:kinematicEnabled = '+(b.mode==='kinematic'))
     if(added||oldBody.mass!==b.mass||oldBody.mode==='fixed'&&!hasAPI('PhysicsMassAPI')){
      if(!hasAPI('PhysicsMassAPI'))apis.push('PhysicsMassAPI')
      attributes.push('float physics:mass = '+num(b.mass))
     }
    }else if(oldBody&&oldBody.mode!=='fixed')attributes.push('bool physics:rigidBodyEnabled = false')
   }else if(removedBody&&(hasAPI('PhysicsRigidBodyAPI')||oldBody.mode!=='fixed'))attributes.push('bool physics:rigidBodyEnabled = false')
   const collider=orig&&(u.collisionOriginal||hasAPI('PhysicsCollisionAPI'))
   if(pass?.disabled&&collider)attributes.push('bool physics:collisionEnabled = false')
   if(pass?.body&&!pass.separate&&!u.cable&&!u.cableAnchor){
    const body=pass.body,create=o.isMesh&&(!orig||pass.create&&(!collider||collider.enabled===false))&&(!pass.arm||hasVolume(o.geometry))
    const edit=collider&&collider.enabled!==false
    if(create){
     if(!hasAPI('PhysicsCollisionAPI'))apis.push('PhysicsCollisionAPI')
     attributes.push('bool physics:collisionEnabled = true')
    }
    if((create||edit&&pass.shape)&&(!orig||u.kind==='Mesh')){
     if(!hasAPI('PhysicsMeshCollisionAPI'))apis.push('PhysicsMeshCollisionAPI')
     attributes.push('token physics:approximation = '+str(({ball:'boundingSphere',box:'boundingCube',hull:'convexHull'})[body.shape]||'convexHull'))
    }
    if(create||edit&&(pass.friction||pass.bounce)){
     if(!hasAPI('MaterialBindingAPI'))apis.push('MaterialBindingAPI')
     // Keep the original material's other properties, including vendor APIs,
     // without changing any other bodies sharing the material.
     const base=path===u.orig&&collider?.material||''
     const friction=!base||pass.friction,bounce=!base||pass.bounce
     attributes.push(physicsMaterial(body,base,friction,bounce))
    }
   }
   if(o.isMesh){
    if(!orig||u.geometryEdit)attributes.push(...mesh(o.geometry,clips.get(o)))
    if(!orig||u.painted){
     const m=[].concat(o.realMat||o.material)[0]
     const color=tuple(m.color?.toArray()||[.5,.5,.5])
     const emission=tuple(m.emissive?.clone().multiplyScalar(m.emissiveIntensity||0).toArray()||[0,0,0])
     const key=[color,m.metalness,m.roughness,m.opacity,emission,m.userData?.waterIOR,m.userData?.pbrTexture].join('_')
     if(!materials.has(key)){
      const name=id(m.name||'Material')+'_'+materials.size
      const maps=textured?previewMaps(m,defsName+'/'+name):null
      materials.set(key,name)
      defs.push(`    def Material "${name}"
    {
        token outputs:surface.connect = </${defsName}/${name}/Surface.outputs:surface>
        ${maps?.nodes||''}
        def Shader "Surface"
        {
            uniform token info:id = "UsdPreviewSurface"
            color3f inputs:diffuseColor = ${color}
            color3f inputs:emissiveColor = ${emission}
            float inputs:metallic = ${num(m.metalness??0)}
            float inputs:roughness = ${num(m.roughness??.5)}
            float inputs:opacity = ${num(m.opacity??1)}${m.userData?.waterIOR?'\n            float inputs:ior = '+num(m.userData.waterIOR):''}
            ${maps?.sockets||''}
            token outputs:surface
        }
    }`)
     }
     apis.push('MaterialBindingAPI')
     attributes.push('rel material:binding = </'+defsName+'/'+materials.get(key)+'>','color3f[] primvars:displayColor = ['+color+']')
    }
   }
  }
  if(apis.length)meta.push('prepend apiSchemas = '+JSON.stringify([...new Set(apis)]))
  if(del.length)meta.push('delete apiSchemas = '+JSON.stringify(del))
  function* descendants(){
   for(const c of childrenOf(o))yield* prim(c,depth+1,pass)
   if(box)yield boxCollider(o,b,ii)
   if(arm?.base){
    // Keep the sole ArticulationRootAPI on the existing parent Xform.
    let name='Anclaje_mundo'
    while(o.children.some(c=>names.get(c)===name))name+='_'
    const joint=worldAnchor(arm.base,root,arms.get(arm.base).first)
    yield ii+'def PhysicsFixedJoint '+str(name)+'\n'+ii+'{\n'
    yield jointFields(joint,paths).map(field=>ii+'    '+field+'\n').join('')+ii+'}\n'
   }
   if(overlay){
    const extra=extraVariants(path,ii)+deletions(path,ii)
    if(extra)yield extra
   }
  }
  const children=descendants()
  // An unchanged over is only needed if it has an edited descendant.
  let first
  if(orig&&!attributes.length&&!meta.length){
   first=children.next()
   if(first.done)return
  }
  yield pad+(orig?(u.ref?'def ':'over ')+(j&&u.jointEdit&&oldJoint?.type!==j.type?type+' ':''):'def '+type+' ')+str(n)+(meta.length?' (\n'+ii+meta.join('\n'+ii)+'\n'+pad+')':'')+'\n'+pad+'{\n'
  if(o===dp&&isaac&&options.cameras&&type==='Xform')yield options.cameras(doc,o)
  for(const a of attributes){
   if(typeof a==='string')yield ii+a+'\n'
   else{yield ii;yield* a;yield '\n'}
  }
  if(first)yield first.value
  yield* children
  yield pad+'}\n'
 }
 function deletions(path,pad){
  return [...removed].filter(x=>x.slice(0,x.lastIndexOf('/'))===path).map(x=>pad+'over '+str(x.split('/').pop())+' (\n'+pad+'    active = false\n'+pad+')\n'+pad+'{\n'+pad+'}\n').join('')
 }
 for(const c of root.children){yield* prim(c,0);yield '\n'}
 if(overlay)yield extraVariants('','')+deletions('','')
 if(defs.length)yield 'def Scope '+str(defsName)+'\n{\n'+defs.join('\n')+'\n}\n'
 const dir=doc.axis==='Z'?'(0, 0, -1)':'(0, -1, 0)'
 if(!overlay||!doc.source||!doc.physicsScene&&doc.gravityEdit)yield 'def PhysicsScene '+str(sceneName)+'\n{\n    vector3f physics:gravityDirection = '+dir+'\n    float physics:gravityMagnitude = '+num(doc.gravity??9.81/doc.unit)+'\n}\n'
}
export function packageUSD(path,txt,files){
 let offset=0
 const zip=Object.create(null)
 for(const [name,data] of [[path,typeof txt==='string'?strToU8(txt):new Uint8Array(txt)],...Object.entries(files)]){
  offset+=30+strToU8(name).length
  const pad=(64-(offset+4)%64)%64
  zip[name]=[data,{level:0,extra:{65534:new Uint8Array(pad)}}]
  offset+=4+pad+data.byteLength
 }
 return zipSync(zip,{level:0})
}
