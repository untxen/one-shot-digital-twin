import * as T from 'three'

// A small, independent ID pass shares vertex buffers with the originals. The
// overlay is composited only by Viewer.draw, never by a camera or USD writer.
const fragmentShader=`
 uniform sampler2D ids;
 uniform sampler2D selectedDepth;
 uniform sampler2D sceneDepth;
 uniform bool live;
 uniform vec2 pixel;
 varying vec2 uv0;
 // Distinct IDs retain a seam between adjacent members of a multi-selection.
 vec2 ring(float distance,float center){
  for(int i=0;i<8;i++){
   float a=float(i)*.7853981634;
   vec2 p=uv0+vec2(cos(a),sin(a))*pixel*distance;
   float label=texture2D(ids,p).r;
   if(label!=center&&(center>0.||label>0.))return p;
  }
  return vec2(-1.);
 }
 void main(){
  float id=texture2D(ids,uv0).r;
  vec2 hit=uv0;
  vec4 tint=vec4(1.,.51,.12,.145);
  vec4 line=vec4(1.,.55,.13,.98);
  if(id>0.){
   if(ring(1.25,id).x>=0.)tint=line;
  }else{
   hit=ring(1.45,0.);
   if(hit.x<0.)hit=ring(2.85,0.);
   if(hit.x<0.){
    hit=ring(4.25,0.);
    if(hit.x<0.)discard;
    tint=vec4(.098,.055,.027,.88);
   }else tint=line;
  }
  // Retain the source depth so nearer opaque objects occlude the overlay.
  float z=max(0.,texture2D(selectedDepth,hit).x-.00000024);
  if(live&&texture2D(sceneDepth,uv0).r<z)discard;
  gl_FragDepth=z;
  gl_FragColor=tint;
 }`
const vertexShader='varying vec2 uv0; void main(){ uv0=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }'

function visible(mesh,scene){
 for(let p=mesh;p;p=p.parent){
  if(!p.visible)return false
  if(p===scene)return true
 }
 return !scene
}
function eligible(o){
 if(!o.isMesh||!o.geometry?.attributes.position||o.isBatchedMesh)return false
 const m=o.material
 return Array.isArray(m)?m.some(x=>x?.visible&&x.opacity!==0):m?.visible&&m.opacity!==0
}
function proxy(o,material){
 // Use an ordinary Mesh as a non-owning draw record. In particular do not
 // allocate a second set of instance matrices, geometry or skeleton textures.
 const p=new T.Mesh(o.geometry,material)
 p.matrixAutoUpdate=false;p.matrixWorldAutoUpdate=false;p.frustumCulled=false
 if(o.isSkinnedMesh){
  p.isSkinnedMesh=true;p.skeleton=o.skeleton
  p.bindMatrix=o.bindMatrix;p.bindMatrixInverse=o.bindMatrixInverse
 }
 if(o.isInstancedMesh){
  p.isInstancedMesh=true;p.instanceColor=null;p.morphTexture=null
 }
 return p
}

export class Selection{
 constructor(proxies){
  this.proxies=proxies
  this.visible=true
  this.parts=[];this.roots=[];this.labels=new Map()
  this.mask=new T.Scene()
  this.mask.background=new T.Color(0)
  this.materials=new Map()
 }
 set(parts=[]){
  this.parts=parts
  this.roots=parts.map(o=>this.proxies.get(o)||o)
  this.labels.clear();this.mask.clear()
  // Fairly divide the draw budget for large selections. This is evaluated
  // on selection changes, not for every frame of a moving assembly.
  const share=Math.max(1,Math.floor(512/Math.max(1,parts.length)))
  for(const [i,root] of this.roots.entries()){
   if(this.labels.size>=512)break
   const label=1+i%254,stack=[root]
   let count=0
   while(stack.length&&count<share){
    const o=stack.pop()
    if(!o.visible)continue
    for(let n=o.children.length-1;n>=0;n--)stack.push(o.children[n])
    if(!eligible(o)||this.labels.has(o))continue
    this.labels.set(o,label);count++
   }
  }
  if(!parts.length&&this.target){
   this.target.dispose()
   this.target=null
   this.uniforms.ids.value=this.uniforms.selectedDepth.value=null
  }
 }
 sync(){
  // Imported robots and soft-body rigs may finish loading after the marker
  // has been selected. Their visual roots are not children of the document.
  if(this.parts.some((o,i)=>(this.proxies.get(o)||o)!==this.roots[i]))this.set(this.parts)
 }
 init(){
  const uniforms=this.uniforms={ids:{value:null},selectedDepth:{value:null},sceneDepth:{value:null},live:{value:false},pixel:{value:new T.Vector2()}}
  this.screen=new T.Scene()
  const triangle=new T.BufferGeometry()
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3))
  const quad=new T.Mesh(triangle,new T.ShaderMaterial({uniforms,fragmentShader,vertexShader,transparent:true,depthWrite:false,toneMapped:false}))
  quad.frustumCulled=false
  this.screen.add(quad)
  this.size=new T.Vector2();this.clip=new T.Vector4()
  this.sphere=new T.Sphere();this.frustum=new T.Frustum();this.vp=new T.Matrix4()
 }
 build(){
  for(const [o,id] of this.labels){
   if(!this.materials.has(id)){
    const mat=new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false})
    mat.color.setRGB(id/255,0,0)
    this.materials.set(id,mat)
   }
   this.mask.add(proxy(o,this.materials.get(id)))
  }
 }
 draw(view){
  if(!this.visible||!this.labels.size)return
  const {renderer:r,camera:c}=view
  if(!this.uniforms)this.init()
  if(!this.mask.children.length)this.build()
  const u=this.uniforms,live=view.liveRays&&view.shade!=='wire'
  const {x:width,y:height}=r.getDrawingBufferSize(this.size)
  if(!width||!height)return
  const ratio=r.getPixelRatio(),w=width/ratio,h=height/ratio
  let left=w,bottom=h,right=0,top=0
  this.frustum.setFromProjectionMatrix(this.vp.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse))
  let i=0
  for(const o of this.labels.keys()){
   const p=this.mask.children[i++]
   p.visible=false
   if(!visible(o,view.scene)||!eligible(o)||!o.layers.test(c.layers))continue
   const sphere=this.sphere
   const bounds=o.isInstancedMesh||o.isSkinnedMesh?o:o.geometry
   if(!bounds.boundingSphere)bounds.computeBoundingSphere()
   sphere.copy(bounds.boundingSphere).applyMatrix4(o.matrixWorld)
   if(o.frustumCulled&&!this.frustum.intersectsSphere(sphere))continue
   p.geometry=o.geometry;p.matrixWorld.copy(o.matrixWorld);p.visible=true
   p.layers.mask=o.layers.mask
   p.morphTargetInfluences=o.morphTargetInfluences
   if(o.isInstancedMesh){
    p.instanceMatrix=o.instanceMatrix;p.count=o.count;p.morphTexture=o.morphTexture
   }
   // Restrict the full-screen kernel to the projected bounds. If the
   // camera is inside a selected sphere, use the whole viewport.
   const v=sphere.center.applyMatrix4(c.matrixWorldInverse),radius=sphere.radius
   const z=c.isOrthographicCamera?1:-v.z
   if(!o.frustumCulled||!Number.isFinite(radius)||!c.isOrthographicCamera&&z<=radius){
    left=bottom=0;right=w;top=h
   }else{
    const dx=Math.abs(v.x/z),dy=Math.abs(v.y/z),scale=c.isOrthographicCamera?radius:radius/(z-radius)
    v.applyMatrix4(c.projectionMatrix)
    const x=(v.x+1)*w/2,y=(v.y+1)*h/2
    const a=scale*c.projectionMatrix.elements[0]*(c.isOrthographicCamera?1:1+dx)*w/2+6
    const b=scale*c.projectionMatrix.elements[5]*(c.isOrthographicCamera?1:1+dy)*h/2+6
    left=Math.min(left,x-a);bottom=Math.min(bottom,y-b)
    right=Math.max(right,x+a);top=Math.max(top,y+b)
   }
  }
  if(right<=left||top<=bottom)return
  if(!this.target)this.target=new T.WebGLRenderTarget(1,1,{
   depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),format:T.RedFormat,
   minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false
  })
  // Cap mask memory at ~12 MiB even on 4K displays. Stroke width remains
  // in CSS pixels, independent of pixel ratio, focal length and zoom.
  const k=Math.min(1,Math.sqrt(2400000/(width*height)))
  this.target.setSize(Math.max(1,Math.round(width*k)),Math.max(1,Math.round(height*k)))
  u.ids.value=this.target.texture;u.selectedDepth.value=this.target.depthTexture
  u.pixel.value.set(1/w,1/h)
  u.live.value=!!live;u.sceneDepth.value=live?view.livePass.base.depthTexture:null
  const prev=r.getRenderTarget(),auto=r.autoClear,scissor=r.getScissorTest()
  r.getScissor(this.clip)
  try{
   r.autoClear=true;r.setRenderTarget(this.target);r.render(this.mask,c)
   r.setRenderTarget(prev);r.autoClear=false
   left=Math.max(0,Math.floor(left));bottom=Math.max(0,Math.floor(bottom))
   r.setScissor(left,bottom,Math.ceil(Math.min(right,w)-left),Math.ceil(Math.min(top,h)-bottom))
   r.setScissorTest(true)
   r.render(this.screen,c)
  }finally{
   if(r.getRenderTarget()!==prev)r.setRenderTarget(prev)
   r.setScissorTest(scissor);r.setScissor(this.clip);r.autoClear=auto
  }
 }
}

// CPU fallback. The existing z-buffer supplies visible IDs, so rendering
// the outline never needs another triangle pass in software.
export function shadeSelection(rgba,mask,depth,w,h,scale){
 const distance=new Uint8Array(w*h)
 const bright=Math.max(1,Math.round(2.85*scale)),outer=Math.max(bright+1,Math.round(4.25*scale))
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const p=y*w+x,id=mask[p]
  if(!id)continue
  const edge=x&&mask[p-1]!==id||x<w-1&&mask[p+1]!==id||y&&mask[p-w]!==id||y<h-1&&mask[p+w]!==id
  if(!edge)continue
  for(let dy=-outer;dy<=outer;dy++)for(let dx=-outer;dx<=outer;dx++){
   if(x+dx<0||x+dx>=w||y+dy<0||y+dy>=h)continue
   const q=p+dy*w+dx,d2=dx*dx+dy*dy
   if(d2>outer*outer||depth[q]<depth[p]||mask[q]&&p!==q)continue
   distance[q]=Math.max(distance[q],d2<=bright*bright?2:1)
  }
 }
 for(let i=0;i<mask.length;i++){
  const ring=distance[i],p=i*4
  if(!mask[i]&&!ring)continue
  if(ring===1){rgba[p]=25;rgba[p+1]=14;rgba[p+2]=7;rgba[p+3]=255}
  else{
   const a=ring?.98:.145
   rgba[p]+=a*(255-rgba[p]);rgba[p+1]+=a*(140-rgba[p+1]);rgba[p+2]+=a*(33-rgba[p+2])
   if(ring)rgba[p+3]=255
  }
 }
}
