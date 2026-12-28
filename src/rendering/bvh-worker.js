import * as T from 'three'
import {MeshBVH,CENTER} from 'three-mesh-bvh'
import {WebGLPathTracer,GradientEquirectTexture} from 'three-gpu-pathtracer/src/index.js'

const types={DirectionalLight:T.DirectionalLight,PointLight:T.PointLight,SpotLight:T.SpotLight,RectAreaLight:T.RectAreaLight}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let paused=false
async function ready(){while(paused)await delay(80)}
const put=(o,m)=>{
 o.matrixAutoUpdate=false
 o.matrix.fromArray(m)
 o.matrix.decompose(o.position,o.quaternion,o.scale)
 o.updateMatrixWorld(true)
 return o
}

export function unpack(data){
 const scene=new T.Scene()
 const textures=data.textures.map(t=>{
  const tex=new T.DataTexture(t.data,t.width,t.height,t.format,t.type)
  tex.flipY=t.flipY;tex.colorSpace=t.colorSpace;tex.wrapS=t.wrapS;tex.wrapT=t.wrapT
  tex.matrixAutoUpdate=false;tex.matrix.fromArray(t.matrix)
  tex.needsUpdate=true
  return tex
 })
 const materials=data.materials.map(({maps,...values})=>{
  const m=new T.MeshPhysicalMaterial()
  for(const [k,v] of Object.entries(values)){
   if(m[k]?.fromArray)m[k].fromArray(v)
   else m[k]=v
  }
  for(const [k,i] of Object.entries(maps))if(i!=null)m[k]=textures[i]
  return m
 })
 for(const {attributes,index,matrices,groups,ids} of data.meshes){
  const g=new T.BufferGeometry()
  for(const [k,v] of Object.entries(attributes))g.setAttribute(k,new T.BufferAttribute(...v))
  if(index)g.setIndex(new T.BufferAttribute(index,1))
  const m=ids.length===1?materials[ids[0]]:ids.map(i=>materials[i])
  if(ids.length>1)g.groups=groups
  for(const matrix of matrices)scene.add(put(new T.Mesh(g,m),matrix))
 }
 for(const {type,matrix,color,target,...values} of data.lights){
  const Light=types[type]
  if(!Light)continue
  const l=put(new Light(),matrix)
  l.color.fromArray(color);Object.assign(l,values)
  if(target){l.target.position.fromArray(target);scene.add(l.target)}
  scene.add(l)
 }
 if(data.ground){
  const f=new T.Mesh(new T.PlaneGeometry(data.ground.size,data.ground.size),new T.MeshStandardMaterial({color:'#525762',roughness:.65}))
  f.quaternion.fromArray(data.ground.q);scene.add(f)
 }
 scene.background=new T.Color(data.background)
 if(data.environment!=null)scene.environment=textures[data.environment]
 else{
  const env=new GradientEquirectTexture(256,128)
  env.topColor.set('#ffffff');env.bottomColor.set('#6c727a');env.update();scene.environment=env
 }
 scene.environmentIntensity=data.environmentIntensity
 scene.environmentRotation.fromArray(data.rotation)
 const camera=put(data.camera.ortho?new T.OrthographicCamera():new T.PerspectiveCamera(),data.camera.matrix)
 camera.projectionMatrix.fromArray(data.camera.projection)
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 return {scene,camera}
}

// No CPU spin or finish/readPixels. Let the browser and the desktop use the GPU
// between small dispatches, with only one tile queued at a time.
export async function waitForGPU(gl,sleep=delay){
 const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
 if(!sync)throw Error('GPU sin sincronización. Prueba CPU.')
 gl.flush()
 const start=performance.now()
 try{
  for(;;){
   await sleep(3)
   const result=gl.clientWaitSync(sync,0,0)
   if(result===gl.ALREADY_SIGNALED||result===gl.CONDITION_SATISFIED)return performance.now()-start
   if(result===gl.WAIT_FAILED||gl.isContextLost()||performance.now()-start>20000)throw Error('GPU ocupada. Prueba el modo CPU.')
  }
 }finally{gl.deleteSync(sync)}
}

// A joint bilateral pass. Similarity comes from the clean viewport guide
// rather than noisy individual rays, so a black outlier can still recover.
// Averaging squared intensities approximates linear light in display space.
export function denoise(pixels,guide,width,height,samples){
 const result=new Uint8ClampedArray(pixels.length)
 const radius=samples<=4?3:2
 const invSpatial=samples<=4?.205:samples<=12?.32:.56
 const maxDelta=3*255**2
 const range=new Float32Array(maxDelta+1)
 for(let i=0;i<range.length;i++)range[i]=Math.exp(-i/(2*36**2))
 const kernel=[]
 for(let y=-radius;y<=radius;y++)for(let x=-radius;x<=radius;x++){
  const d=x*x+y*y
  if(d<=radius*radius)kernel.push([x,y,4*(x+y*width),Math.exp(-d*invSpatial)])
 }
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=4*(x+width*y)
  let total=0,r=0,g=0,b=0
  for(let k=0;k<kernel.length;k++){
   const item=kernel[k]
   if(x+item[0]<0||x+item[0]>=width||y+item[1]<0||y+item[1]>=height)continue
   const j=i+item[2]
   const d0=guide[i]-guide[j],d1=guide[i+1]-guide[j+1],d2=guide[i+2]-guide[j+2]
   const weight=item[3]*range[d0*d0+d1*d1+d2*d2]
   total+=weight
   r+=weight*pixels[j]**2;g+=weight*pixels[j+1]**2;b+=weight*pixels[j+2]**2
  }
  result[i]=Math.sqrt(r/total);result[i+1]=Math.sqrt(g/total);result[i+2]=Math.sqrt(b/total);result[i+3]=pixels[i+3]
 }
 return result
}

function filterImage(frame,guide,plan){
 const {width,height,samples}=plan
 if(!guide||guide.length!==width*height*4)return null
 const dest=new OffscreenCanvas(width,height)
 const ctx=dest.getContext('2d',{willReadFrequently:true})
 if(!ctx)return null
 ctx.drawImage(frame,0,0)
 const image=ctx.getImageData(0,0,width,height)
 const clean=denoise(image.data,guide,width,height,samples)
 ctx.putImageData(new ImageData(clean,width,height),0,0)
 return dest.transferToImageBitmap()
}

async function trace(data){
 await ready()
 const {plan}=data,{width,height,samples}=plan
 const canvas=new OffscreenCanvas(width,height)
 const renderer=new T.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true,powerPreference:'default'})
 const gl=renderer.getContext()
 let failed=false,tracer
 try{
  if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('Esta GPU no admite el trazado. Prueba CPU.')
  renderer.setSize(width,height,false)
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=data.exposure
  renderer.debug.onShaderError=()=>{failed=true}
  self.postMessage({phase:'Preparando geometría…'})
  const {scene,camera}=unpack(data)
  tracer=new WebGLPathTracer(renderer)
  tracer.bounces=plan.bounces;tracer.transmissiveBounces=plan.bounces
  tracer.textureSize.set(plan.texture,plan.texture)
  tracer.minSamples=1;tracer.renderDelay=0;tracer.fadeDuration=0;tracer.rasterizeScene=false
  // The merged geometry already lives here. Avoid a second worker and a
  // second transfer of all vertices. Indirect storage keeps material indices.
  tracer.setBVHWorker({async generate(geometry){
   await delay(0);await ready()
   return new MeshBVH(geometry,{strategy:CENTER,indirect:true,maxLeafSize:5})
  }})
  await tracer.setSceneAsync(scene,camera)
  self.postMessage({phase:'Compilando…'})
  await waitForGPU(gl)
  let pixels=116,spent=0,n=0,last=0,compiled=false
  const firstScale=width*height>110000?Math.sqrt(60000/(width*height)):1
  const firstWeight=firstScale===1?0:firstScale*firstScale
  let preview=firstScale!==1
  // Show shaded geometry immediately, then a short ray-traced preview before
  // letting the requested output resolution accumulate its own clean samples.
  tracer.renderScale=firstScale
  tracer.tiles.set(Math.ceil(width*firstScale/pixels),Math.ceil(height*firstScale/pixels))
  while(tracer.samples<samples){
   await ready()
   if(gl.isContextLost()||failed)throw Error('No se puede trazar en esta GPU. Prueba CPU.')
   if(tracer.isCompiling){await delay(16);continue}
   const before=tracer.samples
   const size=tracer.tiles.x*tracer.tiles.y
   const finish=before+1/size+1e-6>=Math.floor(before)+1
   tracer.renderToCanvas=finish
   tracer.renderSample()
   const ms=await waitForGPU(gl)
   if(tracer.samples===before){await delay(12);continue}
   if(compiled){spent+=ms;n++}
   compiled=true
   const count=tracer.samples
   const complete=Number.isInteger(count),done=!preview&&count>=samples
   if(complete||performance.now()-last>150){
    const frame=complete?canvas.transferToImageBitmap():null
    const percent=100*(preview?firstWeight*count:firstWeight+count)/(samples+firstWeight)
    const phase=preview?'Vista previa con rayos…':Math.floor(count)+' / '+samples+' muestras · '+Math.floor(percent)+' %'
    let clean
    if(done){
     self.postMessage({phase:'Reduciendo ruido…',percent:99.9})
     try{clean=filterImage(frame,data.guide,plan)}catch{ /* Keep the native image on a limited browser. */ }
    }
    self.postMessage({frame,clean,preview,phase,percent,done},[frame,clean].filter(Boolean))
    last=performance.now()
   }
   if(complete){
    if(preview){preview=false;tracer.renderScale=1;tracer.reset()}
    // Retile only between samples. A running generator keeps its old grid.
    if(n&&spent/n>16)pixels=Math.max(52,Math.round(pixels*.74))
    else if(n&&spent/n<6)pixels=Math.min(192,Math.round(pixels*1.22))
    tracer.tiles.set(Math.ceil(width/pixels),Math.ceil(height/pixels))
    spent=0;n=0
   }
   await delay(Math.max(3,Math.min(24,Math.round(ms*.55))))
  }
 }finally{
  tracer?.dispose();renderer.dispose();renderer.forceContextLoss()
 }
}
if(typeof self!=='undefined'&&typeof document==='undefined')self.onmessage=({data:msg})=>{
 paused=msg.paused
 if(msg.data)trace(msg.data).catch(e=>self.postMessage({error:e.message||'GPU no disponible. Usa CPU.'}))
}
