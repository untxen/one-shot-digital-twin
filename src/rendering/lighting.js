import * as T from 'three'
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js'
export const lights={point:['Puntual','SphereLight','Lightbulb'],spot:['Foco','SphereLight','Flashlight'],area:['Área','RectLight','RectangleHorizontal'],sun:['Sol','DistantLight','Sun'],dome:['Entorno','DomeLight','Orbit'],disk:['Disco','DiskLight','Circle'],tube:['Tubo','CylinderLight','Cylinder']}
export const studios={
 plant:['Nave',2.25,.25,.65,.34,-.55,'#ffefd4','#d0e7ff','#ddeaff'],
 studio:['Estudio',2.4,.93,2.8,.82,0,'#fff1de','#e4eeff','#d5e4ff'],
 warm:['Atardecer',3.3,.52,1.9,.45,0,'#ffb270','#a4bcff','#ffdbac'],
 contrast:['Contraluz',.96,.28,5.3,.32,-.15,'#ffdbb0','#faeee5','#8cbdff'],
 soft:['Difusa',1.15,1.15,1,1.3,0,'#fff5ee','#eff6ff','#eeeeff'],
 scene:['Solo escena',0,0,0,0,0,'#ffffff','#ffffff','#ffffff']
}
export function studio(id){
 const [,key,fill,rim,environment,ev]=studios[id]
 return {preset:id,key,fill,rim,environment,ev,shadows:true,helpers:true,background:'',rotation:0,ceiling:1,ceilingK:4700}
}
export function lamp(type,s=1){
 return {type,intensity:({point:20*s*s,spot:50*s*s,sun:2,area:14,dome:1,disk:16,tube:24})[type],color:[1,1,1],exposure:0,temperature:6500,kelvin:false,shadow:['sun','spot','point'].includes(type),angle:type==='sun'?.53:28,softness:.27,width:2*s,height:1.2*s,radius:(type==='disk'?.72:.08)*s}
}
export function readLight(l){
 const type=({sphere:l.shaping?'spot':'point',rect:'area',distant:'sun',dome:'dome',disk:'disk',cylinder:'tube'})[l.kind]
 if(!type)return null
 const v=lamp(type),s=l.shape
 return {...v,color:l.color,intensity:l.intensity,exposure:l.exposure,temperature:l.colorTemperature,kelvin:l.enableColorTemperature,shadow:l.shadow?.enable??v.shadow,angle:l.shaping?.coneAngle??s.angle??v.angle,softness:l.shaping?.coneSoftness??v.softness,width:s.width??s.length??v.width,height:s.height??v.height,radius:s.radius??v.radius,texture:s.textureFile?.path}
}
export function writeLight(l,attributes,apis,num,tuple){
 const attr=(k,n)=>attributes.push('float inputs:'+k+' = '+num(n))
 attr('intensity',l.intensity);attr('exposure',l.exposure);attr('colorTemperature',l.temperature)
 attributes.push('color3f inputs:color = '+tuple(l.color),'bool inputs:enableColorTemperature = '+!!l.kelvin)
 apis.push('ShadowAPI');attributes.push('bool inputs:shadow:enable = '+!!l.shadow)
 if(l.type==='sun')attr('angle',l.angle)
 if(l.type==='spot'){apis.push('ShapingAPI');attr('shaping:cone:angle',l.angle);attr('shaping:cone:softness',l.softness)}
 if(l.type==='area'){attr('width',l.width);attr('height',l.height)}
 if(l.type==='tube')attr('length',l.width)
 if(['disk','tube','point','spot'].includes(l.type))attr('radius',l.radius)
 if(l.type==='dome'&&l.newTexture&&/^AxisHDR\/[\w.-]+$/.test(l.texture))attributes.push('asset inputs:texture:file = @./'+l.texture+'@','token inputs:texture:format = "latlong"')
}
function tint(k){
 const t=T.MathUtils.clamp(k,1000,40000)/100
 const rgb=[t<=66?255:329.698*(t-60)**(-.1332),t<=66?99.471*Math.log(t)-161.12:288.12*(t-60)**(-.0755),t>=66?255:t<=19?0:138.518*Math.log(t-10)-305.04]
 return new T.Color().setRGB(...rgb.map(x=>T.MathUtils.clamp(x,0,255)/255),T.SRGBColorSpace)
}
const vec=()=>new T.Vector3()
function make(type){
 if(type==='dome')return new T.AmbientLight()
 if(type==='sun')return new T.DirectionalLight()
 if(type==='spot')return new T.SpotLight()
 if(type==='point')return new T.PointLight()
 RectAreaLightUniformsLib.init();return new T.RectAreaLight()
}
async function loadEnv(name,bytes){
 const url=URL.createObjectURL(new Blob([bytes]))
 try{
  const hdr=/\.hdr$/i.test(name),exr=/\.exr$/i.test(name)
  const Loader=hdr?(await import('three/addons/loaders/HDRLoader.js')).HDRLoader:exr?(await import('three/addons/loaders/EXRLoader.js')).EXRLoader:T.TextureLoader
  const t=await new Loader().loadAsync(url)
  if(!hdr&&!exr)t.colorSpace=T.SRGBColorSpace
  t.mapping=T.EquirectangularReflectionMapping;return t
 }finally{URL.revokeObjectURL(url)}
}
export class Lighting{
 constructor(view){
  this.view=view;this.env=view.scene.environment
  this.rig=new T.Group();view.scene.add(this.rig)
  this.helper=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffc460,depthTest:false,transparent:true,opacity:.94}))
  this.helper.frustumCulled=false;this.helper.renderOrder=8;view.scene.add(this.helper)
  this.maps=new Map();this.units=new Map()
 }
 rebuild(doc){
  if(this.doc!==doc){
   for(const t of this.maps.values())t?.dispose()
   this.maps.clear();this.doc=doc
  }
  const active=new Set()
  doc.root.traverse(o=>{
   const l=o.userData.light;if(!l)return
   active.add(o)
   if(!this.units.has(o)){
    const a=make(l.type);this.units.set(o,a);this.rig.add(a)
    if(a.target)this.rig.add(a.target)
   }
   if(l.type==='dome'&&l.texture&&!this.maps.has(l.texture)){
    const k=l.texture,files={...doc.source?.files,...doc.extraFiles}
    const path=Object.keys(files).find(key=>key===k||key===k.replace(/^\.\//,''))||Object.keys(files).find(key=>key.split('/').pop()===k.split('/').pop())
    if(!path)return
    this.maps.set(k,null)
    loadEnv(k,files[path]).then(t=>{if(this.doc!==doc)t.dispose();else{this.maps.set(k,t);this.view.invalidate()}}).catch(()=>this.warn?.('No se pudo leer el mapa de entorno.'))
   }
  })
  for(const [o,a] of this.units)if(!active.has(o)){a.removeFromParent();a.target?.removeFromParent();a.shadow?.dispose();this.units.delete(o)}
  doc.lighting??=studio(active.size?'scene':'studio')
  this.view.invalidate()
 }
 sync(){
  const v=this.view,g=v.previewLighting||v.doc.lighting,S=v.size||5,p=studios[g.preset]
  v.renderer.toneMappingExposure=1.04*2**g.ev
  v.renderer.shadowMap.enabled=!v.low&&g.shadows
  if(g.background){v.scene.background??=new T.Color();v.scene.background.set(g.background)}else v.scene.background=null
  ;[v.key,v.fill,v.rim].forEach((a,i)=>{a.color.set(p[i+6]);a.intensity=g[['key','fill','rim'][i]]})
  if(g.preset==='plant'&&(!v.renderer.shadowMap.enabled||v.software))v.key.intensity*=.42
  v.scene.environment=this.env;v.scene.environmentIntensity=g.environment
  v.scene.environmentRotation.set(0,T.MathUtils.degToRad(g.rotation),0)
  let shadows=0,dome=false
  for(const [o,a] of this.units){
   const l=o.userData.light
   a.visible=true;for(let n=o;n;n=n.parent)if(!n.visible)a.visible=false
   if(!a.visible)continue
   o.matrixWorld.decompose(a.position,a.quaternion,a.scale)
   if(a.target)a.target.position.copy(a.position).add(vec().set(0,0,-1).applyQuaternion(a.quaternion))
   const overhead=!!o.userData.hallLamp&&!!v.doc.factory
   a.color.fromArray(l.color)
   if(l.kelvin)a.color.multiply(tint(T.MathUtils.clamp(l.temperature+(overhead?(g.ceilingK??4700)-4700:0),1000,10000)))
   a.intensity=l.intensity*2**l.exposure;a.userData.cpuShadow=l.shadow
   if(overhead)a.intensity*=g.ceiling??1
   if(a.isAmbientLight){
    const t=this.maps.get(l.texture)
    if(t&&!dome){
     dome=true;v.scene.environment=t;v.scene.environmentIntensity=a.intensity
     v.scene.environmentRotation.y+=new T.Euler().setFromQuaternion(a.quaternion)[v.doc.axis.toLowerCase()]
     a.intensity=0
    }
   }
   if(a.isSpotLight){a.angle=T.MathUtils.degToRad(Math.min(89.9,l.angle));a.penumbra=l.softness}
   if(a.isRectAreaLight){
    a.width=Math.abs(a.scale.x)*(l.type==='disk'?l.radius*2:l.width)
    a.height=Math.abs(a.scale.y)*(l.type==='area'?l.height:l.radius*2)
   }
   if(a.shadow){
    a.castShadow=!!l.shadow&&shadows++<4
    a.shadow.mapSize.set(a.isPointLight?512:1024,a.isPointLight?512:1024)
    a.shadow.bias=-.0002;a.shadow.normalBias=.001*S
    a.shadow.radius=a.isDirectionalLight?Math.max(1,l.angle*3):Math.max(1,20*l.radius/S)
    const c=a.shadow.camera
    c.near=.0005*S;c.far=Math.max(S*30,a.position.length()*3)
    if(a.isDirectionalLight)Object.assign(c,{left:-S,right:S,top:S,bottom:-S,near:-c.far})
    c.updateProjectionMatrix()
   }
  }
  this.guide(g.helpers&&!v.locked?v.selected:null)
 }
 guide(o){
  const h=this.helper,a=this.units.get(o),l=o?.userData.light
  h.visible=!!a?.visible&&l.type!=='dome'
  if(!h.visible)return
  h.position.copy(a.position);h.quaternion.copy(a.quaternion)
  const s=this.view.step,k=[s,l.type,l.angle,l.radius,a.width,a.height].join('/')
  if(k===this.last)return
  this.last=k
  const pts=[],line=(...x)=>pts.push(...x)
  if(a.isRectAreaLight){
   const w=a.width/2,b=a.height/2
   for(const i of [-1,1])line(-w,i*b,0,w,i*b,0,i*w,-b,0,i*w,b,0)
  }else{
   const z=a.isSpotLight?-s*1.25:0,r=z?Math.min(s*4,-z*Math.tan(a.angle)):Math.max(s*.15,l.radius)
   for(let i=0;i<32;i++){
    const t=i*Math.PI/16,u=(i+1)*Math.PI/16,x=r*Math.cos(t),y=r*Math.sin(t)
    line(x,y,z,r*Math.cos(u),r*Math.sin(u),z)
    if(i%8===0)line(0,0,0,x,y,z)
   }
  }
  if(!a.isPointLight)line(0,0,0,0,0,-s*.7)
  h.geometry.dispose();h.geometry=new T.BufferGeometry()
  h.geometry.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 }
}
