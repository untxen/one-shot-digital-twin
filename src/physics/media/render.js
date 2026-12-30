import * as T from 'three'
import {MarchingCubes} from 'three/addons/objects/MarchingCubes.js'
import {captureBackground,refractScreen} from '../fluids/water-optics.js'

function waterMaterial(color){
 const mat=new T.MeshStandardMaterial({color,transparent:true,opacity:.8,metalness:.18,roughness:.105})
 mat.customProgramCacheKey=()=>'particle-liquid'
 mat.onBeforeCompile=(shader,renderer)=>{
  refractScreen(shader,renderer)
  shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',`
   #include <colorspace_fragment>
   if(twinReady>.5){
    float incidence=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    vec3 behind=twinBend(-normal.xy*.008);
    gl_FragColor.rgb=mix(behind,gl_FragColor.rgb,.45+.54*twinFresnel(incidence));
    gl_FragColor.a=.95;
   }
  `)
 }
 return mat
}

// Reconstruct one free surface from the parcels. Separate axis spacing keeps
// a shallow puddle resolved when the impact spreads it across a large floor.
function freeSurface(root,emitter,material){
 const {diameter:d,points}=emitter,N=46
 const mesh=new MarchingCubes(N,material,false,false,32000)
 mesh.frustumCulled=false;mesh.isolation=.46;mesh.onBeforeRender=captureBackground
 mesh.renderOrder=2
 root.add(mesh)
 const box=new T.Box3(),step=new T.Vector3(),start=new T.Vector3()
 const mean=new T.Vector3(),sigma=new T.Vector3()
 return ()=>{
  mesh.visible=points.length>6
  if(!mesh.visible)return false
  box.makeEmpty();mean.set(0,0,0)
  for(const p of points){box.expandByPoint(p.pos);mean.add(p.pos)}
  mean.divideScalar(points.length)
  // Isolated splash droplets are rendered individually. Do not let a single
  // outlier coarsen the entire surface reconstruction.
  sigma.set(0,0,0)
  for(const p of points){
   start.subVectors(p.pos,mean)
   sigma.add(start.multiply(start))
  }
  for(const k of ['x','y','z']){
   const span=d+2.35*Math.sqrt(sigma[k]/points.length)
   box.min[k]=Math.max(box.min[k],mean[k]-span)
   box.max[k]=Math.min(box.max[k],mean[k]+span)
  }
  box.getSize(step).divideScalar(N-9)
  mesh.visible=Math.max(step.x,step.y,step.z)<d*1.6
  if(!mesh.visible)return false
  step.max(start.setScalar(.43*d))
  box.getCenter(mesh.position)
  mesh.scale.copy(step).multiplyScalar(N/2)
  start.subVectors(mesh.position,mesh.scale)
  mesh.reset()
  const {field}=mesh,h=1.46*d,rr=1/(h*h)
  const sx=step.x,sy=step.y,sz=step.z
  for(const {pos} of points){
   const x=pos.x-start.x,y=pos.y-start.y,z=pos.z-start.z
   const x0=Math.max(0,Math.ceil((x-h)/sx)),x1=Math.min(N-1,Math.floor((x+h)/sx))
   const y0=Math.max(0,Math.ceil((y-h)/sy)),y1=Math.min(N-1,Math.floor((y+h)/sy))
   const z0=Math.max(0,Math.ceil((z-h)/sz)),z1=Math.min(N-1,Math.floor((z+h)/sz))
   for(let iz=z0;iz<=z1;iz++){
    const dz=(z-iz*sz)**2
    for(let iy=y0;iy<=y1;iy++){
     const yz=(y-iy*sy)**2+dz,offset=N*(iy+N*iz)
     for(let ix=x0;ix<=x1;ix++){
      const k=1-((x-ix*sx)**2+yz)*rr
      if(k>0)field[ix+offset]+=k*k*k
     }
    }
   }
  }
  mesh.update()
  return true
 }
}

function droplets(root,emitter){
 const {config,points,diameter:d}=emitter,water=config.type==='water'
 const material=water?waterMaterial(config.color):new T.MeshStandardMaterial({
  color:config.color,emissive:config.color,emissiveIntensity:.26,roughness:.31,metalness:.18
 })
 const surface=water&&freeSurface(root,emitter,material)
 const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material,config.count)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false
 if(water){mesh.onBeforeRender=captureBackground;mesh.renderOrder=2.1}
 root.add(mesh)
 const matrix=new T.Matrix4()
 return ()=>{
  const enclosed=surface&&surface()
  mesh.count=points.length
  for(let i=0;i<points.length;i++){
   const {pos,age}=points[i]
   const r=water?(enclosed?.4:.51)*d:.5*d*Math.min(1,8*(1-age/config.life))
   mesh.setMatrixAt(i,matrix.makeScale(r,r,r).setPosition(pos))
  }
  mesh.instanceMatrix.needsUpdate=true
 }
}

function smoke(root,emitter){
 const {config,points,diameter:d}=emitter
 const geometry=new T.InstancedBufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
 geometry.setIndex([0,1,2,2,3,0])
 const attr=name=>{
  const data=new T.InstancedBufferAttribute(new Float32Array(4*config.count),4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute(name,data)
  return data
 }
 const center=attr('cloud'),style=attr('style')
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color(config.color)}},
  vertexShader:`
   attribute vec4 cloud,style;
   varying vec2 uv0;
   varying vec2 fade;
   void main(){
    vec4 p=modelViewMatrix*vec4(cloud.xyz,1.);
    p.xy+=position.xy*cloud.w*length(modelViewMatrix[0].xyz);
    uv0=mat2(style.x,style.y,-style.y,style.x)*position.xy;
    fade=style.zw;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   uniform vec3 tint;
   varying vec2 uv0;
   varying vec2 fade;
   float hash(vec2 p){
    vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
   }
   float noise(vec2 p){
    vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),
     mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);
   }
   void main(){
    vec2 q=uv0*3.+fade.y;
    float n=.6*noise(q)+.3*noise(q*2.35)+.1*noise(q*5.2);
    float a=1.-smoothstep(.07,.96,length(uv0)+.44*(n-.5));
    gl_FragColor=vec4(tint*(.66+.78*n),a*a*fade.x);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(geometry,mat)
 mesh.renderOrder=4;mesh.frustumCulled=false
 root.add(mesh)
 return ()=>{
  geometry.instanceCount=points.length
  for(let i=0;i<points.length;i++){
   const {pos,phase,age}=points[i],f=age/config.life,a=phase+Math.sin(phase)*age*.56
   center.setXYZW(i,pos.x,pos.y,pos.z,d*(.63+2.35*f))
   style.setXYZW(i,Math.cos(a),Math.sin(a),.24*Math.min(1,age*8)*(1-f)**1.4,phase+age*.24)
  }
  center.needsUpdate=style.needsUpdate=true
 }
}

// SoftwareViewer reads CPU vertex positions directly, without GPU instancing.
function softwareMesh(root,{points,config,diameter:d}){
 const geometry=new T.BufferGeometry(),base=new T.OctahedronGeometry(1)
 const a=base.attributes.position
 const positions=new T.BufferAttribute(new Float32Array(a.count*config.count*3),3)
 geometry.setAttribute('position',positions)
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color:config.color}))
 mesh.frustumCulled=false
 root.add(mesh)
 base.dispose()
 return ()=>{
  positions.count=points.length*a.count
  let k=0
  for(const {pos,age} of points){
   const f=age/config.life,r=d*(config.type==='smoke'?(.22+.64*f)*(1-f):.62)
   for(let i=0;i<a.count;i++)positions.setXYZ(k++,pos.x+r*a.getX(i),pos.y+r*a.getY(i),pos.z+r*a.getZ(i))
  }
  positions.needsUpdate=true
 }
}
export function renderer(root,emitter,software){
 return (software?softwareMesh:emitter.config.type==='smoke'?smoke:droplets)(root,emitter)
}
