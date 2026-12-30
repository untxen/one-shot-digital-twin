import {Box3,BufferGeometry,DoubleSide,Matrix4,Ray,Vector3} from 'three'
import {MeshBVH} from 'three-mesh-bvh'
import {t} from '../physical/language.js'

// Each group is one rigid body. Adjacent groups share a bearing or slider,
// which commonly overlaps by design. Merge fixed links before checking pairs.
function collisionGroups(rig){
 const groups=new Map(),moving=new Set()
 for(const body of rig.bodies)groups.set(body,{body,neighbours:new Set()})
 for(const {a,b,j} of rig.links){
  const parent=groups.get(a),child=groups.get(b)
  if(j?.type==='fixed'){
   if(parent)groups.set(b,parent)
   continue
  }
  moving.add(child)
  if(parent){parent.neighbours.add(child);child.neighbours.add(parent)}
 }
 if(rig.tool)groups.set(rig.tool,groups.get(rig.wrist))
 return {groups,moving}
}

function name(o){
 for(;o;o=o.parent)if(o.userData.label||o.name&&!/^(Geo_|Malla_)/.test(o.name))return o.userData.label||o.name
 return t('Malla','Mesh')
}

// In the built-in arm the shoulder hub and cable clamps extend into the
// pedestal bearing. For that pair only, omit triangles entirely inside the
// proximal 1.10-unit hub. A folded upper arm can still hit the pedestal.
function outsideHub(g){
 const pos=g.attributes.position,index=g.index,keep=[]
 const far=new Uint8Array(pos.count),v=new Vector3()
 for(let i=0;i<pos.count;i++)far[i]=v.fromBufferAttribute(pos,i).lengthSq()>1.1**2
 for(let i=0;i<(index?.count??pos.count);i+=3){
  const a=index?index.getX(i):i,b=index?index.getX(i+1):i+1,c=index?index.getX(i+2):i+2
  if(far[a]||far[b]||far[c])keep.push(a,b,c)
 }
 return keep.length?new BufferGeometry().setAttribute('position',pos).setIndex(keep):null
}

// Preview the paused installation at its current frame. The robot transforms
// change per sample. Static obstacles and local mesh bounds are indexed once.
export function createPathCollision({doc,view,rig}){
 const {groups,moving}=collisionGroups(rig)
 const active=[],obstacles=[],trees=new Map(),contacts=new WeakMap()
 const epsilon=.00025/(doc.unit||1),up=doc.axis==='Y'?'y':'z'
 const swept=new Box3(),relative=new Matrix4(),point=new Vector3()
 const upper=rig.bodies.find(o=>o.name==='Brazo'&&o.parent?.getObjectByName('Hombro')&&o.parent.getObjectByName('Pinza'))
 function visit(o,parent){
  if(!o.visible||o.userData.cable||o.userData.cableAnchor||o.userData.medium)return
  const group=groups.get(o)||parent
  const geom=o.geometry
  if(o.isMesh&&geom?.attributes.position?.count>=3&&!o.isInstancedMesh&&!o.isSkinnedMesh){
   if(!geom.boundingBox)geom.computeBoundingBox()
   const mesh={o,group,box:geom.boundingBox.clone().applyMatrix4(o.matrixWorld)}
   if(moving.has(group)){
    if(upper&&o.parent===upper)mesh.trim=outsideHub(geom)
    active.push(mesh)
   }
   else obstacles.push(mesh)
  }
  for(const child of o.children)visit(child,group)
 }
 for(const root of [doc.root,view?.aiRoot,view?.pandaRoot,view?.effectorRoot,view?.softRoot]){
  if(!root)continue
  root.updateWorldMatrix(true,true)
  visit(root)
 }
 function tree(g){
  // Indirect trees keep the scene's triangle indices and materials intact.
  if(!trees.has(g))trees.set(g,new MeshBVH(g,{indirect:true,maxLeafSize:4,setBoundingBox:false}))
  return trees.get(g)
 }
 function overlaps(a,b){
  return a.max.x>b.min.x+epsilon&&b.max.x>a.min.x+epsilon&&
   a.max.y>b.min.y+epsilon&&b.max.y>a.min.y+epsilon&&
   a.max.z>b.min.z+epsilon&&b.max.z>a.min.z+epsilon
 }
 const cast={intersectsTriangles:(a,b)=>a.intersectsTriangle(b)}
 // Surface tests alone miss a link wholly inside a closed primitive. A ray
 // from a real mesh vertex checks containment without filling open CAD shells.
 const ray=new Ray(new Vector3(),new Vector3(.73,.41,.83).normalize())
 function contains(a,b){
  const g=a.o.geometry
  if(!['BoxGeometry','CylinderGeometry','ConeGeometry','SphereGeometry','TorusGeometry'].includes(g.type)||
      g.parameters?.openEnded||!a.box.containsBox(b.box))return false
  const h=b.o.geometry
  relative.copy(a.o.matrixWorld).invert().multiply(b.o.matrixWorld)
  ray.origin.fromBufferAttribute(h.attributes.position,h.index?h.index.getX(0):0).applyMatrix4(relative)
  return tree(g).raycast(ray,DoubleSide).length%2===1
 }
 function collision(a,b){
  if(a.group===b.group||a.group.neighbours.has(b.group)||!overlaps(a.box,b.box))return null
  relative.copy(a.o.matrixWorld).invert().multiply(b.o.matrixWorld)
  const g=a.trim!==undefined&&b.group?.body.name==='Base'?a.trim:a.o.geometry
  if(!g||!tree(g).bvhcast(tree(b.o.geometry),relative,cast)&&!contains(a,b)&&!contains(b,a))return null
  const hit={a:name(a.group.body),b:name(b.group?.body||b.o),self:!!b.group}
  if(!b.group)contacts.set(hit,b.o)
  return hit
 }
 function check(){
  swept.makeEmpty()
  for(const {o,box,group} of active){
   o.updateWorldMatrix(true,false)
   box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
   swept.union(box)
   if(doc.ground&&box.min[up]<-epsilon){
    const positions=o.geometry.attributes.position
    for(let i=0;i<positions.count;i++){
     if(point.fromBufferAttribute(positions,i).applyMatrix4(o.matrixWorld)[up]<-epsilon)
      return {a:name(group.body),b:t('Suelo','Ground'),self:false,ground:true}
    }
   }
  }
  for(let i=1;i<active.length;i++)for(let j=0;j<i;j++){
   const hit=collision(active[i],active[j])
   if(hit)return hit
  }
  for(const b of obstacles)if(swept.intersectsBox(b.box)){
   for(const a of active){
    const hit=collision(a,b)
    if(hit)return hit
   }
  }
  return null
 }
 // Build a bounded local planning world in metres. Always include the
 // actual collider, then nearby fixtures, regardless of scene tree order.
 // The complete mesh check remains authoritative for the result.
 function planningBoxes(frame,from,to,collision){
  const inverse=frame.matrixWorld.clone().invert()
  const first=contacts.get(collision)
  const mid=from.clone().lerp(to,.5)
  const entries=[]
  for(const {o,group} of obstacles){
   if(group)continue
   const box=o.geometry.boundingBox.clone().applyMatrix4(new Matrix4().multiplyMatrices(inverse,o.matrixWorld))
   const size=box.getSize(new Vector3()),center=box.getCenter(new Vector3())
   const distance=box.distanceToPoint(mid)
   if(o!==first&&(distance>1.15+from.distanceTo(to)*.5||Math.max(...size.toArray())>5))continue
   if(![...center.toArray(),...size.toArray()].every(n=>Number.isFinite(n)&&Math.abs(n)<=30))continue
   entries.push({distance:o===first?-1:distance,box:{center:center.toArray(),size:size.toArray().map(n=>Math.max(.001,n))}})
  }
  if(doc.ground){
   const h=-frame.getWorldPosition(new Vector3())[up]*(doc.unit||1)
   if(Math.abs(h)<25)entries.push({distance:-.5,box:{center:[0,0,h-.05],size:[10,10,.1]}})
  }
  return entries.sort((a,b)=>a.distance-b.distance).slice(0,64).map(entry=>entry.box)
 }
 function dispose(){trees.clear();active.length=obstacles.length=0}
 return {check,dispose,planningBoxes}
}
