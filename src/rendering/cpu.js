import * as T from 'three'
import {settings} from './ambient.js'
// Geometry uses metres. Plastic windows are single skins, so represent their
// two optical interfaces by one thin, parallel slab at the visible surface.
function dielectric(m){
 const tag=m?.userData?.bottleOptics
 if(m?.name==='Visor_policarbonato')return {ior:1.58,sheet:.003,absorption:[2.3,.8,.55]}
 if(tag==='pet')return {ior:1.57,sheet:.0005,absorption:[5.2,2.1,1.6]}
 if(tag==='body'||tag==='wave'||tag==='jet')return {ior:1.333,absorption:[6.7,2.35,.96]}
 const ior=m?.userData?.waterIOR
 if(Number.isFinite(ior)&&ior>1)return {ior,absorption:[1.65,.58,.31]}
}
function mapPixels(map){
 if(!map?.image||typeof document==='undefined')return null
 try{
  const c=document.createElement('canvas'),img=map.image,s=Math.min(1,768/Math.max(img.width,img.height))
  const w=c.width=Math.max(1,img.width*s),h=c.height=Math.max(1,img.height*s)
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0,w,h)
  return {w,h,flip:map.flipY,data:ctx.getImageData(0,0,w,h).data}
 }catch{return null}
}
export function collect(view,width=640,quality='normal'){
 view.draw();view.root.updateMatrixWorld(true)
 const ao=settings(view.ambientOcclusion)
 const ambientOcclusion=ao.enabled&&ao.strength>0&&!view.wiringOnly?
  {strength:ao.strength,radius:ao.radius/(view.doc.unit||1)}:null
 const meshes=[],materials=[],indices=new Map(),lights=[]
 const cam=view.camera;cam.updateMatrixWorld(true)
 const height=Math.max(1,Math.round(width*view.host.clientHeight/Math.max(1,view.host.clientWidth)))
 if(width*height>4000000)throw Error('Elige una resolución inferior o ensancha el visor.')
 let count=0,total=0
 function include(o){
  if(!o.isMesh||!o.geometry.attributes.position)return
  if(o.material?.transparent&&o.material.opacity<.21&&!o.userData.flexible&&!dielectric(o.material))return
  const g=o.geometry
  count+=g.attributes.position.count;total+=g.index?.count||g.attributes.position.count;meshes.push(o)
 }
 if(!view.wiringOnly)view.root.traverseVisible(include)
 view.wiringRoot?.traverseVisible(include)
 if(view.doc.ground&&!view.wiringOnly){
  const floor=new T.Mesh(new T.PlaneGeometry(view.size*200,view.size*200),new T.MeshStandardMaterial({color:'#565c65',roughness:.72}))
  floor.rotation.copy(view.floor.rotation);floor.updateMatrixWorld();include(floor)
 }
 if(!count)throw Error('La escena está vacía.')
 if(total>18000000||count>12000000)throw Error('Demasiada geometría para esta vista CPU. Oculta parte de la escena.')
 const position=new Float32Array(count*3),normal=new Float32Array(count*3),uv=new Float32Array(count*2),index=new Uint32Array(total),ids=new Uint32Array(total/3)
 const pt=new T.Vector3(),norm=new T.Matrix3()
 let i=0,k=0
 function id(m){
  if(indices.has(m))return indices.get(m)
  const n=materials.length;indices.set(m,n)
  const opacity=T.MathUtils.clamp((m?.transparent?m.opacity:1)*(1-(m?.transmission||0)),0,1)
  materials.push({color:m?.color?.toArray()||[.5,.5,.5],metal:m?.metalness??0,rough:m?.roughness??.6,emissive:m?.emissive?.toArray()||[0,0,0],map:mapPixels(m?.map),optics:dielectric(m),opacity})
  return n
 }
 for(const o of meshes){
  const g=o.geometry,a=g.attributes,p=a.position,M=o.matrixWorld
  norm.getNormalMatrix(M)
  for(let n=0;n<p.count;n++){
   pt.fromBufferAttribute(p,n).applyMatrix4(M).toArray(position,(n+i)*3)
   if(a.normal)pt.fromBufferAttribute(a.normal,n).applyNormalMatrix(norm).toArray(normal,(n+i)*3)
   if(a.uv){uv[2*(n+i)]=a.uv.getX(n);uv[2*(n+i)+1]=a.uv.getY(n)}
  }
  const len=g.index?.count||p.count,ms=[].concat(o.realMat||o.material)
  for(let n=0;n<len;n++)index[k+n]=i+(g.index?g.index.getX(n):n)
  ids.fill(id(ms[0]),k/3,(k+len)/3)
  if(ms.length>1)for(const r of g.groups)ids.fill(id(ms[r.materialIndex]),(k+r.start)/3,(k+Math.min(len,r.start+r.count))/3)
  k+=len;i+=p.count
 }
 for(const l of [view.key,view.fill,view.rim,...view.lighting.units.values()]){
  if(!l.visible||!l.intensity)continue
  const type=l.isDirectionalLight?'sun':l.isSpotLight?'spot':l.isRectAreaLight?'area':l.isAmbientLight?'ambient':'point'
  const dir=l.target?l.target.position.clone().sub(l.position).normalize():new T.Vector3(0,0,-1).applyQuaternion(l.quaternion)
  lights.push({type,position:l.position.toArray(),direction:dir.toArray(),color:l.color.toArray(),intensity:l.intensity,area:l.width*l.height,
   u:new T.Vector3(l.width||0,0,0).applyQuaternion(l.quaternion).toArray(),v:new T.Vector3(0,l.height||0,0).applyQuaternion(l.quaternion).toArray(),
   outer:Math.cos(l.angle||0),inner:Math.cos((l.angle||0)*(1-(l.penumbra||0))),shadow:view.doc.lighting.shadows&&(l.parent===view.lights?l.castShadow:l.userData.cpuShadow!==false)})
 }
 return {width,height,position,normal,uv,index,ids,materials,lights,ambientOcclusion,exposure:view.renderer.toneMappingExposure,env:view.scene.environmentIntensity,background:view.doc.lighting.background,size:view.size,camera:new T.Matrix4().multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse).toArray(),origin:cam.position.toArray(),ortho:!!cam.isOrthographicCamera,samples:quality==='fine'?4:1,reflections:quality!=='draft'}
}
export function render(view,host,download,act,opts={}){
 const data=collect(view,opts.width||640,opts.quality),worker=new Worker(new URL('./cpu-worker.js',import.meta.url),{type:'module'})
 let complete=false
 host.innerHTML='<div class="title">CPU <span class="info" id="samples">Preparando…</span><div class="grow"></div>'+act('savetrace','PNG','Download','muted')+act('exittrace','','X')+'</div><canvas></canvas><progress max="100" value="0"></progress>'
 host.hidden=false
 const status=host.querySelector('#samples'),button=host.querySelector('[data-act=savetrace]'),progress=host.querySelector('progress')
 const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d')
 canvas.width=data.width;canvas.height=data.height;button.disabled=true
 function fail(e){status.textContent='Error CPU · '+e;worker.terminate()}
 worker.onerror=e=>fail(e.message)
 worker.onmessage=({data:r})=>{
  if(r.error)return fail(r.error)
  ctx.putImageData(new ImageData(r.pixels,r.width,r.count),0,r.y)
  progress.value=Math.round(100*(r.y+r.count)/data.height)
  status.textContent=data.width+' × '+data.height+' · '+progress.value+' %'
  if(r.complete){complete=true;button.disabled=false;worker.terminate()}
 }
 worker.postMessage(data,[data.position.buffer,data.normal.buffer,data.uv.buffer,data.index.buffer,data.ids.buffer])
 return {stop(){worker.terminate();host.hidden=true;host.innerHTML=''},save(){if(!complete)throw Error('Espera al final del render CPU.');canvas.toBlob(b=>download(b,'Axis_CPU.png'))},status:()=>status.textContent}
}
