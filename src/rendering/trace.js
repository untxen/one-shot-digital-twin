import * as T from 'three'

const levels={
 draft:{samples:4,bounces:2,maxPixels:200000,texture:256},
 normal:{samples:12,bounces:3,maxPixels:520000,texture:384},
 fine:{samples:32,bounces:4,maxPixels:1200000,texture:512}
}
export function gpuPlan(width,height,opts={}){
 const q=Object.hasOwn(levels,opts.quality)?levels[opts.quality]:levels.draft
 const ratio=Math.max(1,height)/Math.max(1,width)
 const desired=Math.min(1280,Math.max(240,opts.width||400))
 const w=Math.max(1,Math.floor(Math.min(desired,Math.sqrt(q.maxPixels/ratio),1800/ratio)))
 return {...q,width:w,height:Math.max(1,Math.floor(Math.min(q.maxPixels/w,1800,w*ratio)))}
}

function textureData(t,size){
 const image=t?.image
 if(!image?.width||!image.height)return null
 const {width:w,height:h}=image
 const s=Math.min(1,size/Math.max(w,h)),width=Math.max(1,Math.round(w*s)),height=Math.max(1,Math.round(h*s))
 let data,type,format
 if(image.data){
  type=t.type;format=t.format
  const pixels=image.data,stride=pixels.length/(w*h)
  if(!Number.isInteger(stride)||stride>4)return null
  if(s===1)data=pixels.slice()
  else{
   data=new pixels.constructor(width*height*stride)
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(Math.floor(y/s)*w+Math.floor(x/s))*stride
    for(let k=0;k<stride;k++)data[(y*width+x)*stride+k]=pixels[i+k]
   }
  }
 }else{
  const c=document.createElement('canvas');c.width=width;c.height=height
  const ctx=c.getContext('2d')
  ctx.drawImage(image,0,0,width,height)
  data=new Uint8Array(ctx.getImageData(0,0,width,height).data.buffer)
  type=T.UnsignedByteType;format=T.RGBAFormat
 }
 if(t.matrixAutoUpdate)t.updateMatrix()
 return {width,height,data,type,format,flipY:t.flipY,colorSpace:t.colorSpace,wrapS:t.wrapS,wrapT:t.wrapT,matrix:t.matrix.toArray()}
}

// Copy compact buffers, never transfer anything owned by the interactive editor.
export async function collectGPU(view,plan,cancelled=()=>false){
 const meshes=[],materials=[],textures=[],buffers=[],lights=[],matIds=new Map(),texIds=new Map()
 const source=[]
 view.root.updateMatrixWorld(true)
 function include(o){if(o.isMesh&&o.geometry.attributes.position)source.push(o)}
 if(!view.wiringOnly)view.root.traverseVisible(include)
 view.wiringRoot?.updateMatrixWorld(true)
 view.wiringRoot?.traverseVisible(include)
 const vec=new T.Vector3(),instance=new T.Matrix4(),matrix=new T.Matrix4()
 const capture=(t,limit=plan.texture)=>{
  if(texIds.has(t))return texIds.get(t)
  const texture=textureData(t,limit)
  if(!texture)return null
  const id=textures.push(texture)-1
  texIds.set(t,id);buffers.push(texture.data.buffer);return id
 }
 function material(m){
  if(matIds.has(m))return matIds.get(m)
  const data={maps:{}}
  for(const k of ['color','emissive','attenuationColor','specularColor','normalScale','clearcoatNormalScale','sheenColor'])if(m[k])data[k]=m[k].toArray()
  for(const k of ['metalness','roughness','opacity','transparent','side','alphaTest','vertexColors','emissiveIntensity','transmission','ior','thickness','attenuationDistance','clearcoat','clearcoatRoughness','sheen','sheenRoughness','specularIntensity','iridescence','iridescenceIOR','iridescenceThicknessMinimum','iridescenceThicknessMaximum','flatShading'])if(m[k]!=null)data[k]=m[k]
  for(const k of ['map','normalMap','metalnessMap','roughnessMap','emissiveMap','alphaMap','transmissionMap','clearcoatMap','clearcoatNormalMap','clearcoatRoughnessMap','specularColorMap','specularIntensityMap','sheenColorMap','sheenRoughnessMap'])if(m[k]?.isTexture)data.maps[k]=capture(m[k])
  if(m.userData?.waterIOR)Object.assign(data,{transmission:.97,ior:m.userData.waterIOR,thickness:.31,opacity:1,transparent:false,attenuationDistance:.67,attenuationColor:[.51,.91,.98],color:[.92,.98,1]})
  const bottle=m.userData?.bottleOptics
  if(bottle==='body'||bottle==='wave'||bottle==='jet')Object.assign(data,{transmission:.94,ior:1.333,thickness:.07,opacity:1,transparent:false,attenuationDistance:.42,attenuationColor:[.66,.92,.99],color:[.92,.98,1]})
  if(m.name==='Visor_policarbonato'||bottle==='pet')Object.assign(data,{transmission:.92,ior:1.54,thickness:.002,opacity:1,transparent:false,color:[.98,.99,1]})
  const id=materials.push(data)-1;matIds.set(m,id);return id
 }
 let since=performance.now(),triangles=0
 for(const o of source){
  if(performance.now()-since>8){await new Promise(r=>setTimeout(r,0));since=performance.now()}
  if(cancelled())return null
  const g=o.geometry,attributes={},index=g.index?.array.slice()
  const count=o.isInstancedMesh?o.count:1
  triangles+=count*(index?.length||g.attributes.position.count)/3
  if(triangles>1800000)throw Error('Escena muy grande. Oculta grupos o usa el render CPU.')
  if(index)buffers.push(index.buffer)
  for(const name of ['position','normal','tangent','uv','color']){
   const attr=g.attributes[name]
   if(!attr)continue
   const deformed=name==='position'&&(o.isSkinnedMesh||o.morphTargetInfluences?.some(Boolean))
   const array=attr.isInterleavedBufferAttribute||deformed||attr.isFloat16BufferAttribute?new Float32Array(attr.count*attr.itemSize):attr.array.slice()
   if(deformed){
    for(let i=0;i<attr.count;i++)o.getVertexPosition(i,vec).toArray(array,i*3)
   }else if(attr.isInterleavedBufferAttribute||attr.isFloat16BufferAttribute){
    for(let i=0;i<attr.count;i++)for(let k=0;k<attr.itemSize;k++)array[i*attr.itemSize+k]=attr.getComponent(i,k)
   }
   attributes[name]=[array,attr.itemSize,!(array instanceof Float32Array)&&attr.normalized]
   buffers.push(array.buffer)
  }
  const ids=[].concat(o.realMat||o.material).map(material)
  const matrices=[]
  if(o.isInstancedMesh){
   for(let i=0;i<count;i++){o.getMatrixAt(i,instance);matrices.push(matrix.multiplyMatrices(o.matrixWorld,instance).toArray())}
  }else matrices.push(o.matrixWorld.toArray())
  meshes.push({attributes,index,matrices,groups:g.groups,ids})
 }
 let environmentIntensity=view.scene.environmentIntensity
 for(const light of [...view.lights.children,...view.lighting.units.values()]){
  if(!light.isLight||!light.visible)continue
  if(light.isAmbientLight){environmentIntensity+=light.intensity;continue}
  light.updateWorldMatrix(true,false)
  const l={type:light.type,matrix:light.matrixWorld.toArray(),color:light.color.toArray(),intensity:light.intensity*(light.parent===view.lights ? .68 : 1)}
  if(light.target)l.target=light.target.getWorldPosition(vec).toArray()
  for(const k of ['angle','width','height','radius','decay','distance','penumbra'])if(light[k]!=null)l[k]=light[k]
  lights.push(l)
 }
 const environment=view.scene.environment===view.lighting.env?null:capture(view.scene.environment,1024)
 view.camera.updateWorldMatrix(true,false)
 const camera={ortho:!!view.camera.isOrthographicCamera,matrix:view.camera.matrixWorld.toArray(),projection:view.camera.projectionMatrix.toArray()}
 const ground=view.doc.ground&&!view.doc.factory&&!view.wiringOnly?{size:view.size*200,q:view.floor.quaternion.toArray()}:null
 const data={plan,meshes,materials,textures,lights,camera,ground,background:view.doc.lighting.background||'#393f48',exposure:view.renderer.toneMappingExposure,environment,environmentIntensity,rotation:view.scene.environmentRotation.toArray()}
 return {data,buffers}
}

export function render(view,host,download,act,opts={}){
 if(typeof OffscreenCanvas==='undefined'||!OffscreenCanvas.prototype.transferToImageBitmap||!view.renderer.extensions?.has('EXT_color_buffer_float'))throw Error('Trazado GPU en segundo plano no disponible.')
 const plan=gpuPlan(view.host.clientWidth,view.host.clientHeight,opts)
 const worker=new Worker(new URL('./bvh-worker.js',import.meta.url),{type:'module'})
 host.innerHTML='<div class="title">GPU <span class="info" id="samples"></span><div class="grow"></div><button id="tracePause">Pausar</button><button id="traceClean" title="Alternar reducción de ruido" hidden></button>'+act('savetrace','PNG','Download','muted')+act('exittrace','','X')+'</div><canvas></canvas><progress max="100" value="0"></progress>'
 host.hidden=false
 const status=host.querySelector('#samples'),button=host.querySelector('[data-act=savetrace]'),progress=host.querySelector('progress'),pause=host.querySelector('#tracePause')
 const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false})
 const filter=host.querySelector('#traceClean')
 let raw,clean,filtered=true
 const display=()=>{
  ctx.drawImage(filtered?clean:raw,0,0)
  filter.textContent=filtered?'Ruido reducido':'Original'
  filter.setAttribute('aria-pressed',String(filtered))
  filter.classList.toggle('active',filtered)
 }
 filter.onclick=()=>{filtered=!filtered;display()}
 canvas.width=plan.width;canvas.height=plan.height;button.disabled=true
 let stopped=false,ended=false,paused=false,phase='Vista previa · Preparando…'
 const label=()=>{status.textContent=plan.width+' × '+plan.height+' · '+((paused||document.hidden)&&!ended?'En pausa':phase)}
 const sync=()=>{
  if(ended||stopped)return
  pause.textContent=paused?'Continuar':'Pausar';label()
  worker.postMessage({paused:paused||document.hidden})
 }
 const release=()=>{worker.terminate();document.removeEventListener('visibilitychange',sync);pause.disabled=true;ended=true}
 const fail=reason=>{if(!stopped&&!ended){release();phase=reason||'GPU no disponible. Usa CPU.';label()}}
 pause.onclick=()=>{paused=!paused;sync()}
 document.addEventListener('visibilitychange',sync)
 worker.onerror=e=>fail(e.message)
 worker.onmessage=({data})=>{
  if(stopped){data.frame?.close();data.clean?.close();return}
  if(data.error)return fail(data.error)
  if(data.frame){
   if(data.clean){
    raw=data.frame;clean=data.clean;pause.hidden=true;filter.hidden=false;display()
   }else{ctx.drawImage(data.frame,0,0);data.frame.close()}
   button.disabled=!!data.preview
  }
  if(data.percent!=null)progress.value=data.percent
  if(data.phase)phase=data.phase
  if(data.done)release()
  label()
 }
 label()
 // The viewer's default framebuffer is discarded after compositing.
 view.invalidate();view.draw({selection:false});ctx.drawImage(view.renderer.domElement,0,0,plan.width,plan.height)
 const start=requestAnimationFrame(async()=>{
  try{
   const job=await collectGPU(view,plan,()=>stopped||ended)
   if(!job||stopped||ended)return
   try{
    job.data.guide=ctx.getImageData(0,0,plan.width,plan.height).data
    job.buffers.push(job.data.guide.buffer)
   }catch{ /* The raw path-traced result does not require the guide. */ }
   worker.postMessage({data:job.data,paused:paused||document.hidden},job.buffers)
  }catch(e){fail(e.message)}
 })
 return {
  status:()=>status.textContent,
  stop(){stopped=true;cancelAnimationFrame(start);release();raw?.close();clean?.close();host.hidden=true;host.innerHTML=''},
  save(){if(button.disabled)throw Error('Espera a que termine la primera muestra.');canvas.toBlob(b=>{if(b)download(b,'EasyTwin_GPU.png')})}
 }
}
