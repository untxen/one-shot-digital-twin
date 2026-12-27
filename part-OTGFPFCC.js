import{Aa as k,Q as A,S as T,W as R,ha as S,la as G,s as E,v as M}from"./part-GGH5DM7K.js";function te(e,o=!1){let i=e[0].index!==null,c=new Set(Object.keys(e[0].attributes)),u=new Set(Object.keys(e[0].morphAttributes)),a={},n={},s=e[0].morphTargetsRelative,l=new G;l.morphTargetsRelative=s;let m=0;for(let t=0;t<e.length;++t){let f=e[t],d=0,p=0;if(i!==(f.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+t+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(let r in f.attributes){if(!c.has(r))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+t+'. All geometries must have compatible attributes; make sure "'+r+'" attribute exists among all geometries, or in none of them.'),null;a[r]===void 0&&(a[r]=[]),a[r].push(f.attributes[r]),d++}if(d!==c.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+t+". Make sure all geometries have the same number of attributes."),null;if(s!==f.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+t+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(let r in f.morphAttributes){if(!u.has(r))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+t+".  .morphAttributes must be consistent throughout all geometries."),null;if(f.morphAttributes[r].length!==e[0].morphAttributes[r].length)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+t+'. All geometries must have the same number of morph targets for the "'+r+'" morph attribute.'),null;n[r]===void 0&&(n[r]=[]),n[r].push(f.morphAttributes[r]),p++}if(p!==u.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+t+". Make sure all geometries have the same number of morph attributes."),null;if(o){let r;if(i)r=f.index.count;else if(f.attributes.position!==void 0)r=f.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+t+". The geometry must have either an index or a position attribute"),null;l.addGroup(m,r,t),m+=r}}if(i){let t=0,f=[];for(let d=0;d<e.length;++d){let p=e[d].index;for(let r=0;r<p.count;++r)f.push(p.getX(r)+t);t+=e[d].attributes.position.count}l.setIndex(f)}for(let t in a){let f=P(a[t]);if(!f)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+t+" attribute."),null;l.setAttribute(t,f)}for(let t in n){let f=n[t][0].length;if(f!==0){l.morphAttributes=l.morphAttributes||{},l.morphAttributes[t]=[];for(let d=0;d<f;++d){let p=[];for(let g=0;g<n[t].length;++g)p.push(n[t][g][d]);let r=P(p);if(!r)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+t+" morphAttribute."),null;l.morphAttributes[t].push(r)}}}return l}function P(e){let o,i,c,u=-1,a=0;for(let m=0;m<e.length;++m){let t=e[m];if(o===void 0&&(o=t.array.constructor),o!==t.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(i===void 0&&(i=t.itemSize),i!==t.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(c===void 0&&(c=t.normalized),c!==t.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;if(u===-1&&(u=t.gpuType),u!==t.gpuType)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;a+=t.count*i}let n=new o(a),s=new S(n,i,c),l=0;for(let m=0;m<e.length;++m){let t=e[m];if(t.isInterleavedBufferAttribute){let f=l/i;for(let d=0,p=t.count;d<p;d++)for(let r=0;r<i;r++){let g=t.getComponent(d,r);s.setComponent(d+f,r,g)}}else n.set(t.array,l);l+=t.count*i}return u!==void 0&&(s.gpuType=u),s}function re(e,o=1e-4){o=Math.max(o,Number.EPSILON);let i={},c=e.getIndex(),u=e.getAttribute("position"),a=c?c.count:u.count,n=0,s=Object.keys(e.attributes),l=[],m=new Map,t=[],f=["getX","getY","getZ","getW"],d=o*.5,p=Math.log10(1/o),r=Math.pow(10,p),g=d*r;for(let h=0;h<a;h++){let y=c?c.getX(h):h,x="";for(let v=0,N=s.length;v<N;v++){let X=s[v],z=e.getAttribute(X),F=z.itemSize;for(let b=0;b<F;b++)x+=`${Math.trunc(z[f[b]](y)*r+g)},`}x in i?t.push(i[x]):(l.push(y),i[x]=n,t.push(n),n++)}let w=e.clone();for(let h in e.attributes)w.setAttribute(h,_(e.attributes[h],l,m));for(let h in e.morphAttributes)w.morphAttributes[h]=e.morphAttributes[h].map(y=>_(y,l,m));return w.setIndex(t),w}function _(e,o,i=new Map){let c=e.isInterleavedBufferAttribute,u=c?e.data:e,a=c?u.stride:e.itemSize,n=c?i.get(u):void 0;if(n===void 0){let l=new u.array.constructor(o.length*a);for(let m=0;m<o.length;m++)for(let t=0;t<a;t++)l[m*a+t]=u.array[o[m]*a+t];n=c?new u.constructor(l,a,u.meshPerAttribute):new e.constructor(l,e.itemSize,e.normalized,e.meshPerAttribute),n.setUsage(u.usage),c&&i.set(u,n)}let s=c?new e.constructor(n,e.itemSize,e.offset,e.normalized):n;return s.name=e.name,c||(s.gpuType=e.gpuType),s}var I=new WeakMap,B=new A,H=new T;function C(e){let o=I.get(e);return o||(o={frame:-1,ready:{value:0},texture:{value:null},pixel:{value:new A(1,1)}},I.set(e,o)),o}function ie(e){let o=I.get(e);o&&(o.texture.value?.dispose(),o.texture.value=null,o.ready.value=0,o.frame=-1)}function W(e,o,i,c,u){if(!e?.isWebGLRenderer||!u?.transparent)return;let a=C(e),n=e.info.render.frame;if(a.frame===n||(a.ready.value=0,e.twinRefraction===!1))return;let s=e.getRenderTarget();if(s&&(!s.isWebGLRenderTarget||s.samples>0||s.isWebGLCubeRenderTarget))return;s?B.set(s.width,s.height):e.getDrawingBufferSize(B);let{x:l,y:m}=B;if(l*m>84e5||l<2||m<2)return;let t=(c.boundingSphere?.radius??.45)*this.matrixWorld.getMaxScaleOnAxis(),f=i.isOrthographicCamera?1:Math.max(.01,H.setFromMatrixPosition(this.matrixWorld).applyMatrix4(i.matrixWorldInverse).z*-1);if(t*i.projectionMatrix.elements[5]/f<.027)return;let d=s?.texture?.type||M,p=a.texture.value;if(!p||p.image.width!==l||p.image.height!==m||p.type!==d){p?.dispose();let r=a.texture.value=new k(l,m);r.type=d,r.magFilter=r.minFilter=E,a.pixel.value.set(1/l,1/m)}a.frame=n,e.copyFramebufferToTexture(a.texture.value),a.ready.value=1}function q(e,o){let i=C(o||e);Object.assign(e.uniforms,{twinReady:i.ready,twinScene:i.texture,twinPixel:i.pixel}),e.fragmentShader=`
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
 `+e.fragmentShader}var U=`
 varying vec3 waterPoint;
 varying vec3 waterN;
 varying vec3 waterToEye;
`,O=`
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
`,D=`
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
`,V=`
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
`;function se(e,o){let i={tankTime:{value:0},tankActivity:{value:0},waterRings:{value:Array.from({length:4},()=>new R)}};for(let c of[e,o]){let u=c.material,a=c===o;u.userData.waterIOR=1.333,u.customProgramCacheKey=()=>a?"water-free-surface":"water-cylinder",c.onBeforeRender=W,u.onBeforeCompile=(n,s)=>{q(n,s),Object.assign(n.uniforms,i),n.vertexShader=U+n.vertexShader.replace("#include <project_vertex>",`
    #include <project_vertex>
    waterPoint=position;
    waterN=normal;
    waterToEye=mat3(inverse(modelViewMatrix))*(isOrthographic?vec3(0.,0.,1.):-mvPosition.xyz);
   `),n.fragmentShader=(a?`#define TWIN_WAVE
`:"")+U+O+n.fragmentShader.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
`+D).replace("#include <colorspace_fragment>",`#include <colorspace_fragment>
`+V)}}return(c,u,a=[])=>{i.tankTime.value=c/24,i.tankActivity.value=Math.min(1,Math.max(0,u));for(let n=0;n<4;n++){let s=a[n],l=s?(c-s.end)/24:1;i.waterRings.value[n].set(s?.x||0,s?.y||0,l,s?.power?Math.exp(-l*10)*s.power:0)}}}export{te as a,re as b,ie as c,W as d,q as e,se as f};
