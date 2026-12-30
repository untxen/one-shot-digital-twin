import * as T from 'three'
import {localBox} from './source.js'

// One-way contacts. Keep SI positions here, independent of the scene units.
// Build proxies only for marked rigid bodies, never for decorative meshes.
const V=T.Vector3
const scale=new V(),offset=new V(),local=new V(),before=new V(),normal=new V()
const axes=['x','y','z']
function proxy(o,unit){
 const body=o.userData.body,box=localBox(o)
 const half=body.half?new V().fromArray(body.half):box.getSize(new V()).multiplyScalar(.5)
 const center=body.offset?new V().fromArray(body.offset):box.getCenter(new V())
 const p={c:new V(),s:new V(),q:new T.Quaternion(),inverse:new T.Quaternion(),ball:body.shape==='ball'}
 p.update=()=>{
  o.updateWorldMatrix(true,false)
  o.matrixWorld.decompose(p.c,p.q,scale)
  scale.multiplyScalar(unit)
  p.c.multiplyScalar(unit).add(offset.copy(center).multiply(scale).applyQuaternion(p.q))
  p.s.copy(half).multiply(scale)
  p.s.set(Math.abs(p.s.x),Math.abs(p.s.y),Math.abs(p.s.z))
  p.radius=p.ball?Math.max(p.s.x,p.s.y,p.s.z):p.s.length()
  p.inverse.copy(p.q).invert()
 }
 p.update()
 return p
}

export function contacts(doc,map){
 const all=[],moving=[]
 for(const o of map.values()){
  const b=o.userData.body
  if(!b||o.userData.medium)continue
  const p=proxy(o,doc.unit)
  all.push(p)
  if(b.mode!=='fixed'||o.userData.keys?.length)moving.push(p)
 }
 return {
  update(){for(const p of moving)p.update()},
  near(box,padding){
   return all.filter(p=>p.radius>0&&box.distanceToPoint(p.c)<=p.radius+padding)
  }
 }
}

// Test the segment against the expanded solid to catch a fast particle
// crossing a thin wall between two substeps, even if it ends beyond the wall.
function boxContact(p,r){
 let enter=-Infinity,exit=Infinity,face,sign,nearest=Infinity,inside,side
 for(const k of axes){
  const a=before[k],b=local[k],h=p.s[k]+r
  if(a>=h&&b>=h||a<=-h&&b<=-h)return false
  if(h-Math.abs(b)<nearest){nearest=h-Math.abs(b);inside=k;side=b<0?-1:1}
  const d=b-a
  if(!d)continue
  const s=d<0?1:-1,t=(s*h-a)/d
  if(t>enter){enter=t;face=k;sign=s}
  exit=Math.min(exit,(-s*h-a)/d)
 }
 if(enter>exit||exit<0||enter>1)return false
 if(enter<0){
  if(nearest<=0)return false
  face=inside;sign=side
 }
 local[face]=sign*(p.s[face]+r)
 normal.set(0,0,0)[face]=sign
 return true
}
function ballContact(p,r){
 const h=p.radius+r
 if(local.lengthSq()<h*h){
  normal.copy(local)
  if(!normal.lengthSq())normal.set(1,0,0)
  normal.normalize()
 }else{
  normal.subVectors(local,before)
  const a=normal.lengthSq(),b=before.dot(normal),c=before.lengthSq()-h*h
  const det=b*b-a*c
  if(c<0||a===0||b>=0||det<0)return false
  const t=(-b-Math.sqrt(det))/a
  if(t>1)return false
  normal.multiplyScalar(t).add(before).normalize()
 }
 local.copy(normal).multiplyScalar(h)
 return true
}
export function collide(particle,obstacles,up,r,ground){
 const {pos,prev,contact}=particle
 for(const p of obstacles){
  const reach=p.radius+r
  if(p.c.x<Math.min(pos.x,prev.x)-reach||p.c.x>Math.max(pos.x,prev.x)+reach||
    p.c.y<Math.min(pos.y,prev.y)-reach||p.c.y>Math.max(pos.y,prev.y)+reach||
    p.c.z<Math.min(pos.z,prev.z)-reach||p.c.z>Math.max(pos.z,prev.z)+reach)continue
  local.subVectors(pos,p.c).applyQuaternion(p.inverse)
  before.subVectors(prev,p.c).applyQuaternion(p.inverse)
  if(p.ball?ballContact(p,r):boxContact(p,r)){
   pos.copy(local).applyQuaternion(p.q).add(p.c)
   contact.add(normal.applyQuaternion(p.q))
  }
 }
 if(ground&&pos[up]<r){pos[up]=r;contact[up]++}
}
