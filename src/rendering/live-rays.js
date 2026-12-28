import * as T from 'three'

// Keep the shaded scene separate from the ray buffer. Dropping the ray budget
// must not make text, picking or tool handles in the viewport unreadable.
const budgets=[
 [340000, 85000, 7, 3],
 [580000,145000,10, 4],
 [990000,245000,14, 5],
 [1536000,405000,18, 6],
 [2100000,660000,24, 8]
]
export function rayBudget(width,height,level){
 const [sceneLimit,rayLimit,steps,contact]=budgets[level]
 const size=(limit,k)=>{
  const scale=Math.min(k,Math.sqrt(limit/Math.max(1,width*height)),3072/Math.max(1,width,height))
  return [Math.max(1,Math.floor(width*scale)),Math.max(1,Math.floor(height*scale))]
 }
 return {scene:size(sceneLimit,1),rays:size(rayLimit,.78),steps,contact}
}

export class FrameMeter{
 constructor(){this.level=2;this.last=null;this.start=0;this.frames=0;this.fast=0}
 sample(now){
  // Idle time between editor gestures is not a slow render.
  if(this.last===null||now-this.last>600){
   this.last=this.start=now;this.frames=this.fast=0;return
  }
  this.last=now;this.frames++
  const dt=now-this.start
  if(dt<650)return
  const fps=1000*this.frames/dt
  this.frames=0;this.start=now
  if(fps<29)this.level=Math.max(0,this.level-1)
  this.fast=fps>49?this.fast+1:0
  if(this.fast>=3){this.fast=0;this.level=Math.min(this.level+1,budgets.length-1)}
  return Math.round(fps)
 }
}

const vertexShader=`
varying vec2 at;
void main(){
 at=position.xy*.5+.5;
 gl_Position=vec4(position.xy,0.,1.);
}`

const rayShader=`
varying vec2 at;
uniform sampler2D radiance, depthMap;
uniform mat4 proj, invProj;
uniform vec2 pixel;
uniform vec3 toKey;
uniform float contactPower, span;
uniform int nSteps, nNear;
uniform bool orthographic, hdr;

vec3 pointAt(vec2 uv,float z){
 vec4 v=invProj*vec4(vec3(uv,z)*2.-1.,1.);
 return v.xyz/v.w;
}
vec3 samplePoint(vec2 uv){
 return pointAt(uv,texture2D(depthMap,uv).r);
}
// Project a ray segment from view coordinates. Compare its positive linear
// depth with the visible surface at each tap. An edge miss keeps the original
// material and environment map, rather than inventing off-screen geometry.
vec3 march(vec3 p,vec3 dir,float limit,float dx,int steps){
 vec4 a=proj*vec4(p,1.),b=proj*vec4(dir*limit,0.);
 float previous=0.;
 for(int i=1;i<=24;i++){
  if(i>steps)break;
  float u=float(i)/float(steps);
  float t=u*(.15+.85*u);
  vec4 q=a+t*b;
  if(q.w<=0.||q.z < -q.w||q.z>q.w)break;
  vec2 hit=q.xy*(.5/q.w)+.5;
  vec2 border=min(hit,1.-hit);
  float edge=min(border.x,border.y);
  if(edge<=0.)break;
  float z=texture2D(depthMap,hit).x;
  float ndc=z*2.-1.;
  float viewZ=(proj[3][2]-ndc*proj[3][3])/(proj[2][2]-ndc*proj[2][3]);
  float delta=-p.z-dir.z*t*limit-viewZ;
  float thickness=1.6*dx+.62*(t-previous)*limit;
  if(z<1.&&delta>.12*dx&&delta<thickness){
   float weight=smoothstep(.0,.046,edge)*(1.-smoothstep(.42,1.,t));
   return vec3(hit,weight);
  }
  previous=t;
 }
 return vec3(0.);
}
void main(){
 gl_FragColor=vec4(0.,0.,0.,1.);
 // Snap to a pixel center so depth and material samples agree on edges.
 vec2 uv=(floor(at/pixel)+.5)*pixel;
 float z=texture2D(depthMap,uv).x;
 if(z>=1.)return;
 vec3 p=pointAt(uv,z);
 vec3 viewDir=orthographic?vec3(0.,0.,1.):normalize(-p);
 vec3 left=p-samplePoint(uv-vec2(pixel.x,0.));
 vec3 right=samplePoint(uv+vec2(pixel.x,0.))-p;
 vec3 lower=p-samplePoint(uv-vec2(0.,pixel.y));
 vec3 upper=samplePoint(uv+vec2(0.,pixel.y))-p;
 vec3 dx=dot(left,left)<dot(right,right)?left:right;
 vec3 dy=dot(lower,lower)<dot(upper,upper)?lower:upper;
 vec3 normal=cross(dx,dy);
 if(dot(normal,normal)<1.e-26)return;
 normal=normalize(normal);
 float cosine=clamp(dot(viewDir,normal),0.,1.);
 if(cosine<.035)return;
 float stepWidth=2.*pixel.y*(orthographic?1.:-p.z)/proj[1][1];
 vec3 start=p+normal*(stepWidth*.8);
 float occ=0.;
 float lit=dot(normal,toKey);
 if(contactPower>0.&&lit>.12){
  vec3 hit=march(start,toKey,min(span*.018,stepWidth*23.),stepWidth,nNear);
  occ=contactPower*smoothstep(.12,.52,lit)*hit.z;
 }
 // The opaque shader stores a reflectance mask above 1 in the HDR alpha.
 float mask=hdr?clamp(texture2D(radiance,uv).a-1.,0.,1.):.2;
 float spec=0.;vec3 light=vec3(0.);
 if(mask>.035){
  vec3 r=reflect(-viewDir,normal);
  vec3 hit=march(start,r,min(span*.64,stepWidth*275.),stepWidth,nSteps);
  if(hit.z>0.){
   float grazing=pow(1.-cosine,3.);
   spec=mask*hit.z*(.21+.38*grazing);
   light=min(texture2D(radiance,hit.xy).rgb,vec3(3.2));
  }
 }
 gl_FragColor=vec4(light*spec,(1.-spec)*(1.-occ));
}`

const compositeShader=`
varying vec2 at;
uniform sampler2D radiance, effects, depthMap;
uniform vec2 rayPixel;
void main(){
 vec4 c=texture2D(radiance,at);
 float z=texture2D(depthMap,at).x;
 if(z<1.){
  vec4 effect=texture2D(effects,at);
  vec2 nearest=(floor(at/rayPixel)+.5)*rayPixel;
  float dz=abs(texture2D(depthMap,nearest).x-z);
  float keep=1.-smoothstep(.000002,.00003,dz);
  c.rgb=mix(c.rgb,c.rgb*effect.a+effect.rgb,keep);
 }
 gl_FragColor=vec4(c.rgb,min(1.,c.a));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`

// A single pass produces radiance, depth and the reflection mask. Preserve
// custom shaders, transmission and transparency, including editor helpers.
function pbrMask(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
  #include <opaque_fragment>
  gl_FragColor.a=1.+(.5+.50*metalnessFactor)*(1.-smoothstep(.12,.75,roughnessFactor));
 `)
}
function decorate(m,registry){
 if(!m?.isMeshStandardMaterial||m.transparent||m.transmission||m.premultipliedAlpha||
  m.onBeforeCompile!==T.Material.prototype.onBeforeCompile||registry.has(m))return
 registry.add(m)
 m.onBeforeCompile=pbrMask
 m.needsUpdate=true
}

function fullscreen(fragmentShader,uniforms,toneMapped){
 return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,toneMapped,depthTest:false,depthWrite:false,blending:T.NoBlending})
}
export class LiveRays{
 constructor(renderer){
  this.meter=new FrameMeter()
  this.decorated=new Set()
  this.size=new T.Vector2()
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  depthTexture.minFilter=depthTexture.magFilter=T.NearestFilter
  const type=hdr?T.HalfFloatType:T.UnsignedByteType
  this.base=new T.WebGLRenderTarget(1,1,{depthTexture,type})
  this.effects=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type})
  this.screen=new T.Scene()
  this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
  this.uniforms={
   radiance:{value:this.base.texture},effects:{value:this.effects.texture},depthMap:{value:depthTexture},
   proj:{value:null},invProj:{value:null},pixel:{value:new T.Vector2()},rayPixel:{value:new T.Vector2()},
   toKey:{value:new T.Vector3()},hdr:{value:hdr},span:{value:1},contactPower:{value:0},
   nSteps:{value:14},nNear:{value:5},orthographic:{value:false}
  }
  this.cast=fullscreen(rayShader,this.uniforms,false)
  this.combine=fullscreen(compositeShader,this.uniforms,true)
  const tri=new T.BufferGeometry()
  tri.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  this.quad=new T.Mesh(tri,this.cast);this.quad.frustumCulled=false
  this.screen.add(this.quad)
 }
 clearMaterials(){
  for(const m of this.decorated)if(m.onBeforeCompile===pbrMask){delete m.onBeforeCompile;m.needsUpdate=true}
  this.decorated.clear()
 }
 draw(view){
  const {renderer:r,scene,camera:c}=view,u=this.uniforms
  let key=view.key
  // Follow the brightest shadow-casting sun when the scene supplies one.
  for(const light of view.lighting?.units?.values()||[]){
   if(light.isDirectionalLight&&light.visible&&light.castShadow&&light.intensity>key.intensity)key=light
  }
  const fps=this.meter.sample(performance.now())
  if(fps!==undefined){view.rayFPS=fps;view.onLiveStats?.(fps)}
  const {x:w,y:h}=r.getDrawingBufferSize(this.size)
  const budget=rayBudget(w,h,view.low?0:this.meter.level)
  this.base.setSize(...budget.scene);this.effects.setSize(...budget.rays)
  u.pixel.value.set(1/this.base.width,1/this.base.height)
  u.rayPixel.value.set(1/this.effects.width,1/this.effects.height)
  u.proj.value=c.projectionMatrix;u.invProj.value=c.projectionMatrixInverse
  u.nSteps.value=budget.steps;u.nNear.value=budget.contact
  u.span.value=view.size;u.orthographic.value=!!c.isOrthographicCamera
  u.contactPower.value=view.doc.lighting.shadows?Math.min(.18,Math.max(0,key.intensity)*.085):0
  if(u.hdr.value)scene.traverseVisible(o=>{
   if(!o.isMesh)return
   if(Array.isArray(o.material)){for(const m of o.material)decorate(m,this.decorated)}
   else decorate(o.material,this.decorated)
  })
  const target=r.getRenderTarget(),prior=r.debug?.onShaderError
  let failed=false
  if(r.debug)r.debug.onShaderError=(...args)=>{failed=true;prior?.(...args)}
  try{
   r.setRenderTarget(this.base);r.render(scene,c)
   u.toKey.value.subVectors(key.position,key.target.position).transformDirection(c.matrixWorldInverse)
   r.setRenderTarget(this.effects);this.quad.material=this.cast;r.render(this.screen,this.camera)
   r.setRenderTarget(target);this.quad.material=this.combine;r.render(this.screen,this.camera)
  }finally{
   if(r.debug)r.debug.onShaderError=prior
   if(r.getRenderTarget()!==target)r.setRenderTarget(target)
  }
  if(failed)throw Error('El controlador WebGL no compiló el modo de rayos en pantalla.')
 }
 dispose(){
  this.clearMaterials()
  this.cast.dispose();this.combine.dispose();this.quad.geometry.dispose()
  this.base.dispose();this.effects.dispose()
 }
}
