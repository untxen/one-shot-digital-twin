import{$ as T,C as R,Sa as S,Va as A,ba as x,ga as P,y as M}from"./part-FGUHXYQ6.js";var d=new x;function g(o,r,i,l,m,t){let a=2*Math.PI*m/4,n=Math.max(t-2*m,0),f=Math.PI/4;d.copy(r),d[l]=0,d.normalize();let e=.5*a/(a+n),y=1-d.angleTo(o)/f;return Math.sign(d[i])===1?y*e:n/(a+n)+e+e*(1-y)}var I=class o extends A{constructor(r=1,i=1,l=1,m=2,t=.1){let a=m*2+1;if(t=Math.min(r/2,i/2,l/2,t),super(1,1,1,a,a,a),this.type="RoundedBoxGeometry",this.parameters={width:r,height:i,depth:l,segments:m,radius:t},a===1)return;let n=this.toNonIndexed();this.index=null,this.attributes.position=n.attributes.position,this.attributes.normal=n.attributes.normal,this.attributes.uv=n.attributes.uv;let f=new x,e=new x,y=new x(r,i,l).divideScalar(2).subScalar(t),v=this.attributes.position.array,w=this.attributes.normal.array,s=this.attributes.uv.array,h=v.length/6,c=new x,b=.5/a;for(let p=0,u=0;p<v.length;p+=3,u+=2)switch(f.fromArray(v,p),e.copy(f),e.x-=Math.sign(e.x)*b,e.y-=Math.sign(e.y)*b,e.z-=Math.sign(e.z)*b,e.normalize(),v[p+0]=y.x*Math.sign(f.x)+e.x*t,v[p+1]=y.y*Math.sign(f.y)+e.y*t,v[p+2]=y.z*Math.sign(f.z)+e.z*t,w[p+0]=e.x,w[p+1]=e.y,w[p+2]=e.z,Math.floor(p/h)){case 0:c.set(1,0,0),s[u+0]=g(c,e,"z","y",t,l),s[u+1]=1-g(c,e,"y","z",t,i);break;case 1:c.set(-1,0,0),s[u+0]=1-g(c,e,"z","y",t,l),s[u+1]=1-g(c,e,"y","z",t,i);break;case 2:c.set(0,1,0),s[u+0]=1-g(c,e,"x","z",t,r),s[u+1]=g(c,e,"z","x",t,l);break;case 3:c.set(0,-1,0),s[u+0]=1-g(c,e,"x","z",t,r),s[u+1]=1-g(c,e,"z","x",t,l);break;case 4:c.set(0,0,1),s[u+0]=1-g(c,e,"x","y",t,r),s[u+1]=1-g(c,e,"y","x",t,i);break;case 5:c.set(0,0,-1),s[u+0]=g(c,e,"x","y",t,r),s[u+1]=1-g(c,e,"y","x",t,i);break}}static fromJSON(r){return new o(r.width,r.height,r.depth,r.segments,r.radius)}};var k=new WeakMap,z=new T,j=new x;function _(o){let r=k.get(o);return r||(r={frame:-1,ready:{value:0},texture:{value:null},pixel:{value:new T(1,1)}},k.set(o,r)),r}function E(o){let r=k.get(o);r&&(r.texture.value?.dispose(),r.texture.value=null,r.ready.value=0,r.frame=-1)}function N(o,r,i,l,m){if(!o?.isWebGLRenderer||!m?.transparent)return;let t=_(o),a=o.info.render.frame;if(t.frame===a||(t.ready.value=0,o.twinRefraction===!1))return;let n=o.getRenderTarget();if(n&&(!n.isWebGLRenderTarget||n.samples>0||n.isWebGLCubeRenderTarget))return;n?z.set(n.width,n.height):o.getDrawingBufferSize(z);let{x:f,y:e}=z;if(f*e>84e5||f<2||e<2)return;let y=(l.boundingSphere?.radius??.45)*this.matrixWorld.getMaxScaleOnAxis(),v=i.isOrthographicCamera?1:Math.max(.01,j.setFromMatrixPosition(this.matrixWorld).applyMatrix4(i.matrixWorldInverse).z*-1);if(y*i.projectionMatrix.elements[5]/v<.027)return;let w=n?.texture?.type||R,s=t.texture.value;if(!s||s.image.width!==f||s.image.height!==e||s.type!==w){s?.dispose();let h=t.texture.value=new S(f,e);h.type=w,h.magFilter=h.minFilter=M,t.pixel.value.set(1/f,1/e)}t.frame=a,o.copyFramebufferToTexture(t.texture.value),t.ready.value=1}function O(o,r){let i=_(r||o);Object.assign(o.uniforms,{twinReady:i.ready,twinScene:i.texture,twinPixel:i.pixel}),o.fragmentShader=`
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
 `+o.fragmentShader}var W=`
 varying vec3 waterPoint;
 varying vec3 waterN;
 varying vec3 waterToEye;
`,F=`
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
`,V=`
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
`,C=`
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
`;function U(o,r){let i={tankTime:{value:0},tankActivity:{value:0},waterRings:{value:Array.from({length:4},()=>new P)}};for(let l of[o,r]){let m=l.material,t=l===r;m.userData.waterIOR=1.333,m.customProgramCacheKey=()=>t?"water-free-surface":"water-cylinder",l.onBeforeRender=N,m.onBeforeCompile=(a,n)=>{O(a,n),Object.assign(a.uniforms,i),a.vertexShader=W+a.vertexShader.replace("#include <project_vertex>",`
    #include <project_vertex>
    waterPoint=position;
    waterN=normal;
    waterToEye=mat3(inverse(modelViewMatrix))*(isOrthographic?vec3(0.,0.,1.):-mvPosition.xyz);
   `),a.fragmentShader=(t?`#define TWIN_WAVE
`:"")+W+F+a.fragmentShader.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
`+V).replace("#include <colorspace_fragment>",`#include <colorspace_fragment>
`+C)}}return(l,m,t=[])=>{i.tankTime.value=l/24,i.tankActivity.value=Math.min(1,Math.max(0,m));for(let a=0;a<4;a++){let n=t[a],f=n?(l-n.end)/24:1;i.waterRings.value[a].set(n?.x||0,n?.y||0,f,n?.power?Math.exp(-f*10)*n.power:0)}}}export{I as a,E as b,N as c,O as d,U as e};
