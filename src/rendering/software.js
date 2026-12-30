import * as T from 'three'
import {shadeSelection} from './selection.js'
// Lightweight z-buffer for machines without WebGL2. Geometry stays in the same scene.
export class SoftwareViewer{
 constructor(view){
  this.view=view;this.domElement=document.createElement('canvas');this.shadowMap={}
  this.ctx=this.domElement.getContext('2d');this.cache=new WeakMap()
 }
 setPixelRatio(){}
 setSize(w,h){const s=Math.min(1,930/w,720/h);this.domElement.width=Math.round(w*s);this.domElement.height=Math.round(h*s)}
 render(scene,camera){
  const v=this.view,ctx=this.ctx,w=this.domElement.width,h=this.domElement.height
  if(!w||!h)return
  camera.updateMatrixWorld();scene.updateMatrixWorld()
  const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const project=p=>{const a=p.clone().applyMatrix4(vp);return [(1+a.x)*w/2,(1-a.y)*h/2,a.z]}
  ctx.clearRect(0,0,w,h)
  if(scene.background?.isColor){ctx.fillStyle='#'+scene.background.getHexString();ctx.fillRect(0,0,w,h)}
  function segment(a,b,c,width=1){
   const u=project(a),t=project(b)
   if(Math.max(u[2],t[2])>1||Math.min(u[2],t[2])< -1)return
   ctx.beginPath();ctx.moveTo(u[0],u[1]);ctx.lineTo(t[0],t[1]);ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke()
  }
  if(v.grid.visible&&!v.wiringOnly){
   const z=v.doc.axis==='Z',pt=(x,y)=>new T.Vector3(x,z?y:0,z?0:y).multiplyScalar(v.step*.5)
   for(let i=-16;i<=16;i++){segment(pt(i,-16),pt(i,16),i?'#b0c1db24':'#68c993aa');segment(pt(-16,i),pt(16,i),i?'#b0c1db24':'#f67767aa')}
  }
  const pixels=ctx.getImageData(0,0,w,h),buf=pixels.data
  const depth=new Float64Array(w*h).fill(Infinity)
  const mask=v.selection?.visible&&v.selection.labels?.size?new Uint8Array(w*h):null
  const lighting=[v.key,v.fill,v.rim,...v.lighting.units.values()].filter(l=>l.visible&&l.intensity>0).slice(0,18)
  const am=scene.environmentIntensity*.43
  const pos=new T.Vector3(),normal=new T.Vector3(),sun=new T.Vector3(),p1=new T.Vector3(),p2=new T.Vector3()
  const set=(a,i)=>p1.fromBufferAttribute(a,i)
  const frustum=v.walkRoot?new T.Frustum().setFromProjectionMatrix(vp):null
  const subtrees=v.wiringOnly?[v.wiringRoot]:[v.root,v.trialRoot,v.walkRoot,v.wiringRoot,v.safetyPreview,v.softRoot,v.aiRoot,v.pandaRoot,v.effectorRoot,v.mediaRoot]
  const bottles=[],eye=new T.Vector3(),forward=camera.getWorldDirection(new T.Vector3()).negate()
  const petFrustum=frustum||new T.Frustum().setFromProjectionMatrix(vp)
  // The PET has to be drawn after its contents and label. Reuse the
  // original z-buffer and discard collapsed or offscreen moulds up front.
  const draw=(o,pet=false)=>{
   if(!o.isMesh||!o.geometry.attributes.position)return
   const label=mask?v.selection.labels.get(o)||0:0
   if(frustum&&o.frustumCulled&&!frustum.intersectsObject(o))return
   if(!pet&&o.material?.transparent&&o.material.opacity<.21&&!o.userData.flexible){
    if(o.material.userData?.bottleOptics==='pet'&&o.matrixWorld.getMaxScaleOnAxis()>.0001&&
       (frustum||petFrustum.intersectsObject(o)))bottles.push(o)
    return
   }
   const g=o.geometry,geo=g.attributes.position,indices=g.index?.array,N=geo.count
   let out=this.cache.get(g);if(!out||out.length!==3*N){out=new Float64Array(N*3);this.cache.set(g,out)}
   const m=new T.Matrix4().multiplyMatrices(vp,o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(o.matrixWorld)
   for(let i=0;i<N;i++){const a=set(geo,i).applyMatrix4(m);out[i*3]=(a.x+1)*w*.5;out[i*3+1]=(1-a.y)*h*.5;out[i*3+2]=a.z}
   const mat=[].concat(o.material)[0],mainColor=mat?.color||new T.Color(.6,.6,.6)
   const regions=o.userData.eplan&&Array.isArray(o.material)?g.groups:null
   let group=0,c=mainColor
   const len=indices?.length||N
   for(let j=0;j<len;j+=3){
    if(regions&&regions[group]?.start===j)c=o.material[regions[group++].materialIndex].color
    const a=3*(indices?indices[j]:j),b=3*(indices?indices[j+1]:j+1),d=3*(indices?indices[j+2]:j+2)
    const x=out[a],y=out[a+1],z=out[a+2],x1=out[b],y1=out[b+1],z1=out[b+2],x2=out[d],y2=out[d+1],z2=out[d+2]
    if(Math.max(z,z1,z2)>1||Math.min(z,z1,z2)< -1)continue
    const l=Math.max(0,Math.floor(Math.min(x,x1,x2))),r=Math.min(w-1,Math.ceil(Math.max(x,x1,x2))),t=Math.max(0,Math.floor(Math.min(y,y1,y2))),u=Math.min(h-1,Math.ceil(Math.max(y,y1,y2)))
    if(l>r||t>u)continue
    const X=x1-x,Y=y1-y,U=x2-x,V=y2-y,det=X*V-Y*U
    if(Math.abs(det)<.01||pet&&det>0)continue
    pos.fromBufferAttribute(geo,a/3);p1.fromBufferAttribute(geo,b/3).sub(pos);p2.fromBufferAttribute(geo,d/3).sub(pos)
    normal.crossVectors(p1,p2).applyNormalMatrix(nm);if(det>0)normal.negate()
    pos.applyMatrix4(o.matrixWorld)
    let R=am,G=am,B=am
    for(const light of lighting){
     const isSun=light.isDirectionalLight
     sun.copy(light.position).sub(isSun?light.target.position:pos)
     const fall=isSun||light.isAmbientLight?1:1/Math.max(.001,sun.lengthSq())
     const v=light.intensity*fall*(light.isAmbientLight?.48:Math.max(0,normal.dot(sun.normalize()))*.38)
     R+=light.color.r*v;G+=light.color.g*v;B+=light.color.b*v
    }
    const channel=a=>Math.min(255,Math.sqrt(Math.max(0,a*this.toneMappingExposure))*235)
    const emit=frustum&&mat?.emissive?mat.emissiveIntensity:0
    const cr=channel(R*c.r+(emit?emit*mat.emissive.r:0)),cg=channel(G*c.g+(emit?emit*mat.emissive.g:0)),cb=channel(B*c.b+(emit?emit*mat.emissive.b:0))
    let alpha=1
    if(pet){
     const dir=camera.isOrthographicCamera?forward:eye.subVectors(camera.position,pos).normalize()
     const edge=1-Math.min(1,Math.abs(normal.dot(dir)))
     alpha=Math.min(.91,.18+edge*edge*.79)
    }
    for(let py=t;py<=u;py++)for(let px=l;px<=r;px++){
     const sx=px+.5-x,sy=py+.5-y,i=(sx*V-sy*U)/det,k=(X*sy-Y*sx)/det
     if(i<0||k<0||i+k>1||mat?.wireframe&&Math.min(i,k,1-i-k)>.08)continue
     const n=py*w+px,zp=z+i*(z1-z)+k*(z2-z)
     if(zp>=depth[n])continue
     depth[n]=zp
     if(mask)mask[n]=label
     if(pet){
      const b=4*n,opacity=alpha+(1-alpha)*buf[b+3]/255,a=alpha/opacity
      buf[b]+=a*(cr-buf[b]);buf[b+1]+=a*(cg-buf[b+1]);buf[b+2]+=a*(cb-buf[b+2]);buf[b+3]=opacity*255
     }else{buf[n*4]=cr;buf[n*4+1]=cg;buf[n*4+2]=cb;buf[n*4+3]=255}
    }
   }
  }
  for(const subtree of subtrees.filter(Boolean))subtree.traverseVisible(draw)
  for(const o of bottles)draw(o,true)
  if(mask)shadeSelection(buf,mask,depth,w,h,w/(v.host?.clientWidth||w))
  ctx.putImageData(pixels,0,0)
  const obj=v.tr?.object
  if(obj&&obj.visible&&v.selection?.visible!==false&&!v.wiringOnly){
   const origin=obj.getWorldPosition(new T.Vector3()),s=camera.isOrthographicCamera?(camera.top-camera.bottom)/camera.zoom*.14:camera.position.distanceTo(origin)*.083
   for(let i=0;i<3;i++){
    const dir=new T.Vector3().setComponent(i,s)
    if(v.tr.space==='local')dir.applyQuaternion(obj.getWorldQuaternion(new T.Quaternion()))
    segment(origin,dir.add(origin),['#ff5b50','#76ed97','#78a9ff'][i],3)
   }
  }
 }
}
