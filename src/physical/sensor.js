import {WebGLRenderTarget,SRGBColorSpace} from 'three'
import {SoftwareViewer} from '../rendering/software.js'

// An independent framebuffer keeps the inspector, selection and main lens untouched.
// Its canvas is reused. Call frameJPEG or drawImage now to freeze an exposure.
export function makeSensor(view,width=640,height=480){
 const {scene,renderer}=view
 const output=document.createElement('canvas')
 output.width=width;output.height=height
 const ctx=output.getContext('2d',{alpha:false,willReadFrequently:true})
 const cpu=view.software?new SoftwareViewer(Object.assign(Object.create(view),{tr:null})):null
 if(cpu)cpu.setSize(width,height)
 const target=cpu?null:new WebGLRenderTarget(width,height,{colorSpace:SRGBColorSpace,samples:2})
 const pixels=new Uint8Array(width*height*4),frame=ctx.createImageData(width,height)
 function render(camera){
  const hidden=[view.selection,view.tr?.getHelper(),view.lighting?.helper,view.grid,view.sensorOverlay].filter(o=>o?.visible)
  const previous=renderer.getRenderTarget?.()
  try{
   for(const o of hidden)o.visible=false
   scene.updateMatrixWorld(true)
   camera.updateWorldMatrix(true,false)
   view.lighting.sync()
   ctx.fillStyle='#242931';ctx.fillRect(0,0,width,height)
   if(cpu){
    cpu.toneMappingExposure=renderer.toneMappingExposure||1
    cpu.render(scene,camera)
    ctx.drawImage(cpu.domElement,0,0,width,height)
   }else{
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.readRenderTargetPixels(target,0,0,width,height,pixels)
    const stride=width*4
    for(let i=0;i<height;i++){
     const off=(height-1-i)*stride
     frame.data.set(pixels.subarray(off,off+stride),i*stride)
    }
    ctx.putImageData(frame,0,0)
   }
   return output
  }finally{
   renderer.setRenderTarget?.(previous)
   for(const o of hidden)o.visible=true
  }
 }
 render.dispose=()=>target?.dispose()
 return render
}
