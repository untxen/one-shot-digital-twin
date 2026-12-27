import * as T from 'three'

// Maps are tiled at a fixed metric scale in each component's manufacturing
// coordinates, so a moving case carries its own grain and fixed paint aligns.
const manufactured=new Set(['wood','lift','jack'])
const native=k=>manufactured.has(k)||k==='liftlabel'||k==='jacklabel'
const profiles={
 concrete:['concrete',3.65,[1.09,1.22,1.38],.59,.66],
 lane:['concrete',3.65,[.22,.304,.389],.56,.36],
 walk:['concrete',3.65,[.105,.789,.66],.57,.34],
 markings:['concrete',3.65,null,.58,.34],
 wall:['wall',2.45,[1.05,.935,1.54],.62,.39],
 dado:['wall',2.45,[.185,.238,.48],.58,.32],
 satin:['satin',.425,null,null,0],
 coat:['coat',.5,null,null,0],
 fibre:['fibre',.404,null,null,0]
}
const shared=new Map()
function apply(mesh,key){
 const [kind,size,tint,rough,strength]=profiles[key]
 const geo=mesh.geometry,p=geo.attributes.position,n=geo.attributes.normal
 const uv=new Float32Array(p.count*2)
 for(let i=0;i<p.count;i++){
  const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i))
  const top=az>ax&&az>ay
  uv[i*2]=(top||ay>ax?p.getX(i):p.getY(i))/size
  uv[i*2+1]=(top?p.getY(i):p.getZ(i))/size
 }
 geo.setAttribute('uv',new T.BufferAttribute(uv,2))
 const orig=mesh.material,id=orig.uuid+key
 if(!shared.has(id)){
  const mat=orig.clone()
  if(tint)mat.userData.surfaceGain=tint
  if(rough)mat.roughness=rough
  mat.userData.pbrTexture=kind
  mat.normalScale.set(strength,kind==='wall'?strength*.35:strength)
  shared.set(id,mat)
 }
 mesh.material=shared.get(id)
}
export function mapFactory(root){
 const finishes={brushed:'satin',steel:'satin',zinc:'satin',paper:'fibre',kraft:'fibre',white:'coat',panel:'coat',lacquer:'coat',aluminum:'satin'}
 root.traverse(o=>{
  if(!o.isMesh||!o.name.startsWith('Geo_'))return
  const k=o.name.slice(4),p=o.parent.name
  const m=o.material,asset=m.userData.assetMap
  if(native(asset)){
   if(!m.userData.pbrTexture){
    m.userData.pbrTexture=asset
    m.userData.surfaceGain=m.userData.painted?[1.06,.39,.066]:asset==='wood'?[1.15,1.05,.94]:[1.16,1.16,1.16]
    m.roughness=asset==='wood'?.97:manufactured.has(asset)?.93:.56
    m.normalScale.setScalar(asset==='wood'?.78:.72)
    m.metalness=asset==='wood'||asset.endsWith('label')?0:.91
   }
   return
  }
  if(p==='Pavimento'&&k!=='dark'&&k!=='joint'){
   const key=profiles[k]?k:'markings'
   apply(o,key)
   if(key==='markings')o.material.userData.surfaceGain=o.material.color.toArray().map(c=>c*3.85)
  }else if(p==='Estructura_acero'&&(k==='wall'||k==='panel'))apply(o,k==='wall'?'wall':'dado')
  else if(finishes[k]&&o.geometry.attributes.position.count>=18)apply(o,finishes[k])
 })
 shared.clear()
}
export function mapHall(shell){
 for(const mesh of shell.children){
  const k=mesh.name.slice('Cerramiento_'.length)
  if(k==='wall'||k==='panel')apply(mesh,k==='wall'?'wall':'dado')
  if(k==='steel'||k==='frame'||k==='roof')apply(mesh,'satin')
 }
 shared.clear()
}
export const surfaceMaps=k=>k==='concrete'||k==='wall'||manufactured.has(k)?['diff','rough','nor_gl']:['diff']
export const surfaceFile=(k,channel)=>'pbr-'+k+'-'+channel+'.jpg'
export function texturePaths(root){
 const names=new Set()
 root.traverse(o=>{
  const k=(o.realMat||o.material)?.userData?.pbrTexture
  if(k&&(native(k)||Object.values(profiles).some(p=>p[0]===k)))for(const channel of surfaceMaps(k))names.add(surfaceFile(k,channel))
 })
 return Array.from(names)
}
export function loadSurfaces(view){
 const textures=new Map(),loader=new T.TextureLoader()
 let alive=true
 const anisotropy=Math.min(view.low?2:4,view.renderer.capabilities.getMaxAnisotropy())
 const texture=(kind,channel)=>{
  const key=surfaceFile(kind,channel)
  if(!textures.has(key)){
   const t=loader.load('./'+key,()=>{if(alive)view.invalidate();else t.dispose()})
   if(native(kind)&&channel==='diff')t.colorSpace=T.SRGBColorSpace
   t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=anisotropy;t.name=key
   textures.set(key,t)
  }
  return textures.get(key)
 }
 function bind(root){
  const materials=new Set()
  root.traverse(o=>{
   const m=o.realMat||o.material,k=m?.userData?.pbrTexture
   if(!k||materials.has(m))return
   materials.add(m)
   if(m.userData.surfaceGain)m.color.fromArray(m.userData.surfaceGain)
   m.map=texture(k,'diff')
   if(k==='concrete'||k==='wall'||manufactured.has(k)){
    m.normalMap=texture(k,'nor_gl');m.roughnessMap=texture(k,'rough')
    if(manufactured.has(k))m.metalnessMap=m.roughnessMap
   }else if(k==='satin'||k==='coat'||k==='fibre'){
    m.roughnessMap=m.map
    if(k!=='fibre'){m.bumpMap=m.map;m.bumpScale=k==='satin'?.002:.00085}
   }
   m.needsUpdate=true
  })
 }
 bind(view.root)
 return {bind,dispose(){alive=false;for(const t of textures.values())t.dispose();textures.clear()}}
}
// UsdPreviewSurface shares the metric UV projection and uses the same
// linear reflectance, roughness and normal maps as the interactive scene.
export function previewMaps(mat,path){
 const k=mat.userData?.pbrTexture
 if(!k||!native(k)&&!Object.values(profiles).some(p=>p[0]===k))return null
 const nodes=[`        def Shader "UV"
        {
            uniform token info:id = "UsdPrimvarReader_float2"
            token inputs:varname = "st"
            float2 outputs:result
        }`]
 const sockets=[]
 for(const channel of surfaceMaps(k)){
  const normal=channel==='nor_gl',isColor=channel==='diff',a=mat.normalScale
  const gain=normal?[2*a.x,2*a.y,2]:isColor?(!mat.map&&mat.userData.surfaceGain||mat.color.toArray()):[1,mat.roughness,manufactured.has(k)?mat.metalness:mat.roughness]
  const bias=normal?[-a.x,-a.y,-1]:[0,0,0]
  const name=isColor?'Albedo':normal?'Normal':'Roughness'
  nodes.push(`        def Shader "${name}"
        {
            uniform token info:id = "UsdUVTexture"
            asset inputs:file = @${surfaceFile(k,channel)}@
            token inputs:sourceColorSpace = "${isColor&&native(k)?'sRGB':'raw'}"
            float2 inputs:st.connect = </${path}/UV.outputs:result>
            token inputs:wrapS = "repeat"
            token inputs:wrapT = "repeat"
            float4 inputs:scale = (${gain.join(', ')}, 1)
            float4 inputs:bias = (${bias.join(', ')}, 0)
            float3 outputs:rgb
            float outputs:g
            float outputs:b
        }`)
  if(channel==='rough'&&manufactured.has(k))sockets.push(`float inputs:metallic.connect = </${path}/${name}.outputs:b>`)
  sockets.push(`${isColor?'color3f inputs:diffuseColor':normal?'normal3f inputs:normal':'float inputs:roughness'}.connect = </${path}/${name}.outputs:${normal||isColor?'rgb':'g'}>`)
 }
 return {nodes:nodes.join('\n'),sockets:sockets.join('\n            ')}
}
