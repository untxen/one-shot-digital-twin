import * as T from 'three'

const key='easy-twin.ambient-occlusion.v1'
export const defaults={enabled:true,radius:.35,strength:1}
export function settings(input={},search=''){
 const clip=(value,min,max,fallback)=>Number.isFinite(value)?Math.max(min,Math.min(value,max)):fallback
 const override=new URLSearchParams(search).get('ao')
 return {enabled:override==='0'?false:override==='1'?true:typeof input?.enabled==='boolean'?input.enabled:true,
  radius:clip(input?.radius,.02,2,defaults.radius),strength:clip(input?.strength,0,2,defaults.strength)}
}
export function ambientSettings(){
 let stored
 try{stored=JSON.parse(localStorage.getItem(key))}catch{}
 return settings(stored,globalThis.location?.search)
}
export function storeAmbient(options){
 try{localStorage.setItem(key,JSON.stringify(settings(options)))}catch{}
}

// A full depth pass at desktop resolution keeps contact edges stable. Only
// the sampling pass is reduced first. Both targets have a hard pixel budget.
export function ambientBudget(width,height,low=false){
 const size=n=>{
  const k=Math.min(1,Math.sqrt(n/Math.max(1,width*height)))
  return [Math.max(1,Math.round(width*k)),Math.max(1,Math.round(height*k))]
 }
 return {depth:size(low?620000:1800000),ao:size(low?230000:770000)}
}
const vertexShader=`
 varying vec2 at;
 void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`
const common=`
 varying vec2 at;
 uniform sampler2D depths;
 uniform mat4 inverseLens;
 uniform vec2 texel;
 uniform float radius;
 float zView(float depth){
  float z=2.*depth-1.;
  return (z*inverseLens[2].z+inverseLens[3].z)/(z*inverseLens[2].w+inverseLens[3].w);
 }
`
const ambient=common+`
 uniform float projScale;
 uniform bool ortho;
 uniform int samples;
 vec3 unproject(vec2 uv,float depth){
  vec4 v=inverseLens*vec4(uv*2.-1.,depth*2.-1.,1.);
  return v.xyz/v.w;
 }
 vec3 positionAt(vec2 uv){return unproject(uv,texture2D(depths,uv).r);}
 vec3 derivative(vec2 uv,vec2 axis,vec3 p){
  vec3 a=p-positionAt(uv-axis),b=positionAt(uv+axis)-p;
  // A central difference cancels depth quantization on flat, angled panels.
  // At a silhouette keep only the neighbor on this side of the discontinuity.
  vec3 nearSide=abs(a.z)<abs(b.z)?a:b;
  return abs(a.z-b.z)<.55*length(nearSide)?(a+b)*.5:nearSide;
 }
 void main(){
  vec2 uv=(floor(at/texel)+.5)*texel;
  float d=texture2D(depths,uv).r;
  gl_FragColor=vec4(0.,0.,0.,1.);
  if(d>=.99999994)return;
  vec3 pos=unproject(uv,d);
  vec3 x=derivative(uv,vec2(texel.x,0.),pos);
  vec3 y=derivative(uv,vec2(0.,texel.y),pos);
  vec3 n=cross(x,y);
  float area=length(n);
  if(area<=1.e-16)return;
  n/=area;
  float pixels=radius*projScale/(ortho?1.:max(-pos.z,.000001));
  if(pixels<1.5)return;
  // Interleaved gradient noise is spatial only. Holding a camera still does
  // not shimmer. A spiral weights the region next to the contact most.
  float rng=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float angle=6.2831853*rng;
  vec2 dir=vec2(cos(angle),sin(angle));
  float total=0.;
  float bias=radius*.0012;
  for(int i=0;i<24;i++){
   if(i>=samples)break;
   float t=(float(i)+.5)/float(samples);
   vec2 tap=uv+texel*round(dir*max(1.25,t*min(96.,pixels)));
   dir=mat2(-.737368879,.675490294,-.675490294,-.737368879)*dir;
   if(min(tap.x,tap.y)<=0.||max(tap.x,tap.y)>=1.)continue;
   float z=texture2D(depths,tap).r;
   if(z>=.99999994)continue;
   vec3 delta=unproject(tap,z)-pos;
   float len=length(delta);
   float cosine=(dot(n,delta)-bias)/max(len,1.e-7);
   total+=max(0.,cosine-.052)*(1.-smoothstep(.12,1.,len/radius));
  }
  gl_FragColor.r=clamp(2.12*total/float(samples),0.,1.);
 }
`
const resolve=common+`
 uniform sampler2D obscurance;
 uniform vec2 pixel;
 uniform float strength;
 void main(){
  float d=texture2D(depths,at).r;
  if(d>=.99999994)discard;
  float center=zView(d);
  float threshold=max(radius*.065,abs(center)*.0004);
  float sum=0.,weight=0.;
  // Keep the near surface from bleeding into a distant wall or the sky.
  vec2 base=floor(at/pixel)+.5;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   vec2 uv=(base+vec2(float(x),float(y)))*pixel;
   float dz=abs(zView(texture2D(depths,uv).r)-center);
   float k=(x==0?2.:1.)*(y==0?2.:1.)*(1.-smoothstep(0.,threshold,dz));
   sum+=k*texture2D(obscurance,uv).r;
   weight+=k;
  }
  float k=1.-min(.52,strength*sum/max(weight,.001));
  gl_FragColor=vec4(k,k,k,1.);
 }
`

// The regular viewer renders ACES, anti-aliasing, water and overlays directly
// to the canvas. Multiplying its RGB preserves both alpha and the depth used
// by the selection pass. Live rays already provide a reusable depth texture.
export class AmbientPass{
 constructor(){
  const depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  depthTexture.minFilter=depthTexture.magFilter=T.NearestFilter
  const options={format:T.RedFormat,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false}
  this.depth=new T.WebGLRenderTarget(1,1,{...options,depthTexture})
  this.factor=new T.WebGLRenderTarget(1,1,{...options,depthBuffer:false})
  this.override=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false})
  this.screen=new T.Scene()
  this.cam=new T.Camera()
  this.size=new T.Vector2()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const uniforms=this.uniforms={depths:{value:null},obscurance:{value:this.factor.texture},
   inverseLens:{value:new T.Matrix4()},texel:{value:new T.Vector2()},pixel:{value:new T.Vector2()},
   strength:{value:1},radius:{value:.35},samples:{value:24},projScale:{value:1},ortho:{value:false}}
  const shader={uniforms,vertexShader,depthTest:false,depthWrite:false,toneMapped:false}
  this.evaluate=new T.ShaderMaterial({...shader,fragmentShader:ambient,blending:T.NoBlending})
  this.apply=new T.ShaderMaterial({...shader,fragmentShader:resolve,transparent:true,
   blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,
   blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
  this.quad=new T.Mesh(geo,this.evaluate)
  this.quad.frustumCulled=false;this.screen.add(this.quad)
 }
 depthPass(view,size){
  const {scene,renderer:r,camera}=view,helper=view.tr.getHelper()
  const {background,overrideMaterial}=scene,shadows=r.shadowMap.enabled,visible=helper.visible
  const masked=[]
  try{
   helper.visible=false
   scene.background=null;scene.overrideMaterial=this.override
   scene.traverseVisible(o=>{
    const m=o.material
    if(!m&&!o.isLight)return
    if(o.isMesh&&(Array.isArray(m)?m.some(opaque):opaque(m)))return
    masked.push(o.layers,o.layers.mask);o.layers.mask=0
   })
   r.shadowMap.enabled=false
   this.depth.setSize(...size);r.setRenderTarget(this.depth)
   r.render(scene,camera)
  }finally{
   for(let i=0;i<masked.length;i+=2)masked[i].mask=masked[i+1]
   helper.visible=visible;scene.background=background;scene.overrideMaterial=overrideMaterial
   r.shadowMap.enabled=shadows
  }
  return this.depth
 }
 draw(view){
  const {renderer:r,ambientOcclusion:config,camera}=view
  const {x:w,y:h}=r.getDrawingBufferSize(this.size)
  if(!w||!h)return
  const {depth,ao}=ambientBudget(w,h,view.low)
  const target=r.getRenderTarget(),auto=r.autoClear,debug=r.debug?.onShaderError
  let failed=false
  try{
   if(r.debug)r.debug.onShaderError=(...args)=>{failed=true;debug?.(...args)}
   r.autoClear=true
   const frame=view.liveRays?view.livePass.base:this.depthPass(view,depth)
   const u=this.uniforms
   u.depths.value=frame.depthTexture
   u.texel.value.set(1/frame.width,1/frame.height)
   u.pixel.value.set(1/ao[0],1/ao[1])
   u.inverseLens.value.copy(camera.projectionMatrixInverse)
   u.projScale.value=.5*frame.height*camera.projectionMatrix.elements[5]
   u.ortho.value=!!camera.isOrthographicCamera
   u.samples.value=view.low?10:24
   u.radius.value=config.radius/(view.doc.unit||1)
   u.strength.value=config.strength
   this.factor.setSize(...ao)
   this.quad.material=this.evaluate;r.setRenderTarget(this.factor);r.render(this.screen,this.cam)
   if(!failed){
    r.setRenderTarget(target);r.autoClear=false
    this.quad.material=this.apply;r.render(this.screen,this.cam)
   }
  }finally{
   if(r.debug)r.debug.onShaderError=debug
   r.autoClear=auto
   if(r.getRenderTarget()!==target)r.setRenderTarget(target)
  }
  if(failed)throw Error('WebGL could not compile ambient occlusion.')
 }
 dispose(){
  for(const item of [this.depth,this.factor,this.override,this.evaluate,this.apply,this.quad.geometry])item.dispose()
 }
}
function opaque(m){return m?.visible&&m.depthWrite&&!m.transparent&&!m.transmission&&!m.isShaderMaterial}
