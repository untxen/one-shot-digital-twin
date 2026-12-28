import * as T from 'three'
import {deformationClip,pointSamples} from '../scene/animation.js'
import {writeLight} from '../rendering/lighting.js'
import {previewMaps} from '../rendering/surfaces.js'
import {zipSync,strToU8} from 'fflate'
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
 if(clip?.length)parts.push(pointSamples(clip))
 else if(g.attributes.normal)parts.push(attr('normal3f[] normals',g.attributes.normal)+' (\n    interpolation = "vertex"\n)')
 if(g.attributes.uv)parts.push(attr('texCoord2f[] primvars:st',g.attributes.uv)+' (\n    interpolation = "vertex"\n)')
 return parts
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
  if(j.drive){
   const drive='float drive:'+(j.type==='revolute'?'angular':'linear')+':physics:'
   out.push(drive+'targetPosition = '+num(j.target),drive+'stiffness = '+(j.stiffness||2400),drive+'damping = '+(j.damping||110))
  }
 }
 return out
}
export function generate(doc,overlay=!!doc.source||!!doc.packages?.size,textured=false){
 const paths=new Map(),materials=new Map(),phys=new Map(),names=new Map(),defs=[]
 const root=doc.root,clips=doc.source?new Map():deformationClip(doc)
 const defsName=unique('AxisLooks'),sceneName=unique('AxisPhysics')
 function unique(n){while(root.children.some(o=>o.name===n)||doc.reserved?.includes(n))n+='_';return n}
 function assign(o,path){
  const taken=new Set()
  for(const c of o.children){
   let n=overlay&&c.userData.orig?c.userData.orig.split('/').pop():id(c.name)
   while(taken.has(n))n+='_'
   taken.add(n);paths.set(c.uuid,path+'/'+n);names.set(c,n);assign(c,path+'/'+n)
  }
 }
 assign(root,'')
 const dp=(doc.dp&&root.children.find(c=>c.name===doc.dp))||root.children[0]
 if(overlay&&doc.source&&/[@\r\n]/.test(doc.source.path))throw Error('Renombra la capa de origen sin el carácter @.')
 let out='#usda 1.0\n(\n'+(dp?'    defaultPrim = '+str(names.get(dp))+'\n':'')+'    metersPerUnit = '+num(doc.unit)+'\n    upAxis = '+str(doc.axis)+'\n    startTimeCode = '+doc.start+'\n    endTimeCode = '+doc.end+'\n    timeCodesPerSecond = '+doc.fps+'\n    framesPerSecond = '+doc.fps+'\n'+(overlay&&doc.source?'    subLayers = [@./'+doc.source.path+'@]\n':'')+')\n\n'
 const removed=new Set(doc.removed||[])
 function prim(o,depth,ancestor=null){
  const u=o.userData,j=u.joint,b=u.body,orig=overlay&&u.orig
  const path=paths.get(o.uuid),n=names.get(o),pad='    '.repeat(depth),ii=pad+'    '
  const attributes=[],meta=[],apis=[],del=[]
  if(u.liquid&&!orig)attributes.push('custom bool easyTwin:liquid = true')
  if(u.curtain)attributes.push('custom string easyTwin:curtain = '+str(JSON.stringify(u.curtain)))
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
  if(overlay){
   const vars=doc.variants?.filter(v=>v.primPath===path&&v.selection)
   if(vars?.length)meta.push('variants = {\n'+vars.map(x=>ii+'    string '+id(x.setName)+' = '+str(x.selection)).join('\n')+'\n'+ii+'}')
  }
  if(orig&&doc.gravityEdit&&doc.physicsScene===path)attributes.push('float physics:gravityMagnitude = '+num(doc.gravity))
  const body=b||(ancestor?.disabled?null:ancestor)
  const authorBody=!orig||u.bodyEdit||ancestor?.edited
  if(j){
   if(!orig||u.jointEdit){
    attributes.push(...jointFields(j,paths))
    if(j.drive)apis.push('PhysicsDriveAPI:'+(j.type==='prismatic'?'linear':'angular'))
    else if(orig)del.push('PhysicsDriveAPI:angular','PhysicsDriveAPI:linear')
   }
  }else{
   if(!orig||u.transformed){
    o.updateMatrix()
    attributes.push('matrix4d xformOp:transform:axis = '+mat4(o.matrix))
    if(u.keys?.length)attributes.push('matrix4d xformOp:transform:axis.timeSamples = {\n'+u.keys.map(k=>ii+'    '+k.frame+': '+mat4(new T.Matrix4().compose(new T.Vector3(...k.p),new T.Quaternion(...k.q),new T.Vector3(...k.s)))+',').join('\n')+'\n'+ii+'}')
    attributes.push('uniform token[] xformOpOrder = ["xformOp:transform:axis"]')
   }
   if(!o.visible&&!orig||u.visEdit)attributes.push('token visibility = '+str(o.visible?'inherited':'invisible'))
   if((!orig||u.lightEdit)&&u.light)writeLight(u.light,attributes,apis,num,tuple)
   if((!orig||u.lightEdit)&&o.isLight)attributes.push('float inputs:intensity = '+num(o.intensity),'color3f inputs:color = '+tuple(o.color.toArray()))
   if(!orig&&type==='Camera')attributes.push('float focalLength = 42')
   if(!orig&&u.articulation)apis.push('PhysicsArticulationRootAPI')
   if(b&&authorBody){
    if(b.mode!=='fixed'){
     apis.push('PhysicsRigidBodyAPI','PhysicsMassAPI')
     attributes.push('bool physics:rigidBodyEnabled = true','bool physics:kinematicEnabled = '+(b.mode==='kinematic'),'float physics:mass = '+num(b.mass))
    }else if(orig)attributes.push('bool physics:rigidBodyEnabled = false')
   }else if(orig&&u.bodyEdit&&!b)attributes.push('bool physics:rigidBodyEnabled = false','bool physics:collisionEnabled = false')
   if(o.isMesh){
    if(!orig||u.geometryEdit)attributes.push(...mesh(o.geometry,clips.get(o)))
    if(body&&authorBody&&!u.cable&&!u.cableAnchor){
     apis.push('PhysicsCollisionAPI','MaterialBindingAPI')
     if(!orig||u.kind==='Mesh'){
      apis.push('PhysicsMeshCollisionAPI')
      attributes.push('token physics:approximation = '+str(({ball:'boundingSphere',box:'boundingCube',hull:'convexHull'})[body.shape]||'convexHull'))
     }
     attributes.push('bool physics:collisionEnabled = true')
     const key=body.friction+'_'+body.bounce
     if(!phys.has(key)){
      const name='Fisica_'+phys.size
      phys.set(key,name)
      defs.push(`    def Material "${name}" (
        prepend apiSchemas = ["PhysicsMaterialAPI"]
    )
    {
        float physics:staticFriction = ${num(body.friction)}
        float physics:dynamicFriction = ${num(body.friction)}
        float physics:restitution = ${num(body.bounce)}
    }`)
     }
     attributes.push('rel material:binding:physics = </'+defsName+'/'+phys.get(key)+'>')
    }else if(orig&&ancestor?.disabled)attributes.push('bool physics:collisionEnabled = false')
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
  let children=''
  const pass=b?{...b,edited:u.bodyEdit}:u.bodyEdit?{disabled:true}:ancestor
  for(const c of o.children)children+=prim(c,depth+1,pass)
  if(overlay)children+=deletions(path,ii)
  if(orig&&!attributes.length&&!meta.length&&!children)return ''
  return pad+(orig?(u.ref?'def ':'over ')+(j&&u.jointEdit?type+' ':''):'def '+type+' ')+str(n)+(meta.length?' (\n'+ii+meta.join('\n'+ii)+'\n'+pad+')':'')+'\n'+pad+'{\n'+attributes.map(a=>ii+a+'\n').join('')+children+pad+'}\n'
 }
 function deletions(path,pad){
  return [...removed].filter(x=>x.slice(0,x.lastIndexOf('/'))===path).map(x=>pad+'over '+str(x.split('/').pop())+' (\n'+pad+'    active = false\n'+pad+')\n'+pad+'{\n'+pad+'}\n').join('')
 }
 for(const c of root.children)out+=prim(c,0)+'\n'
 if(overlay)out+=deletions('','')
 if(defs.length)out+='def Scope '+str(defsName)+'\n{\n'+defs.join('\n')+'\n}\n'
 const dir=doc.axis==='Z'?'(0, 0, -1)':'(0, -1, 0)'
 if(!overlay||!doc.source||!doc.physicsScene&&doc.gravityEdit)out+='def PhysicsScene '+str(sceneName)+'\n{\n    vector3f physics:gravityDirection = '+dir+'\n    float physics:gravityMagnitude = '+num(doc.gravity??9.81/doc.unit)+'\n}\n'

 return out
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
