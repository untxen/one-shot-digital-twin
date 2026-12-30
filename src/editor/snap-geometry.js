import {Box3,Matrix3,Matrix4,Quaternion,Vector3} from 'three'

// Candidates are world-space contacts, while snapPose returns editable local
// TRS. Topology is shared by all instances of a geometry, never by object pose.
const V=Vector3,axes=['x','y','z']
const maxTriangles=24000,cache=new WeakMap()
const worldNormal=(v,m)=>v.clone().applyNormalMatrix(new Matrix3().getNormalMatrix(m))
const edgeKey=(a,b)=>Math.min(a,b)*131072+Math.max(a,b)
const vertex=(pos,i)=>new V().fromBufferAttribute(pos,i)
const point=(v,m)=>v.clone().applyMatrix4(m)
const vector=(v,m)=>v.clone().applyMatrix3(new Matrix3().setFromMatrix4(m))
const shift=(c,n)=>c.clone().add(n)
function paired(anchor,delta){
 const {point:p,normal,sign}=anchor
 anchor.opposite={...anchor,point:shift(p,delta),normal:normal.clone().negate()}
 if(sign)anchor.opposite.sign=-sign
 return anchor
}

function bounds(o,frame){
 o.updateWorldMatrix(true,true)
 const box=new Box3(),inv=frame.clone().invert(),m=new Matrix4()
 o.traverseVisible(c=>{
  if(!c.isMesh||!c.geometry?.attributes.position)return
  const source=c.isInstancedMesh?c:c.geometry
  if(!source.boundingBox)source.computeBoundingBox()
  if(source.boundingBox)box.union(source.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv,c.matrixWorld)))
 })
 return box
}
function boxCandidates(o){
 const m=o.matrixWorld,box=bounds(o,m),c=box.getCenter(new V())
 const candidates=[{kind:'center',point:point(c,m),normal:null}]
 if(box.isEmpty())return candidates
 for(const axis of axes)for(const sign of [-1,1]){
  const n=new V(),a=c.clone(),b=c.clone()
  n[axis]=sign
  a[axis]=sign<0?box.min[axis]:box.max[axis]
  b[axis]=sign<0?box.max[axis]:box.min[axis]
  candidates.push(paired({kind:'side',axis,sign,point:point(a,m),normal:worldNormal(n,m)},vector(b.sub(a),m)))
 }
 return candidates
}

// Join positions, not render indices. UV seams, split normals and unindexed
// USD triangles can all describe the same physical edge.
function topology(g){
 const pos=g.attributes.position,index=g.index,old=cache.get(g)
 const version=pos.version??pos.data?.version
 if(old&&old.pos===pos&&old.version===version&&old.index===index&&old.indexVersion===index?.version)return old
 const count=Math.floor((index?.count??pos.count)/3)
 if(count>maxTriangles||pos.count>200000||!count)return
 const box=new Box3().setFromBufferAttribute(pos),span=box.getSize(new V())
 const epsilon=Math.max(span.x,span.y,span.z)*1e-6
 if(!epsilon||!Number.isFinite(epsilon))return
 const ids=new Map(),vertices=[],tri=[],edges=new Map()
 const welded=new Int32Array(pos.count).fill(-1)
 const p=new V(),q=x=>Math.round(x/epsilon)
 function weld(i){
  if(welded[i]>=0)return welded[i]
  p.fromBufferAttribute(pos,i)
  const key=q(p.x-box.min.x)+','+q(p.y-box.min.y)+','+q(p.z-box.min.z)
  let id=ids.get(key)
  if(id===undefined){id=vertices.length;vertices.push(p.clone());ids.set(key,id)}
  welded[i]=id
  return id
 }
 function edge(a,b,f){
  const k=edgeKey(a,b)
  const existing=edges.get(k)
  if(existing){existing.faces.push(f);return existing}
  const e={a,b,faces:[f]}
  edges.set(k,e);return e
 }
 const id=i=>weld(index?index.getX(i):i)
 for(let f=0;f<count;f++){
  const a=id(3*f),b=id(3*f+1),c=id(3*f+2)
  if(a===b||b===c||a===c)continue
  const normal=new V().subVectors(vertices[b],vertices[a]).cross(p.subVectors(vertices[c],vertices[a]))
  const area=normal.length()
  if(area<=epsilon*epsilon)continue
  tri[f]={a,b,c,area,normal:normal.normalize(),edges:[edge(a,b,f),edge(b,c,f),edge(c,a,f)]}
 }
 const data={pos,version,index,indexVersion:index?.version,vertices,tri,edges,epsilon,box}
 cache.set(g,data)
 return data
}

function planeBasis(n){
 const u=new V(Math.abs(n.x)<.9?1:0,Math.abs(n.x)<.9?0:1,0)
 u.addScaledVector(n,-u.dot(n)).normalize()
 return [u,new V().crossVectors(n,u)]
}

// Least-squares circle in the loop plane. A vertex mean would shift the
// center of an unevenly tessellated rim. Reject open, partial and faceted
// rectangular outlines before offering a circular center.
function circle(points,eps){
 if(points.length<8)return
 const avg=new V()
 for(const p of points)avg.add(p)
 avg.divideScalar(points.length)
 const offsets=points.map(p=>p.clone().sub(avg))
 const normal=new V(),cross=new V()
 offsets.forEach((v,i)=>normal.add(cross.crossVectors(v,offsets[(i+1)%points.length])))
 if(normal.lengthSq()===0)return
 normal.normalize()
 const [u,v]=planeBasis(normal)
 let xx=0,xy=0,yy=0,xr=0,yr=0
 for(const d of offsets){
  if(Math.abs(normal.dot(d))>eps*6)return
  const x=d.dot(u),y=d.dot(v),r=(x*x+y*y)*.5
  xx+=x*x;xy+=x*y;yy+=y*y;xr+=x*r;yr+=y*r
 }
 const det=xx*yy-xy*xy
 if(det<=0)return
 const center=avg.addScaledVector(u,(xr*yy-xy*yr)/det).addScaledVector(v,(yr*xx-xr*xy)/det)
 let radius=0
 for(const p of points)radius+=center.distanceTo(p)
 radius/=points.length
 if(radius<=eps||points.some((p,i)=>Math.abs(p.distanceTo(center)-radius)>Math.max(eps*4,.003*radius)||
   p.distanceTo(points[(i+1)%points.length])>radius*1.1))return
 return {center,normal,radius}
}
function loops(data,boundary){
 const paths=new Map(),seen=new Set(),rings=[]
 function connect(k,e){
  if(!paths.has(k))paths.set(k,[])
  paths.get(k).push(e)
 }
 for(const e of boundary){connect(e.a,e);connect(e.b,e)}
 for(const edge of boundary){
  if(seen.has(edge))continue
  let e=edge,k=edge.a
  const points=[],edges=[]
  while(!seen.has(e)){
   seen.add(e);edges.push(e);points.push(data.vertices[k])
   k=e.a===k?e.b:e.a
   const incident=paths.get(k)
   if(incident.length!==2)break
   e=incident[0]===e?incident[1]:incident[0]
  }
  if(k!==edge.a)continue
  const ring=circle(points,data.epsilon)
  if(ring)rings.push({...ring,edges})
 }
 return rings
}

// Flood only edge-connected coplanar faces. A diagonal inside a triangulated
// panel is neither an edge candidate nor the center of the whole panel.
function patch(data,first){
 if(first.patch)return first.patch
 const {vertices,tri,epsilon}=data
 const normal=first.normal,plane=vertices[first.a].dot(normal)
 const center=new V(),total=new V(),boundary=[]
 const result={normal,center,boundary}
 const queue=[first]
 let area=0
 first.patch=result
 for(const face of queue){
  area+=face.area
  total.copy(vertices[face.a]).add(vertices[face.b]).add(vertices[face.c])
  center.addScaledVector(total,face.area)
  for(const e of face.edges){
   let joined=false
   for(const f of e.faces){
    const neighbor=tri[f]
    if(neighbor===face)continue
    if(neighbor.patch===result){joined=true;break}
    if(neighbor.patch||Math.abs(normal.dot(neighbor.normal))<.999999)continue
    if([neighbor.a,neighbor.b,neighbor.c].some(i=>Math.abs(vertices[i].dot(normal)-plane)>epsilon*4))continue
    neighbor.patch=result;queue.push(neighbor);joined=true
   }
   if(!joined)boundary.push(e)
  }
 }
 center.divideScalar(3*area)
 result.rings=boundary.length<8?[]:loops(data,boundary)
 for(const r of result.rings)r.normal=normal.clone()
 return result
}

function rims(data,region){
 if(region.nearby)return region.nearby
 const found=new Set(region.rings)
 if(!found.size)for(const e of region.boundary){
  if(e.faces.length===1){
   if(!data.open){
    data.open=new Map()
    const free=[...data.edges.values()].filter(edge=>edge.faces.length===1)
    for(const ring of loops(data,free)){
     const face=data.tri[ring.edges[0].faces[0]]
     const inner=new V().copy(data.vertices[face.a]).add(data.vertices[face.b]).add(data.vertices[face.c]).divideScalar(3)
     if(ring.normal.dot(inner.sub(ring.center))>0)ring.normal.negate()
     for(const edge of ring.edges)data.open.set(edge,ring)
    }
   }
   if(data.open.has(e))found.add(data.open.get(e))
  }else{
   for(const f of e.faces){
    const face=data.tri[f]
    if(face.patch!==region)for(const r of patch(data,face).rings)if(r.edges.includes(e))found.add(r)
   }
  }
 }
 return region.nearby=[...found]
}

function perimeter(data,boundary,m,hit){
 let vertex,edge,midpoint,best=Infinity,closest=Infinity
 const a=new V(),b=new V(),dir=new V(),p=new V(),q=new V()
 for(const e of boundary){
  a.copy(data.vertices[e.a]).applyMatrix4(m);b.copy(data.vertices[e.b]).applyMatrix4(m)
  for(const v of [a,b]){
   const dist=v.distanceToSquared(hit)
   if(dist<closest){closest=dist;vertex=v.clone()}
  }
  dir.subVectors(b,a)
  const t=q.subVectors(hit,a).dot(dir)/dir.lengthSq()
  p.copy(a).addScaledVector(dir,Math.max(0,Math.min(1,t)))
  const distance=p.distanceToSquared(hit)
  if(distance<best){
   best=distance;edge=p.clone();midpoint=a.clone().lerp(b,.5)
  }
 }
 return {vertex,edge,midpoint}
}
function ringFrame(r,m,hit){
 const [u,v]=planeBasis(r.normal)
 const x=vector(u.multiplyScalar(r.radius),m),y=vector(v.multiplyScalar(r.radius),m)
 const center=point(r.center,m)
 const offset=new V().subVectors(hit,center)
 const xx=x.lengthSq(),yy=y.lengthSq(),xy=x.dot(y)
 // For an affine-transformed circle project the cursor onto its true ellipse.
 const dx=x.dot(offset),dy=y.dot(offset)
 let t=Math.atan2(dy*xx-dx*xy,dx*yy-dy*xy)
 const q=new V(),tangent=new V(),delta=new V()
 for(let i=0;i<5;i++){
  const s=Math.sin(t),c=Math.cos(t)
  q.copy(x).multiplyScalar(c).addScaledVector(y,s)
  tangent.copy(y).multiplyScalar(c).addScaledVector(x,-s)
  delta.subVectors(q,offset)
  const denom=tangent.lengthSq()-delta.dot(q)
  if(denom<=0)break
  t-=Math.max(-.5,Math.min(.5,delta.dot(tangent)/denom))
 }
 const rim=center.clone().addScaledVector(x,Math.cos(t)).addScaledVector(y,Math.sin(t))
 const radius=Math.sqrt((xx+yy)/2)
 return {center,x,y,rim,radius,r,distance:rim.distanceTo(hit)}
}

// For a closed cover or tube translate the *same* local point along its axis
// to the back plane. This also handles a cap and barrel in separate meshes.
function oppositeOffset(o,data,m,region){
 const {normal,center}=region
 if(region.depth===undefined){
  let back=Infinity
  for(const p of data.vertices)back=Math.min(back,p.dot(normal))
  region.depth=back-center.dot(normal)
 }
 let distance=region.depth
 if(Math.abs(distance)<=data.epsilon*4&&o.children.length){
  const b=bounds(o,m)
  if(!b.isEmpty()){
   const support=new V()
   for(const k of axes)support[k]=normal[k]>0?b.min[k]:b.max[k]
   distance=Math.min(distance,support.sub(center).dot(normal))
  }
 }
 return vector(normal.clone().multiplyScalar(distance),m)
}

function nearest(data,region,m,where,normal,delta){
 const near=perimeter(data,region.boundary,m,where)
 return Object.entries(near).filter(([,p])=>p).map(([kind,point])=>paired({kind,point,normal:normal.clone()},delta))
}

function fallback(o,hit,m,pos){
 const a=hit.face
 const result=[]
 let normal=null
 if(a&&pos){
  const vertices=[a.a,a.b,a.c].map(i=>vertex(pos,i))
  const n=vertices[1].clone().sub(vertices[0]).cross(vertices[2].clone().sub(vertices[0])).normalize()
  normal=worldNormal(n,m)
  const boundary=[{a:0,b:1},{a:1,b:2},{a:2,b:0}]
  const near=perimeter({vertices},boundary,m,hit.point)
  for(const [kind,p] of Object.entries(near))if(p)result.push({kind,point:p,normal})
 }
 return [...result,{kind:'free',point:hit.point.clone(),normal},...boxCandidates(o)]
}

/** Pass the moving group/mesh and a Three.js intersection with one of its
 * meshes. Without a hit the six side centers follow the object's local axes.
 * The first candidate is the preferred center; use distance in screen pixels
 * to select a nearby vertex, edge midpoint, rim or quadrant. */
export function snapCandidates(object,hit=null){
 const o=object||hit?.object
 if(!o)return []
 const mesh=hit?.object,g=mesh?.geometry,pos=g?.attributes?.position
 if(!hit?.point||!mesh)return boxCandidates(o)
 mesh.updateWorldMatrix(true,false)
 const m=mesh.matrixWorld.clone()
 if(mesh.isInstancedMesh&&Number.isInteger(hit.instanceId)){
  const instance=new Matrix4()
  mesh.getMatrixAt(hit.instanceId,instance)
  m.multiply(instance)
 }
 if(!pos||mesh.isSkinnedMesh||!m.determinant())return fallback(o,hit,m,null)
 const data=topology(g)
 let fi=hit.faceIndex
 if(data&&fi==null&&hit.face){
  const {a,b,c}=hit.face
  if(!g.index)fi=Math.floor(a/3)
  else for(let j=0;j<g.index.count;j+=3){
   if(g.index.getX(j)===a&&g.index.getX(j+1)===b&&g.index.getX(j+2)===c){fi=j/3;break}
  }
 }
 const tri=data?.tri[fi]
 if(!tri)return fallback(o,hit,m,pos)
 const surface=patch(data,tri)
 const frames=rims(data,surface).map(r=>ringFrame(r,m,hit.point)).sort((a,b)=>a.distance-b.distance)
 const result=[]
 const preferRing=surface.rings.length||frames.length&&frames[0].distance<frames[0].radius*.22
 const normal=worldNormal(surface.normal,m)
 const delta=oppositeOffset(o,data,m,surface)
 const face=paired({kind:'face',point:point(surface.center,m),normal},delta)
 if(!preferRing)result.push(face)
 for(const {center,x,y,rim,radius,r} of frames){
  const n=worldNormal(r.normal,m),back=oppositeOffset(o,data,m,r)
  const add=(kind,point)=>result.push(paired({kind,point,normal:n.clone(),radius},back))
  add('ring',center)
  for(const dir of [x,y])for(const sign of [-1,1])add('cardinal',center.clone().addScaledVector(dir,sign))
  add('rim',rim)
 }
 if(preferRing&&face.point.distanceToSquared(result[0].point)>1e-18)result.push(face)
 // On a side wall a rim still has an end-face normal. Prefer it for a hit
 // next to the mouth so a selected edge can mate to the hidden lower lip.
 const end=frames[0]
 if(preferRing&&end&&!surface.rings.length){
  result.push(...nearest(data,{boundary:end.r.edges},m,hit.point,worldNormal(end.r.normal,m),oppositeOffset(o,data,m,end.r)))
 }else result.push(...nearest(data,surface,m,hit.point,normal,delta))
 result.push(paired({kind:'free',point:hit.point.clone(),normal},delta))
 return result
}

export function oppositeSnap(object,anchor){
 if(!anchor?.normal||!anchor.point)return null
 if(anchor.opposite)return anchor.opposite
 object.updateWorldMatrix(true,false)
 const space=object.matrixWorld,local=anchor.normal.clone().applyMatrix3(new Matrix3().setFromMatrix4(space).transpose()).normalize()
 const box=bounds(object,space)
 if(box.isEmpty())return null
 const p=point(anchor.point,space.clone().invert()),q=box.getCenter(new V())
 const offset=vector(local.multiplyScalar(2*q.sub(p).dot(local)),space)
 return {...anchor,point:shift(anchor.point,offset),normal:anchor.normal.clone().negate(),...(anchor.sign?{sign:-anchor.sign}:{})}
}

/** Match two world contacts without mutating either. Normals are covectors:
 * pull both into parent space via the transpose before computing the local
 * rotation. A parent with nonuniform scale cannot be handled by quaternion
 * inversion alone. The scale of the selected object remains unchanged. */
export function snapPose(object,source,target,align=true){
 object.updateWorldMatrix(true,false)
 const parent=object.parent?.matrixWorld||new Matrix4()
 if(!parent.determinant())throw new RangeError('Singular parent transform')
 const inverse=parent.clone().invert(),delta=new Quaternion()
 if(align&&source.normal?.lengthSq()&&target.normal?.lengthSq()){
  const pull=new Matrix3().setFromMatrix4(parent).transpose()
  const from=source.normal.clone().applyMatrix3(pull).normalize()
  const to=target.normal.clone().applyMatrix3(pull).normalize().negate()
  delta.setFromUnitVectors(from,to)
 }
 const a=point(source.point,inverse).sub(object.position).applyQuaternion(delta)
 const p=point(target.point,inverse).sub(a)
 const q=delta.multiply(object.quaternion).normalize()
 return {p:p.toArray(),q:q.toArray(),s:object.scale.toArray()}
}
