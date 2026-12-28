import * as T from 'three'

// Copy opaque colour once per frame, on the GPU. Unlike per-material
// transmission passes, this doesn't re-draw the plant for every bottle.
const buffers=new WeakMap()
const size=new T.Vector2(),eye=new T.Vector3()
function screen(renderer){
 let record=buffers.get(renderer)
 if(!record){
  record={frame:-1,ready:{value:0},texture:{value:null},pixel:{value:new T.Vector2(1,1)}}
  buffers.set(renderer,record)
 }
 return record
}
export function disposeWaterBuffer(renderer){
 const b=buffers.get(renderer)
 if(b){b.texture.value?.dispose();b.texture.value=null;b.ready.value=0;b.frame=-1}
}
export function captureBackground(renderer,scene,camera,geometry,material){
 if(!renderer?.isWebGLRenderer||!material?.transparent)return
 const b=screen(renderer),frame=renderer.info.render.frame
 if(b.frame===frame)return
 b.ready.value=0
 if(renderer.twinRefraction===false)return
 const target=renderer.getRenderTarget()
 if(target&&(!target.isWebGLRenderTarget||target.samples>0||target.isWebGLCubeRenderTarget))return
 if(target)size.set(target.width,target.height)
 else renderer.getDrawingBufferSize(size)
 const {x:w,y:h}=size
 if(w*h>8400000||w<2||h<2)return
 // Skip the copy for distant objects and the collapsed liquid layers.
 const r=(geometry.boundingSphere?.radius??.45)*this.matrixWorld.getMaxScaleOnAxis()
 const d=camera.isOrthographicCamera?1:Math.max(.01,eye.setFromMatrixPosition(this.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z*-1)
 if(r*camera.projectionMatrix.elements[5]/d<.027)return
 const type=target?.texture?.type||T.UnsignedByteType,old=b.texture.value
 if(!old||old.image.width!==w||old.image.height!==h||old.type!==type){
  old?.dispose()
  const t=b.texture.value=new T.FramebufferTexture(w,h)
  t.type=type;t.magFilter=t.minFilter=T.LinearFilter
  b.pixel.value.set(1/w,1/h)
 }
 b.frame=frame
 renderer.copyFramebufferToTexture(b.texture.value)
 b.ready.value=1
}
export function refractScreen(shader,renderer){
 const b=screen(renderer||shader)
 Object.assign(shader.uniforms,{twinReady:b.ready,twinScene:b.texture,twinPixel:b.pixel})
 shader.fragmentShader=`
 uniform float twinReady;
 uniform sampler2D twinScene;
 uniform vec2 twinPixel;
 // Shared water/air interface for the tank and all filling heads.
 const float nWater=1.333;
 const vec3 twinAbsorption=vec3(1.63,.66,.385);
 const vec3 twinTint=vec3(.105,.47,.544);
 float twinFresnel(float cosine){
  return .02037+.97963*pow(1.-clamp(cosine,0.,1.),5.);
 }
 float waterLight(vec2 p,float t){
  vec2 q=vec2(p.x*52.+sin(46.*p.y+t*2.513),p.y*64.+sin(47.*p.x-t*3.77));
  float d=sin(q.x+t*3.77)+.71*sin(q.y-t*2.513)+.46*cos(q.x+q.y-t*5.026);
  return exp(-d*d*13.);
 }
 vec3 twinBend(vec2 offset){
  vec2 uv=gl_FragCoord.xy*twinPixel;
  vec2 edge=min(uv,1.0-uv);
  vec2 weight=smoothstep(vec2(0.0),abs(offset)+.0001,edge);
  return texture2D(twinScene,clamp(uv+offset*weight,twinPixel,vec2(1.0)-twinPixel)).rgb;
 }
 `+shader.fragmentShader
}
// The deformed top and cylindrical wall share the same water volume. Keep the
// traced entry and exit in local metres. Only the last lookup uses screen UV.
const varyings=`
 varying vec3 waterPoint;
 varying vec3 waterN;
 varying vec3 waterToEye;
`
const declarations=`
 uniform mat4 modelViewMatrix;
 #ifndef USE_TRANSMISSION
 uniform mat4 projectionMatrix;
 #endif
 uniform float tankTime;
 uniform float tankActivity;
 uniform vec4 waterRings[4];
 vec2 smallRipples(vec2 p,float t){
  // Capillary waves riding on the large-scale solution. Zero mean slopes.
  vec2 slope=vec2(0.);
  slope+=vec2(.55,.84)*sin(dot(p,vec2(66.,101.))-18.22*t);
  slope+=vec2(-.83,.56)*sin(dot(p,vec2(-129.,87.))-20.106*t+.3);
  slope+=vec2(.92,.39)*sin(dot(p,vec2(217.,92.))-23.876*t);
  slope+=.55*vec2(.3,-.95)*sin(dot(p,vec2(112.,-357.))-38.956*t);
  slope*=.002+.012*tankActivity;
  for(int j=0;j<4;j++){
   vec2 d=p-waterRings[j].xy;
   float r=length(d),a=waterRings[j].z;
   float k=r-.36*a;
   slope+=d/max(.002,r)*cos(k*380.)*exp(-k*k*1550.)*waterRings[j].w;
  }
  return slope;
 }
 vec2 waterProject(vec3 p){
  vec4 q=projectionMatrix*modelViewMatrix*vec4(p,1.);
  return q.xy/max(.0001,q.w)*.5+.5;
 }
`
const normalCode=`
 vec3 eyeRay=normalize(waterToEye);
 vec3 wn=normalize(waterN);
 #ifdef TWIN_WAVE
  // A narrow meniscus climbs the inner wall. Ripples come from returning drops.
  wn.xy+=smallRipples(waterPoint.xy,tankTime)
     -waterPoint.xy*1.72*smoothstep(.229,.237,length(waterPoint.xy));
 #else
  wn=vec3(normalize(waterPoint.xy),0.);
 #endif
 wn=normalize(wn);
 if(dot(wn,eyeRay)<0.)wn=-wn;
 normal=normalize(mat3(modelViewMatrix)*wn);
`
const opticalCode=`
 if(twinReady>.5){
  const float radius=.2363;
  // Snell at entry. Solve the far intersection of the ray with the drum,
  // truncated by the metal floor. Refract at the back wall where possible.
  vec3 rayIn=refract(-eyeRay,wn,1./nWater);
  float aa=max(.00001,dot(rayIn.xy,rayIn.xy));
  float bb=dot(rayIn.xy,waterPoint.xy);
  float cc=min(0.,dot(waterPoint.xy,waterPoint.xy)-radius*radius);
  float wallDist=(sqrt(max(0.,bb*bb-aa*cc))-bb)/aa;
  float floorDist=(waterPoint.z-.062)/max(.00001,-rayIn.z);
  bool floorHit=floorDist<=wallDist;
  float travel=clamp(min(wallDist,floorDist),.0,.62);
  vec3 hit=waterPoint+travel*rayIn;
  vec3 rearN=vec3(-hit.xy/max(.001,length(hit.xy)),0.);
  vec3 rayOut=refract(rayIn,rearN,nWater);
  float tir=(!floorHit&&dot(rayOut,rayOut)<.5)?1.:0.;
  if(tir>.5)rayOut=reflect(rayIn,rearN);
  vec3 sampleAt=hit+(floorHit?0.:.19)*rayOut;
  vec2 displacement=waterProject(sampleAt)-gl_FragCoord.xy*twinPixel;
  // Bound missing off-screen detail without clamping the lens to a flat edge.
  displacement/=1.+length(displacement)*1.45;
  vec3 background=twinBend(displacement);
  float cosine=clamp(dot(eyeRay,wn),0.,1.);
  float fresnel=twinFresnel(cosine);
  // Absorb red first, then green. The grazing reflection is the PBR
  // environment and lights evaluated by Three using the perturbed normal.
  vec3 filtering=exp(-travel*twinAbsorption);
  vec3 through=background*filtering+twinTint*(1.-filtering);
  float caustic=waterLight(hit.xy+wn.xy*.024,tankTime);
  through+=vec3(.35,.8,.93)*caustic*(.025+.115*tankActivity)*(floorHit?1.:.28);
  vec3 reflection=gl_FragColor.rgb;
  #ifdef TWIN_WAVE
   float weight=.156+.78*fresnel+.30*tir;
   float line=smoothstep(.232,.236,length(waterPoint.xy));
   through=mix(through,reflection,clamp(weight,0.,.94));
   through+=vec3(.014,.028,.032)+.13*line*vec3(.8,.96,1.);
  #else
   float weight=.065+.60*fresnel+.24*tir;
   through=mix(through,reflection,clamp(weight,0.,.92));
  #endif
  gl_FragColor.rgb=through;
  gl_FragColor.a=.933;
 }
`

export function tankOptics(wall,surface){
 const uniforms={
  tankTime:{value:0},tankActivity:{value:0},
  waterRings:{value:Array.from({length:4},()=>new T.Vector4())}
 }
 for(const mesh of [wall,surface]){
  const m=mesh.material,top=mesh===surface
  m.userData.waterIOR=1.333
  m.customProgramCacheKey=()=>top?'water-free-surface':'water-cylinder'
  mesh.onBeforeRender=captureBackground
  m.onBeforeCompile=(shader,renderer)=>{
   refractScreen(shader,renderer)
   Object.assign(shader.uniforms,uniforms)
   shader.vertexShader=varyings+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    waterPoint=position;
    waterN=normal;
    waterToEye=mat3(inverse(modelViewMatrix))*(isOrthographic?vec3(0.,0.,1.):-mvPosition.xyz);
   `)
   shader.fragmentShader=(top?'#define TWIN_WAVE\n':'')+varyings+declarations+shader.fragmentShader
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+normalCode)
    .replace('#include <colorspace_fragment>','#include <colorspace_fragment>\n'+opticalCode)
  }
 }
 return (frame,activity,impacts=[])=>{
  uniforms.tankTime.value=frame/24
  uniforms.tankActivity.value=Math.min(1,Math.max(0,activity))
  for(let i=0;i<4;i++){
   const k=impacts[i],age=k?(frame-k.end)/24:1.
   uniforms.waterRings.value[i].set(k?.x||0,k?.y||0,age,k?.power?Math.exp(-age*10)*k.power:0.)
  }
 }
}
