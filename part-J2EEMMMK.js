import{$ as v,Ea as A,H as z,Kb as q,L as k,Ua as R,f as y,g as T,ha as x,j as w,k as g,ka as F,l as S,m as M,pa as D,sb as b,v as p,va as C,wb as j,xa as L}from"./part-FGUHXYQ6.js";var W="easy-twin.ambient-occlusion.v1",B={enabled:!0,radius:.35,strength:1};function I(a={},t=""){let e=(s,n,d,c)=>Number.isFinite(s)?Math.max(n,Math.min(s,d)):c,r=new URLSearchParams(t).get("ao");return{enabled:r==="0"?!1:r==="1"?!0:typeof a?.enabled=="boolean"?a.enabled:!0,radius:e(a?.radius,.02,2,B.radius),strength:e(a?.strength,0,2,B.strength)}}function U(){let a;try{a=JSON.parse(localStorage.getItem(W))}catch{}return I(a,globalThis.location?.search)}function Z(a){try{localStorage.setItem(W,JSON.stringify(I(a)))}catch{}}function E(a,t,e=!1){let r=s=>{let n=Math.min(1,Math.sqrt(s/Math.max(1,a*t)));return[Math.max(1,Math.round(a*n)),Math.max(1,Math.round(t*n))]};return{depth:r(e?62e4:18e5),ao:r(e?23e4:77e4)}}var G=`
 varying vec2 at;
 void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`,O=`
 varying vec2 at;
 uniform sampler2D depths;
 uniform mat4 inverseLens;
 uniform vec2 texel;
 uniform float radius;
 float zView(float depth){
  float z=2.*depth-1.;
  return (z*inverseLens[2].z+inverseLens[3].z)/(z*inverseLens[2].w+inverseLens[3].w);
 }
`,P=O+`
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
`,H=O+`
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
`,N=class{constructor(){let t=new R(1,1,z);t.minFilter=t.magFilter=p;let e={format:k,minFilter:p,magFilter:p,generateMipmaps:!1};this.depth=new x(1,1,{...e,depthTexture:t}),this.factor=new x(1,1,{...e,depthBuffer:!1}),this.override=new j({side:y,colorWrite:!1}),this.screen=new D,this.cam=new q,this.size=new v;let r=new L;r.setAttribute("position",new C([-1,-1,0,3,-1,0,-1,3,0],3));let n={uniforms:this.uniforms={depths:{value:null},obscurance:{value:this.factor.texture},inverseLens:{value:new F},texel:{value:new v},pixel:{value:new v},strength:{value:1},radius:{value:.35},samples:{value:24},projScale:{value:1},ortho:{value:!1}},vertexShader:G,depthTest:!1,depthWrite:!1,toneMapped:!1};this.evaluate=new b({...n,fragmentShader:P,blending:T}),this.apply=new b({...n,fragmentShader:H,transparent:!0,blending:w,blendSrc:M,blendDst:g,blendSrcAlpha:g,blendDstAlpha:S}),this.quad=new A(r,this.evaluate),this.quad.frustumCulled=!1,this.screen.add(this.quad)}depthPass(t,e){let{scene:r,renderer:s,camera:n}=t,d=t.tr.getHelper(),{background:c,overrideMaterial:h}=r,f=s.shadowMap.enabled,m=d.visible,u=[];try{d.visible=!1,r.background=null,r.overrideMaterial=this.override,r.traverseVisible(i=>{let o=i.material;!o&&!i.isLight||i.isMesh&&(Array.isArray(o)?o.some(V):V(o))||(u.push(i.layers,i.layers.mask),i.layers.mask=0)}),s.shadowMap.enabled=!1,this.depth.setSize(...e),s.setRenderTarget(this.depth),s.render(r,n)}finally{for(let i=0;i<u.length;i+=2)u[i].mask=u[i+1];d.visible=m,r.background=c,r.overrideMaterial=h,s.shadowMap.enabled=f}return this.depth}draw(t){let{renderer:e,ambientOcclusion:r,camera:s}=t,{x:n,y:d}=e.getDrawingBufferSize(this.size);if(!n||!d)return;let{depth:c,ao:h}=E(n,d,t.low),f=e.getRenderTarget(),m=e.autoClear,u=e.debug?.onShaderError,i=!1;try{e.debug&&(e.debug.onShaderError=(..._)=>{i=!0,u?.(..._)}),e.autoClear=!0;let o=t.liveRays?t.livePass.base:this.depthPass(t,c),l=this.uniforms;l.depths.value=o.depthTexture,l.texel.value.set(1/o.width,1/o.height),l.pixel.value.set(1/h[0],1/h[1]),l.inverseLens.value.copy(s.projectionMatrixInverse),l.projScale.value=.5*o.height*s.projectionMatrix.elements[5],l.ortho.value=!!s.isOrthographicCamera,l.samples.value=t.low?10:24,l.radius.value=r.radius/(t.doc.unit||1),l.strength.value=r.strength,this.factor.setSize(...h),this.quad.material=this.evaluate,e.setRenderTarget(this.factor),e.render(this.screen,this.cam),i||(e.setRenderTarget(f),e.autoClear=!1,this.quad.material=this.apply,e.render(this.screen,this.cam))}finally{e.debug&&(e.debug.onShaderError=u),e.autoClear=m,e.getRenderTarget()!==f&&e.setRenderTarget(f)}if(i)throw Error("WebGL could not compile ambient occlusion.")}dispose(){for(let t of[this.depth,this.factor,this.override,this.evaluate,this.apply,this.quad.geometry])t.dispose()}};function V(a){return a?.visible&&a.depthWrite&&!a.transparent&&!a.transmission&&!a.isShaderMaterial}export{B as a,I as b,U as c,Z as d,N as e};
