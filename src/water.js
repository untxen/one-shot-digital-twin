import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {captureBackground,refractScreen} from './water-optics.js'

// First horizontal free-surface mode of a circular cylinder, in SI units.
// NASA SP-106 and F.T. Dodge, The New Dynamic Behavior of Liquids in Moving
// Containers, Eq. 1.41 and Table 3.2. https://www2.swri.org/www2/fluid-slosh/dodge-sp-106-update.pdf#page=54
// Damping is illustrative. A centred jet sets the level, not lateral momentum.
// This reduced model covers upright vessels, not breaking waves or spills.
const gravity=9.81,tau=Math.PI*2,turn=Math.PI/2
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const bottle={radius:.081,base:.012,height:.293,depth:.269,damping:.19,sides:16}
const tank={radius:.236,base:.062,height:.481,depth:62/(Math.PI*.236**2*1000),damping:.115,sides:64}
const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const round=x=>Math.round(x*1000)/1000

// Integrate in world space so turning around a vertical axis does not drag
// the wave along with the wall. Only the rendered slope uses local axes.
function sample(at,{radius,depth,height,damping},end,fps,scale=1){
 const poses=Array.from({length:end+1},(_,i)=>at(i))
 const loop=length(poses[0],poses[end])<.0001&&poses[0].fill===poses[end].fill&&poses[0].jet===poses[end].jet
 const get=i=>poses[loop?(i%end+end)%end:clamp(i,0,end)]
 const k=1.84118/radius,sub=Math.max(2,Math.ceil(144/fps)),dt=1/(sub*fps)
 let sx=0,sy=0,vx=0,vy=0
 const states=[]
 for(let i=loop?-Math.min(end,fps*4):0;i<=end;i++){
  const p=get(i),a=get(i-1),b=get(i+1),f=clamp(p.fill??1,0,1)
  const h=f*depth,jet=clamp(p.jet??(f>(a.fill??1)&&f<1?1:0),0,1)
  // The return leg between the packer and blow moulder is a new bottle.
  const gap=length(p,a)>.22||length(p,b)>.22||!loop&&(i===0||i===end)
  const ax=gap?0:(a.x+b.x-2*p.x)*fps*fps,ay=gap?0:(a.y+b.y-2*p.y)*fps*fps
  // The mesh dimensions are in vessel-local coordinates. Use the actual
  // radius for frequency while retaining wall heights in those coordinates.
  const omega=Math.sqrt(gravity*k/scale*Math.tanh(k*h))
  if(gap||!f){sx=sy=vx=vy=0}
  else{
   const drag=2*damping*omega,force=omega*omega
   for(let j=0;j<sub;j++){
    vx-=dt*(force*(sx+radius*ax/gravity)+drag*vx)
    vy-=dt*(force*(sy+radius*ay/gravity)+drag*vy)
    sx+=dt*vx;sy+=dt*vy
   }
  }
  if(i<0)continue
  const c=Math.cos(p.yaw||0),s=Math.sin(p.yaw||0)
  const norm=Math.hypot(sx,sy)
  // Preserve a small gap underneath the surface and below the shoulder.
  const factor=norm?Math.min(1,.97*Math.min(h,height-h)/norm):0
  states.push({h,jet,d:norm*factor,x:(c*sx+s*sy)*factor,y:(c*sy-s*sx)*factor,ax:c*ax+s*ay,ay:c*ay-s*ax,
   speed:gap?0:length(a,b)*fps/2,frequency:omega/tau})
 }
 if(loop)states[end]=states[0]
 return states
}
function telemetry(states,radius,scale){
 radius*=scale
 return frame=>{
  const t=clamp(frame,0,states.length-1),f=Math.floor(t),a=states[f],b=states[Math.ceil(t)]
  const value=k=>a[k]+(b[k]-a[k])*(t-f)
  const h=value('h')*scale,x=value('x')*scale,y=value('y')*scale,d=Math.hypot(x,y)
  const litres=round(1000*Math.PI*radius*radius*h)
  return {litres,kg:litres,level:round(h*1000),crest:round((h+d)*1000),trough:round((h-d)*1000),
   rise:round(d*1000),angle:round(Math.atan2(d,radius)*360/tau),dx:round(x*1000),dy:round(y*1000),
   ax:round(value('ax')),ay:round(value('ay')),speed:round(value('speed')),frequency:round(value('frequency')),jet:round(value('jet'))}
 }
}

// Keep acceleration peaks, valve transitions and discontinuities. A full
// stationary interval needs only its two endpoints in the authored USD.
function reduce(states,fields,tolerance){
 const last=states.length-1,marks=new Set([0,last]),stack=[[0,last]]
 while(stack.length){
  const [a,b]=stack.pop()
  let error=tolerance,cut=0
  for(let i=a+1;i<b;i++){
   const t=(i-a)/(b-a)
   for(const k of fields){
    const d=Math.abs(states[i][k]-(states[a][k]+t*(states[b][k]-states[a][k])))
    if(d>error){error=d;cut=i}
   }
  }
  if(cut){marks.add(cut);stack.push([a,cut],[cut,b])}
 }
 return Array.from(marks).sort((a,b)=>a-b)
}
const cache=new Map()
function template(name,make){
 if(!cache.has(name))cache.set(name,make())
 return cache.get(name)
}
const finish=(name,color,opacity,roughness,metalness=0,depthWrite=true)=>new T.MeshStandardMaterial({
 name,color,opacity,transparent:opacity<1,roughness,metalness,depthWrite
})
const glass=finish('PET_transparente','#b6ecfb',.17,.085,.06,false)
const bulk=finish('Agua_potable','#168ec9',.71,.19)
const stream=finish('Agua_en_caida','#64deff',.85,.13)
const upper=finish('Superficie_del_agua','#37bceb',.78,.135)
const dark=finish('EPDM','#263641',1,.6)
const metal=finish('Acero_satinado','#bdccd3',1,.28,.74)
const paint=finish('Grado_alimentario','#06649d',1,.35,.15)
const markings=finish('Escala_volumetrica','#f6fbff',1,.4)

// The volume and the thinner interfaces share two WebGL programs and the
// tank's opaque-frame texture. Interface IDs select uniform branches, keeping
// a single shader for the PET, free surface, falling jet, foam and beads.
// Columns: ID, frontal opacity, rim opacity, optical thickness, background mix.
const opticalResponse={
 body:[0,.54,1.18,.0,.88],pet:[1,.34,2.52,.0016,.043],
 wave:[2,.58,1.26,.041,.72],jet:[3,.62,1.35,.024,.52],
 crown:[4,.41,1.22,.006,.15],drop:[5,.48,1.31,.004,.33],
 air:[6,.20,1.26,.0024,.21]
}
const bottleVaryings=`
 varying vec4 vBottlePath;
 varying vec3 vBottleAxis;
 varying vec3 vBottleRadial;
 uniform vec2 bottleLayer;
`
const pathVertex=`
 vec3 bottleAxis=modelViewMatrix[2].xyz;
 float bottleHeight=length(bottleAxis);
 vBottleAxis=bottleAxis/max(.000001,bottleHeight);
 vBottleRadial=modelViewMatrix[0].xyz*position.x+modelViewMatrix[1].xyz*position.y;
 float bottleRadius=length(modelViewMatrix[0].xyz)*bottleLayer.y;
 float diameter=projectionMatrix[1][1]*bottleRadius/(isOrthographic?1.:max(.01,-mvPosition.z));
 vBottlePath=vec4(bottleRadius,position.z,bottleHeight,diameter);
`
// Perturb the actual lighting normal before Three evaluates area lights and
// environment reflections. No displacement is added to the conserved dose.
const liquidNormal=`
 float nearBottle=smoothstep(.011,.043,vBottlePath.w);
 float bottleRim=0.;
 float bottleFilament=0.;
 float bottleKind=bottleLayer.x;
 if(nearBottle>.001){
  if(bottleKind==2.&&abs(dot(normal,vBottleAxis))>.42){
   float dist=length(vBottleRadial);
   float radial=dist/max(.000001,vBottlePath.x);
   vec3 outward=vBottleRadial/max(.0001,dist);
   float ripple=sin(39.*radial-32.*pourPhase.x)*.023*pourPhase.y;
   float wet=smoothstep(.91,.995,radial);
   float side=dot(normal,vBottleAxis)<0.?-1.:1.;
   normal=normalize(normal+outward*(ripple-.51*wet)*nearBottle*side);
   bottleRim=smoothstep(.955,.995,radial)*nearBottle;
  }else if(bottleKind==3.){
   float u=vBottlePath.y*vBottlePath.z;
   float w=sin(u*247.+pourPhase.x*43.);
   bottleFilament=nearBottle*(.5+.5*w)*pourPhase.y;
   normal=normalize(normal+vBottleAxis*w*.052*nearBottle*pourPhase.y);
  }
 }
`
// In view space the radial vector and height are both in metres, even
// though individual bottle transforms animate the liquid's height and tilt.
// Refract twice through the cylindrical side or stop at the PET bottom.
const volumeLens=`
 float axial=dot(bottleRay,vBottleAxis);
 vec3 radialDir=bottleRay-axial*vBottleAxis;
 float chord=-2.*dot(vBottleRadial,radialDir)/max(.00001,dot(radialDir,radialDir));
 float planeDist=(axial<0.?vBottlePath.y:1.-vBottlePath.y)*vBottlePath.z/max(.00001,abs(axial));
 float pathLength=clamp(min(chord,planeDist),0.,.26);
 vec3 farSide=vBottleRadial+pathLength*radialDir;
 vec3 rearN=-farSide/max(.0001,length(farSide));
 vec3 rayOut=refract(bottleRay,rearN,nWater);
 bool endHit=planeDist<chord;
 bool trapped=!endHit&&dot(rayOut,rayOut)<.5;
 if(trapped)rayOut=reflect(bottleRay,rearN);
 vec3 sampleAt=-vViewPosition+pathLength*bottleRay;
 if(!endHit)sampleAt+=rayOut*vBottlePath.x*.97;
 vec4 projected=projectionMatrix*vec4(sampleAt,1.);
 vec2 offset=projected.xy/max(.0001,projected.w)*.5+.5-gl_FragCoord.xy*twinPixel;
 float limit=max(.002,.56*vBottlePath.w);
 offset/=1.+length(offset)/limit;
 vec3 under = twinBend(offset);
 vec3 transmittance = exp(-twinAbsorption*pathLength);
 vec3 transmitted=under*transmittance+twinTint*(1.-transmittance);
 float focusing=waterLight(vec2(length(farSide),vBottlePath.z*vBottlePath.y)*2.8+normal.xy*.043,0.);
 transmitted+=vec3(.35,.8,.93)*focusing*(endHit?.083:.022);
 float weight=bottleResponse.w-.57*fresnelRim-(trapped?.29:0.);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,transmitted,nearBottle*clamp(weight,.15,.93));
 gl_FragColor.a=mix(gl_FragColor.a,.914,nearBottle);
`
const interfaceLens=`
 vec2 offset=(bottleRay.xy+geometryViewDir.xy)*bottleResponse.z;
 offset*=vec2(projectionMatrix[0][0],projectionMatrix[1][1])*.5;
 if(!isOrthographic)offset/=max(.17,vViewPosition.z);
 vec3 under = twinBend(clamp(offset,vec2(-.04),vec2(.04)));
 float weight=bottleResponse.w*(1.-.88*fresnelRim)*nearBottle;
 if(bottleKind==2.){
  float focus=waterLight(vBottleRadial.xy*3.+normal.xy*.034,pourPhase.x);
  under+=vec3(.33,.79,.92)*focus*(.035+.08*pourPhase.y);
  weight*=1.-.8*bottleRim;
 }
 gl_FragColor.rgb=mix(gl_FragColor.rgb,under,weight);
 gl_FragColor.a+=(1.-gl_FragColor.a)*weight;
`
export function bottleFinish(material,kind,phase=null,radius=1){
 const volume=kind==='body',[code,...response]=opticalResponse[kind]
 material.userData.bottleOptics=kind
 if(volume||kind==='wave'||kind==='jet')material.userData.waterIOR=1.333
 material.depthWrite=false
 material.forceSinglePass=true
 material.customProgramCacheKey=()=>volume?'PET_volume_v2':'PET_interface_v2'
 material.onBeforeCompile=(shader,renderer)=>{
  shader.uniforms.bottleResponse={value:new T.Vector4(...response)}
  shader.uniforms.bottleLayer={value:new T.Vector2(code,radius)}
  shader.uniforms.pourPhase=phase||{value:new T.Vector2()}
  shader.vertexShader=bottleVaryings+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+pathVertex)
  shader.fragmentShader=bottleVaryings+`
   uniform vec4 bottleResponse;
   uniform vec2 pourPhase;
   #ifndef USE_TRANSMISSION
   uniform mat4 projectionMatrix;
   #endif
  `+shader.fragmentShader
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+liquidNormal)
   .replace('#include <opaque_fragment>',`
    float incidence=clamp(abs(dot(normal,geometryViewDir)),0.,1.);
    float fresnelRim=twinFresnel(incidence);
    // Air inside water has the opposite interface. At grazing angles a
    // bubble gives a bright rim from total internal reflection.
    float eta=bottleKind==6.?nWater:(bottleKind==1.?1./1.57:1./nWater);
    vec3 bottleRay = refract(-geometryViewDir,normal,eta);
    if(dot(bottleRay,bottleRay)<.5){
     bottleRay=reflect(-geometryViewDir,normal);
     fresnelRim=.89;
    }
    float highlight=max(totalSpecular.r,max(totalSpecular.g,totalSpecular.b));
    vec3 reflection=totalSpecular/(1.+.54*highlight);
    float sheenWeight=.13*bottleRim+.061*bottleFilament;
    if(bottleKind>=4.)sheenWeight+=nearBottle*(.23*fresnelRim+.045*highlight/(1.+highlight));
    diffuseColor.a=clamp(diffuseColor.a*mix(bottleResponse.x,bottleResponse.y,fresnelRim)
      +.091*min(highlight,1.)+sheenWeight,0.,.94);
    outgoingLight=totalDiffuse*(1.-.31*fresnelRim)+totalEmissiveRadiance
      +reflection*(1.85+.9*fresnelRim)+vec3(.78,.96,1.)*sheenWeight;
    #include <opaque_fragment>
   `)
   .replace('#include <colorspace_fragment>',`
    #include <colorspace_fragment>
    if(twinReady>.5&&nearBottle>.001){
     ${volume?volumeLens:interfaceLens}
    }
    gl_FragColor.rgb+=vec3(.78,.96,1.)*(.15*bottleRim+.064*bottleFilament);
   `)
  refractScreen(shader,renderer)
 }
 return material
}
const pet=bottleFinish(finish('PET_transparente','#b9dee9',.161,.067,.028,false),'pet',null,bottle.radius)
const drink=bottleFinish(finish('Agua_potable','#6aafbd',.65,.084,.024,false),'body')
const meniscus=bottleFinish(finish('Superficie_del_agua','#80c6d3',.69,.066,.028,false),'wave')
const pour=bottleFinish(finish('Agua_en_caida','#94d2df',.56,.082,.026,false),'jet')
function mesh(parent,name,geometry,material,order=0){
 const o=new T.Mesh(geometry,material)
 o.name=name;o.userData.kind='Mesh';o.renderOrder=order
 if(material.userData.bottleOptics)o.onBeforeRender=captureBackground
 parent.add(o)
 return o
}
const lathe=(n,points)=>new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),n).rotateX(turn)
const cylinder=(r,h,n=20)=>new T.CylinderGeometry(r,r,h,n).rotateX(turn)
function shell(){
 return lathe(16,[[.001,.005],[.073,.001],[.086,.014],[.086,.039],[.084,.043],[.086,.048],
  [.086,.297],[.082,.314],[.049,.366],[.038,.378],[.038,.393],[.044,.394],[.044,.4],
  [.038,.401],[.038,.427],[.031,.427],[.031,.414]])
}

// A vertical lower body plus a rotating upper segment. The upper height
// 1+F(r)*cos(theta) has unit mean at every radius. F is a cubic approximation
// to the first radial mode with zero derivative at the wall. Scaling that
// segment and subtracting the same height from the body conserves volume and
// keeps the bottom horizontal. Only standard transform keys are needed in USD.
function surface(n){
 const p=[],indices=[],uv=[],rings=n>=48?10:3
 const vertex=(r,j,z)=>{
  const a=tau*j/n
  p.push(r*Math.cos(a),r*Math.sin(a),z);uv.push(r,j/n)
 }
 for(let i=0;i<2;i++)for(let j=0;j<n;j++){
  const a=j,b=(j+1)%n
  vertex(1,j,i*(1+.9999*Math.cos(tau*j/n)))
  if(!i)indices.push(a,b,n+a,n+a,b,n+b)
 }
 vertex(0,0,1)
 for(let i=1;i<=rings;i++)for(let j=0;j<n;j++){
  const r=i/rings
  vertex(r,j,1+.9999*r*(1.5-.5*r*r)*Math.cos(tau*j/n))
  const k=2*n+1+(i-1)*n,a=k+j,b=k+(j+1)%n
  if(i===1)indices.push(2*n,a,b)
  else indices.push(a-n,a,b,b,b-n,a-n)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices);g.computeVertexNormals()
 return g
}
function track(o,keys){
 const k=keys[0]
 o.position.fromArray(k.p);o.quaternion.fromArray(k.q);o.scale.fromArray(k.s)
 if(keys.length>2||['p','q','s'].some(id=>k[id].some((x,i)=>Math.abs(x-keys.at(-1)[id][i])>1e-10)))o.userData.keys=keys
}
const key=(frame,z,r,h,a=0)=>({frame,p:[0,0,z],s:[r,r,h],q:[0,0,Math.sin(a/2),Math.cos(a/2)]})
function liquid(node,states,spec,nozzle,scale=1){
 const {base,radius,sides}=spec,eps=.000001
 if(states.some(s=>s.h>0)){
  const body=mesh(node,'Agua',template('bulk'+sides,()=>new T.CylinderGeometry(1,1,1,sides,1,true).rotateX(turn).translate(0,0,.5)),spec===bottle?drink:bulk,3)
  const cap=mesh(node,'Ola',template('surface'+sides,()=>surface(sides)),spec===bottle?meniscus:upper,4)
  const indices=reduce(states,['h','x','y','d'],spec===tank?.00009:.00115),low=[],high=[]
  function push(frame,h,x,y,angle=Math.atan2(y,x)){
   const d=Math.max(eps,Math.hypot(x,y)),r=h>eps?radius:eps
   const level=Math.max(eps,h-d)
   low.push(key(frame,base,r,level))
   high.push(key(frame,base+level,r,d,angle))
  }
  for(let i=0;i<indices.length;i++){
   const f=indices[i],b=states[f],prev=indices[i-1],a=states[prev]
   // A reversal must pass through level, without a sideways sweep caused by
   // interpolating between opposite azimuths at nonzero amplitude.
   if(a&&a.d>eps&&b.d>eps&&a.x*b.x+a.y*b.y<-.999*a.d*b.d){
    const t=a.d/(a.d+b.d),zero=prev+(f-prev)*t,h=a.h+t*(b.h-a.h)
    const gap=Math.min(.0001,(zero-prev)/2,(f-zero)/2)
    push(zero-gap,h,0,0,Math.atan2(a.y,a.x))
    push(zero+gap,h,0,0,Math.atan2(b.y,b.x))
   }
   push(f,b.h,b.x,b.y)
  }
  track(body,low);track(cap,high)
 }
 if(nozzle&&states.some(s=>s.jet>0)){
  const jetMesh=mesh(node,'Chorro',template('jet',()=>new T.CylinderGeometry(.85,1,1,10).rotateX(turn).translate(0,0,.5)),spec===bottle?pour:stream,5)
  const samples=states.map(({h,jet})=>({jet,bottom:jet?base+h:nozzle}))
  track(jetMesh,reduce(samples,['jet','bottom'],.0003).map(i=>{
   const {jet,bottom}=samples[i]
   return key(i,bottom,Math.max(eps,.012*jet),Math.max(eps,nozzle-bottom))
  }))
 }
 return {root:node,at:telemetry(states,radius,scale)}
}

export function waterBottle(node,at,{end=1200,fps=24,nozzle=.485,scale=1}={}){
 if(!(scale>0&&Number.isFinite(scale)))throw Error('Escala de botella no válida')
 mesh(node,'Envase_PET',template('shell',shell),pet,6)
 return liquid(node,sample(at,bottle,end,fps,scale),bottle,nozzle,scale)
}

export function waterTank(bot,at,{end=1200,fps=24,solver}={}){
 const root=new T.Group()
 root.name='Cuba_de_agua';root.userData.part=true
 root.position.z=.355;bot.add(root)
 tankHardware(root)
 if(solver)return solver(root,at)
 return liquid(root,sample(at,tank,end,fps),tank)
}

function tankHardware(root){
 const bins=new Map()
 function add(m,g,x=0,y=0,z=0,a=0){
  if(!bins.has(m))bins.set(m,[])
  bins.get(m).push(g.translate(x,y,z).rotateZ(a))
 }
 const box=(m,x,y,z,w,d,h,a=0)=>add(m,new T.BoxGeometry(w,d,h),x,y,z,a)
 const ring=(m,z,r,d)=>add(m,new T.TorusGeometry(r,d,6,56),0,0,z)
 box(dark,0,0,.009,.59,.524,.018)
 box(metal,0,0,.028,.59,.521,.02)
 add(paint,cylinder(.253,.021,64),0,0,.0485)
 add(metal,cylinder(.242,.004,72),0,0,.06)
 for(const r of [.207,.216,.224])ring(metal,.0618,r,.0015)
 for(let i=0;i<8;i++){
  const angle=i*Math.PI/4
  add(dark,cylinder(.006,.0013,6),.2115,0,.0624,angle)
  add(metal,cylinder(.0045,.0014,6),.2115,0,.0631,angle)
 }
 ring(metal,.063,.056,.003)
 add(metal,cylinder(.054,.002,48),0,0,.063)
 for(let j=-4;j<=4;j++)box(dark,0,j*.009,.0642,.084-.0027*j*j,.0026,.00055)
 const window=glass.clone()
 window.name='Visor_policarbonato';window.opacity=.092;window.roughness=.065
 mesh(root,'Pared_de_la_cuba',lathe(96,[[.243,.061],[.243,.537],[.24,.544],[.085,.544],[.085,.55]]),window,7)
 for(const z of [.069,.53]){
  ring(metal,z,.245,.008)
  ring(dark,z+.011,.244,.004)
 }
 ring(metal,.55,.084,.007)
 add(paint,cylinder(.084,.017,32),0,0,.552)
 add(metal,cylinder(.035,.024,24),0,0,.57)
 add(dark,cylinder(.043,.011,24),0,0,.585)
 for(let i=0;i<4;i++){
  const a=i*turn
  // Four tie rods clamp the flange to the chassis. Keep the centre clear.
  add(metal,cylinder(.008,.53,10),.196,.196,.293,a)
  add(dark,cylinder(.018,.014,12),.196,.196,.045,a)
  box(metal,.18,.18,.543,.074,.068,.018,a)
  add(metal,cylinder(.016,.017,6),.196,.196,.561,a)
  box(paint,0,-.254,.049,.19,.012,.02,a)
  for(let k=1;k<=15;k++){
   const z=tank.base+k*5/(Math.PI*tank.radius*tank.radius*1000)
   box(markings,.004,-.244,z,k%2?.02:.042,.003,k%2?.002:.004,a)
  }
  // Slim clamping strips around the top create distinct window edges.
  box(metal,0,-.245,.534,.369,.013,.022,a)
 }
 for(const [m,parts] of bins){
  mesh(root,m.name,mergeGeometries(parts),m,7)
  for(const g of parts)g.dispose()
 }
}
