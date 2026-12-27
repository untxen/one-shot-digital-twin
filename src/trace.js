import * as T from 'three'
import {WebGLPathTracer,GradientEquirectTexture} from 'three-gpu-pathtracer'
export function render(view,host,download,act){
 const r=new T.WebGLRenderer({preserveDrawingBuffer:true,powerPreference:'high-performance'})
 if(!r.extensions.has('EXT_color_buffer_float')){
  r.dispose()
  throw Error('Esta GPU no ofrece texturas de coma flotante para el trazado de rayos. Puedes seguir usando Materiales.')
 }
 const s=new T.Scene(),camera=view.camera.clone()
 view.draw();s.background=new T.Color(view.doc.lighting.background||'#393f48')
 const env=new GradientEquirectTexture(256,128)
 env.topColor.set('#ffffff');env.bottomColor.set('#6c727a');env.update()
 s.environment=view.scene.environment===view.lighting.env?env:view.scene.environment
 s.environmentIntensity=view.scene.environmentIntensity;s.environmentRotation.copy(view.scene.environmentRotation)
 const root=view.root.clone(true)
 const meshes=[]
 view.root.traverse(o=>{if(o.isMesh)meshes.push(o)})
 root.traverse(o=>{if(o.isMesh){const m=meshes.shift();o.material=m.realMat||m.material}})
 s.add(root)
 for(const l of [...view.lights.children,...view.lighting.units.values()].filter(x=>x.isLight&&x.visible)){
  if(l.isAmbientLight){s.environmentIntensity+=l.intensity;continue}
  const a=l.clone()
  if(l.target){a.target=l.target.clone();s.add(a.target)}
  if(l.parent===view.lights)a.intensity*=.68
  s.add(a)
 }
 const floor=new T.Mesh(new T.PlaneGeometry(view.size*200,view.size*200),new T.MeshStandardMaterial({color:'#525762',roughness:.65}))
 floor.rotation.copy(view.floor.rotation);if(view.doc.ground)s.add(floor)
 s.updateMatrixWorld(true);camera.updateMatrixWorld(true)
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=view.renderer.toneMappingExposure
 const width=Math.min(view.host.clientWidth,1280),height=width*view.host.clientHeight/view.host.clientWidth
 r.setSize(width,height,false)
 const tracer=new WebGLPathTracer(r)
 tracer.tiles.set(3,3);tracer.bounces=4;tracer.textureSize.set(512,512);tracer.minSamples=1
 tracer.renderDelay=0;tracer.fadeDuration=0
 host.innerHTML='<div class="title">Trazado de rayos <span class="info" id="samples">Preparando…</span><div class="grow"></div>'+act('savetrace','PNG','Download','muted')+act('exittrace','','X')+'</div>'
 host.append(r.domElement);host.hidden=false
 const status=host.querySelector('#samples')
 let id,failed=false
 r.debug.onShaderError=()=>{failed=true}
 function step(){
  try{
   tracer.renderSample()
   if(failed||r.getContext().isContextLost())throw Error('GPU no compatible')
   status.textContent=tracer.isCompiling?'Compilando…':Math.floor(tracer.samples)+' / 128 muestras'
   if(tracer.samples<128)id=requestAnimationFrame(step)
  }catch(e){status.textContent='No disponible en esta GPU';console.error(e)}
 }
 function stop(){
  cancelAnimationFrame(id);host.hidden=true;host.innerHTML=''
  tracer.dispose();floor.geometry.dispose();floor.material.dispose();env.dispose();r.dispose();r.forceContextLoss()
 }
 try{tracer.setScene(s,camera);step()}catch(e){stop();throw e}
 return {stop,save:()=>r.domElement.toBlob(b=>download(b,'Axis_render.png'))}
}
