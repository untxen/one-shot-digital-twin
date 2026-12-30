import {Box3,BufferGeometry,DoubleSide,Float32BufferAttribute,Frustum,Matrix4,Ray,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {t} from './r03-station.js'

// Virtual RGB-D sensor. Sample the *visible* geometry from the optical centre
// at exposure time, without object IDs, names, selection or carton transforms.
// The same rays work in the WebGL and software viewers. Keep the temporary
// acceleration structure local to the wrist's field of view.
const width=192,height=144
export function wristDepth(root,camera,worldToMetric){
 camera.updateWorldMatrix(true,false)
 const vp=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
 const frustum=new Frustum().setFromProjectionMatrix(vp),box=new Box3()
 const points=[],a=new Vector3(),b=new Vector3(),c=new Vector3()
 root.traverseVisible(o=>{
  if(!o.isMesh||o.material?.visible===false||o.material?.opacity<.2||!o.layers.test(camera.layers))return
  const g=o.geometry,position=g.attributes.position
  if(!position)return
  if(!g.boundingBox)g.computeBoundingBox()
  if(!frustum.intersectsBox(box.copy(g.boundingBox).applyMatrix4(o.matrixWorld)))return
  const index=g.index?.array,n=index?.length||position.count
  const vertex=(v,i)=>v.fromBufferAttribute(position,index?index[i]:i).applyMatrix4(o.matrixWorld)
  for(let i=0;i<n;i+=3){
   vertex(a,i);vertex(b,i+1);vertex(c,i+2)
   box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
   if(frustum.intersectsBox(box))points.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
  }
 })
 if(!points.length)throw Error(t('La cámara no ve la estación.','The station is outside the camera view.'))
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new Float32BufferAttribute(points,3))
 const tree=new MeshBVH(geometry),ray=new Ray()
 const xyz=new Float32Array(width*height*3).fill(NaN)
 ray.origin.setFromMatrixPosition(camera.matrixWorld)
 const inverse=vp.clone().invert()
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  ray.direction.set((x+.5)*2/width-1,1-(y+.5)*2/height,.5).applyMatrix4(inverse).sub(ray.origin).normalize()
  const hit=tree.raycastFirst(ray,DoubleSide,camera.near,camera.far)
  if(hit){
   if(worldToMetric){
    hit.face.normal.transformDirection(worldToMetric)
    hit.point.applyMatrix4(worldToMetric)
   }
   if(Math.abs(hit.face.normal.z)>.98)hit.point.toArray(xyz,3*(y*width+x))
  }
 }
 geometry.dispose()
 return xyz
}

// Find the minimum-area footprint of a horizontal face in metric coordinates.
// Refining every boundary pixel in world space avoids perspective bias from an
// oblique wrist camera. The long edge defines yaw, modulo 180 degrees.
function rectangle(points,xyz){
 let best
 function test(deg){
  const angle=deg*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
  let l=Infinity,r=-Infinity,b=Infinity,u=-Infinity
  for(const k of points){
   const x=xyz[k*3],y=xyz[k*3+1],i=x*c+y*s,j=y*c-x*s
   l=Math.min(l,i);r=Math.max(r,i);b=Math.min(b,j);u=Math.max(u,j)
  }
  const area=(r-l)*(u-b)
  if(!best||area<best.area){
   const i=(l+r)/2,j=(u+b)/2
   best={area,deg,x:c*i-s*j,y:s*i+c*j,length:r-l,width:u-b}
  }
 }
 for(let a=-45;a<45;a+=2)test(a)
 const coarse=best.deg
 for(let k=-20;k<=20;k++)test(coarse+k/10)
 if(best.width>best.length){
  [best.width,best.length]=[best.length,best.width]
  best.deg+=best.deg>=0?-90:90
 }
 return best
}

// A model detection is required to select the connected component. A missing,
// occluded, cropped or inconsistent observation cannot produce a pick target.
export function locateCarton(xyz,detection,plane){
 const reject=()=>{throw Error(t('No se pudo confirmar la caja con la profundidad. Repite la captura.','Depth could not confirm the carton. Capture again.'))}
 const {found,center,bbox}=detection||{}
 const valid=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&x>=0&&x<=1)
 if(!found||!valid(center,2)||!valid(bbox,4)||!xyz)reject()
 const [left,top,right,bottom]=bbox,[cx,cy]=center
 if(cx<=left||cy<=top||cx>=right||cy>=bottom)reject()
 const mask=new Uint8Array(width*height),queue=new Int32Array(mask.length)
 for(let i=0;i<mask.length;i++)if(Math.abs(xyz[3*i+2]-plane)<.006)mask[i]=1
 let result
 for(let seed=0;seed<mask.length;seed++){
  if(!mask[seed])continue
  queue[0]=seed;mask[seed]=0
  let size=1,inside=0,near=false,cropped=false
  for(let j=0;j<size;j++){
   const k=queue[j],x=k%width,y=Math.floor(k/width)
   const u=(x+.5)/width,v=(y+.5)/height
   if(u>=left&&u<=right&&v>=top&&v<=bottom)inside++
   if(Math.hypot(u-cx,v-cy)<.03)near=true
   if(x===0||y===0||x===width-1||y===height-1)cropped=true
   for(const next of [k+1,k-1,k-width,k+width])if(mask[next]&&Math.abs(next%width-x)<=1){
    mask[next]=0;queue[size++]=next
   }
  }
  const iou=inside/(size+(right-left)*(bottom-top)*mask.length-inside)
  if(size<200||!near||cropped||iou<.28)continue
  const fit=rectangle(queue.subarray(0,size),xyz)
  if(Math.abs(fit.length-.548)>.025||Math.abs(fit.width-.357)>.025)continue
  if(result)reject()
  result={point:new Vector3(fit.x,fit.y,plane),yaw:fit.deg}
 }
 if(!result)reject()
 return result
}
