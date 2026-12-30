import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {TransformControls} from 'three/addons/controls/TransformControls.js'
import {SoftwareViewer} from './software.js'
import {Selection} from './selection.js'
import {AmbientPass,ambientSettings} from './ambient.js'
import {Lighting} from './lighting.js'
import {disposeWaterBuffer} from '../physics/fluids/water-optics.js'
import {LiveRays} from './live-rays.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
const V=T.Vector3, tmp=new V(), rad=Math.PI/180
function gridMesh(){
 const grid=new T.Mesh(new T.PlaneGeometry(2000,2000),new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{stepSize:{value:1},zup:{value:1}},
  vertexShader:`varying vec3 v; void main(){vec4 w=modelMatrix*vec4(position,1.);v=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`varying vec3 v;uniform float stepSize;uniform float zup;
    float line(vec2 p){vec2 d=max(fwidth(p),vec2(.00001));vec2 g=abs(fract(p-.5)-.5)/d;return 1.-min(min(g.x,g.y),1.);}
    void main(){vec2 p=mix(v.xz,v.xy,zup)/stepSize;
     float f=1.-smoothstep(8.,45.,length(v-cameraPosition)/stepSize);
     vec2 o=abs(p)/max(fwidth(p),vec2(.00001));
     vec3 col=vec3(.62,.67,.73);
     float a=.119*line(p*2.)+.123*line(p*.4);
     if(o.x<1.1){col=mix(vec3(.24,.43,.72),vec3(.32,.68,.39),zup);a=.59*(1.-smoothstep(.15,1.1,o.x));}
     if(o.y<1.1){col=vec3(.86,.30,.28);a=.61*(1.-smoothstep(.15,1.1,o.y));}
     gl_FragColor=vec4(col,a*f); }`
 }))
 grid.material.toneMapped=false
 return grid
}
function shadowTexture(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const ctx=canvas.getContext('2d')
 const g=ctx.createRadialGradient(128,128,0,128,128,128)
 for(const [t,a] of [[0,.89],[.49,.74],[.63,.43],[.75,.18],[.88,.049],[1,0]])g.addColorStop(t,'rgba(4,6,9,'+a+')')
 ctx.fillStyle=g;ctx.fillRect(0,0,256,256)
 return new T.CanvasTexture(canvas)
}
export class Viewer{
 constructor(host,events){
  this.host=host;this.events=events
  this.scene=new T.Scene()
  const forceCPU=new URLSearchParams(location.search).get('viewer')==='cpu'
  try{
   const canvas=document.createElement('canvas'),context=forceCPU?null:canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})
   if(context)this.renderer=new T.WebGLRenderer({canvas,context,antialias:true,alpha:true})
  }catch{}
  if(!this.renderer){this.software=true;this.renderer=new SoftwareViewer(this)}
  const r=this.renderer
  this.liveRays=false;this.rayFPS=0
  r.domElement.id='stage';host.prepend(r.domElement)
  r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap
  r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.04
  if(!this.software){
   const pmrem=new T.PMREMGenerator(r),env=new RoomEnvironment()
   this.scene.environment=pmrem.fromScene(env,.04).texture;env.dispose();pmrem.dispose()
  }
  this.scene.environmentIntensity=.82;this.lighting=new Lighting(this)
  const key=this.key=new T.DirectionalLight(0xfff1de,2.4)
  key.castShadow=true;key.shadow.mapSize.set(2048,2048)
  key.shadow.radius=4
  const rim=this.rim=new T.DirectionalLight(0xd5e4ff,2.8)
  const fill=this.fill=new T.DirectionalLight(0xe4eeff,.93)
  this.lights=new T.Group();this.lights.add(key,rim,fill,key.target,rim.target,fill.target)
  this.grid=gridMesh()
  this.floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.ShadowMaterial({opacity:.34,depthWrite:false,transparent:true}))
  this.floor.receiveShadow=true;this.floor.renderOrder=1
  this.ambientOcclusion=ambientSettings()
  this.ao=new T.Mesh(new T.PlaneGeometry(3.42,3.42),new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,opacity:.99,depthWrite:false}))
  this.ao.renderOrder=2
  this.scene.add(this.grid,this.lights,this.floor,this.ao)
  this.ray=new T.Raycaster();this.mode='translate';this.shade='material';this.space='world'
  this.selectionProxy=new WeakMap()
  this.selection=new Selection(this.selectionProxy)
  this.neutral=new T.MeshStandardMaterial({color:'#adb4be',roughness:.65,side:T.DoubleSide})
  this.wire=new T.MeshBasicMaterial({color:'#bdc7d7',wireframe:true,transparent:true,opacity:.44})
  this.camera=new T.PerspectiveCamera(33,1,.01,1000)
  this.setCamera('perspective')
  this.tr=new TransformControls(this.camera,r.domElement)
  this.tr.setSize(.67);this.tr.setColors('#f34c53','#6ecb74','#458eff','#ffb33f')
  this.scene.add(this.tr.getHelper())
  this.tr.addEventListener('dragging-changed',e=>{this.orbit.enabled=!e.value;this.drag=e.value;if(e.value){this.wasDrag=true;if(!this.ik)events.before()}else if(!this.ik)events.after()})
  this.tr.addEventListener('objectChange',()=>{if(this.ik)this.ik();else events.move();this.invalidate()})
  this.tr.addEventListener('change',()=>this.invalidate())
  let down
  r.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];this.wasDrag=this.drag})
  r.domElement.addEventListener('pointerup',e=>{
   if(!down||this.wasDrag||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4||e.button!==0||this.locked)return
   events.pick(this.pick(e),e)
  })
  r.domElement.addEventListener('contextmenu',e=>{e.preventDefault();if(!this.locked&&down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<4)events.context(this.pick(e),e)})
  this.resize=new ResizeObserver(()=>this.layout());this.resize.observe(host);this.layout()
  this.invalidate()
 }
 setCamera(type){
  const before=this.camera,prev=this.orbit,target=prev?.target.clone()||new V()
  const ortho=type==='orthographic'
  const dist=before.position.distanceTo(target)||10
  this.camera=ortho?new T.OrthographicCamera(-1,1,1,-1,.001,10000):new T.PerspectiveCamera(33,1,.01,10000)
  this.camera.up.copy(this.up||new V(0,0,1))
  this.camera.position.copy(before.position)
  this.orthoH=dist*Math.tan(16.5*rad)
  if(before.isOrthographicCamera)this.camera.position.sub(target).divideScalar(before.zoom).add(target)
  prev?.dispose()
  const orbit=this.orbit=new OrbitControls(this.camera,this.renderer.domElement)
  orbit.target.copy(target);orbit.zoomToCursor=true;orbit.enableDamping=false
  orbit.screenSpacePanning=true;orbit.minDistance=.0001
  orbit.addEventListener('change',()=>this.invalidate())
  if(this.tr)this.tr.camera=this.camera
  this.layout();orbit.update()
 }
 layout(){
  const {clientWidth:w,clientHeight:h}=this.host
  if(!w||!h)return
  this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,this.low?1:1.75))
  this.renderer.setSize(w,h,false)
  const c=this.camera
  if(c.isPerspectiveCamera)c.aspect=w/h
  else {c.top=this.orthoH;c.bottom=-c.top;c.right=c.top*w/h;c.left=-c.right}
  c.updateProjectionMatrix();this.invalidate()
 }
 load(doc){
  disposeWaterBuffer(this.renderer)
  this.livePass?.clearMaterials()
  this.select(null)
  if(this.root){
   this.doc?.urls?.forEach(url=>URL.revokeObjectURL(url));this.scene.remove(this.root)
   this.root.traverse(o=>{if(o.isMesh){o.geometry.dispose();const ms=o.realMat||o.material;for(const m of [].concat(ms))if(m!==this.neutral&&m!==this.wire)m.dispose()}})
  }
  this.doc=doc;this.root=doc.root;this.scene.add(doc.root)
  this.up=doc.axis==='Z'?new V(0,0,1):new V(0,1,0)
  this.setCamera('perspective')
  const z=doc.axis==='Z'
  this.grid.material.uniforms.zup.value=z?1:0
  this.grid.rotation.x=this.floor.rotation.x=z?0:-Math.PI/2
  const bounds=new T.Box3().setFromObject(doc.root),c=bounds.getCenter(new V()),s=Math.max(...bounds.getSize(new V()).toArray())||5
  this.size=s
  this.step=10**Math.round(Math.log10(s/5))
  this.grid.material.uniforms.stepSize.value=this.step;this.grid.scale.setScalar(this.step)
  this.floor.scale.setScalar(s)
  this.ao.visible=!!doc.demo;this.ao.position.set(-.93,0,.001)
  this.key.position.set(-.54,-.74,1.34);this.rim.position.set(.56,.64,.84);this.fill.position.set(.82,-.67,.31)
  for(const light of [this.key,this.rim,this.fill]){
   if(!z)light.position.applyAxisAngle(new V(1,0,0),-Math.PI/2)
   light.position.multiplyScalar(s*1.7).add(c);light.target.position.copy(c)
  }
  Object.assign(this.key.shadow.camera,{left:-s*.87,right:s*.87,top:s*.87,bottom:-s*.87,near:.001*s,far:s*6})
  this.key.shadow.camera.updateProjectionMatrix();this.key.shadow.bias=-.0002;this.key.shadow.normalBias=.0015*s
  this.setShading(this.shade)
  this.home()
 }
 home(){
  const z=this.doc.axis==='Z'
  this.camera.position.copy(this.orbit.target).add(z?new V(.43,-1,.37):new V(.61,.44,1))
  this.focus()
 }
 focus(o=this.root){
  const b=new T.Box3().setFromObject(o||this.root)
  const size=b.getSize(new V()),c=b.getCenter(new V())
  let s=Math.max(...size.toArray())||this.size
  if(b.isEmpty()&&o&&o!==this.root)o.getWorldPosition(c)
  const camera=this.camera,dir=camera.position.clone().sub(this.orbit.target).normalize()
  const asp=this.host.clientWidth/this.host.clientHeight||1
  const demo=o===this.root&&this.doc.demo
  const fit=demo?Math.max(1,1.09/asp):Math.max(1,1/asp)
  const half=s*(demo?.623:.795)*fit
  if(demo)c.set(-.055,0,2.46)
  this.orbit.target.copy(c)
  camera.position.copy(dir).multiplyScalar(half/Math.tan(16.5*rad)).add(c)
  camera.near=Math.max(s*.0005,.000001);camera.far=Math.max(s,this.size)*900
  this.orthoH=half;camera.zoom=1;this.layout();this.orbit.update()
 }
 orient(axis){
  const cam=this.camera,dist=cam.position.distanceTo(this.orbit.target)
  const dir=new V();dir[axis.slice(-1).toLowerCase()]=axis.startsWith('-')?-1:1
  if(Math.abs(dir.dot(this.up))>.999)dir.add(this.doc.axis==='Z'?new V(0,-.00001,0):new V(0,0,.00001))
  cam.position.copy(this.orbit.target).addScaledVector(dir,dist);this.orbit.update();this.invalidate()
 }
 pick(e){
  if(this.wiringOnly)return this.selected||null
  const b=this.renderer.domElement.getBoundingClientRect()
  this.ray.setFromCamera(new T.Vector2(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height),this.camera)
  const list=[];this.root.traverseVisible(o=>{if(o.isMesh)list.push(o)})
  this.pickedFace=this.ray.intersectObjects(list,false)[0]
  let obj=this.pickedFace?.object
  if(obj?.parent.userData.part&&!e.altKey)obj=obj.parent
  return obj||null
 }
 setShading(mode){
  this.shade=mode
  this.root.traverse(o=>{
   if(!o.isMesh)return
   if(o.realMat){o.material=o.realMat;delete o.realMat}
   if(mode!=='material'){o.realMat=o.material;o.material=mode==='wire'?this.wire:this.neutral}
   o.castShadow=mode!=='wire'&&!(o.material?.transparent&&o.material.opacity<.2);o.receiveShadow=true
  })
  this.invalidate()
 }
 select(o,parts=null){
  this.selected=o;this.selectedParts=parts
  this.selection.set(this.locked?[]:parts||(o&&!o.userData.joint?[o]:[]))
  this.setTool(this.mode)
 }
 setTool(mode){
  this.mode=mode
  if(mode==='select'||!this.selected||this.locked||!this.selected.visible||this.selected.userData.joint)this.tr.detach()
  else{this.tr.setMode(mode);this.tr.attach(this.selected)}
  this.invalidate()
 }
 setSnap(s){
  this.snap=s;this.tr.setTranslationSnap(s?this.step*.25:null);this.tr.setRotationSnap(s?15*rad:null);this.tr.setScaleSnap(s?.1:null)
 }
 lock(b){this.locked=b;this.select(this.selected,this.selectedParts)}
 setLiveRays(on){
  const enabled=!!on&&!this.software
  if(enabled===this.liveRays)return this.liveRays
  if(enabled)this.livePass=new LiveRays(this.renderer)
  else{this.livePass?.dispose();this.livePass=null}
  this.liveRays=enabled;this.rayFPS=0;this.invalidate()
  this.onLiveStats?.(0)
  return enabled
 }
 invalidate(){this.dirty=true}
 draw({selection=true}={}){
  if(selection&&!this.dirty)return
  this.dirty=!selection
  this.root.updateMatrixWorld(true)
  this.lighting.sync()
  const helper=this.tr.getHelper(),show=helper.visible,enabled=this.selection.visible
  if(!selection)helper.visible=this.selection.visible=false
  try{
   this.selection.sync()
   if(this.liveRays&&this.shade!=='wire'){
    try{this.livePass.draw(this)}
    catch(e){this.setLiveRays(false);console.warn('Se desactivaron los rayos del visor.',e);this.renderer.render(this.scene,this.camera)}
   }else this.renderer.render(this.scene,this.camera)
   if(!this.software&&this.ambientOcclusion.enabled&&this.ambientOcclusion.strength>0&&this.shade!=='wire'&&!this.wiringOnly){
    try{
     this.ambientPass??=new AmbientPass()
     this.ambientPass.draw(this)
    }catch(error){
     this.ambientPass?.dispose();this.ambientPass=null
     this.ambientOcclusion.enabled=false;this.ambientChanged?.()
     console.warn('Ambient occlusion disabled',error)
    }
   }
   if(!this.software)this.selection.draw(this)
  }finally{
   if(!selection){helper.visible=show;this.selection.visible=enabled}
  }
  this.axes()
  this.syncSnap?.()
 }
 axes(){
  const el=document.querySelector('#axes')
  if(!el)return
  const items=[]
  const q=this.camera.quaternion.clone().invert()
  for(let i=0;i<3;i++)for(let j of [-1,1]){
   const axis='XYZ'[i],col=['#ff6469','#78d878','#579cff'][i]
   const v=tmp.set(0,0,0).setComponent(i,j).applyQuaternion(q)
   const x=45+v.x*30,y=45-v.y*30,r=j===1?9.5:4.7
   items.push([v.z,`<g data-axis="${j===1?'':'-'}${axis}"><path stroke="${col}" opacity="${j===1?1:.6}" stroke-width="1.7" d="M45 45 L${x} ${y}"/><circle fill="${j===1?col:'#32343a'}" stroke="${col}" cx="${x}" cy="${y}" r="${r}"/>${j===1?`<text x="${x}" y="${y+4}" text-anchor="middle" fill="#14171d" font-weight="750" font-size="12">${axis}</text>`:''}</g>`])
  }
  el.innerHTML=items.sort((a,b)=>a[0]-b[0]).map(a=>a[1]).join('')
 }
}
