import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {snapCandidates,snapPose,oppositeSnap} from '../../src/editor/snap-geometry.js'
import {lidAndTube} from '../../src/editor/snap-parts.js'

const V=T.Vector3,material=new T.MeshBasicMaterial({side:T.DoubleSide})
const mesh=g=>new T.Mesh(g,material)
const close=(v,w,eps=1e-6)=>assert.ok(v.distanceTo(w)<eps,v.toArray()+' != '+w.toArray())
const hit=(o,origin,direction)=>{
 o.updateWorldMatrix(true,true)
 const ray=new T.Raycaster(origin,direction.normalize())
 const result=ray.intersectObject(o,true)[0]
 assert.ok(result)
 return result
}
const normal=(o,n)=>n.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(o.matrixWorld))
const apply=(o,pose)=>{
 o.position.fromArray(pose.p);o.quaternion.fromArray(pose.q);o.scale.fromArray(pose.s)
 o.updateWorldMatrix(true,true)
}

test('Editor practice lid mates to the extruded tube in metre, millimetre and inch scenes',()=>{
 for(const axis of 'XYZ')for(const unit of [1,.001,.0254]){
  const index='XYZ'.indexOf(axis)
  const up=new V().setComponent(index,1),offset=new V().setComponent((index+1)%3,.42/unit)
  const [lid,tube]=lidAndTube({axis,unit},new V(.83,-2.14,.91))
  const rings=o=>snapCandidates(o,hit(o,o.position.clone().addScaledVector(up,1/unit).add(offset),up.clone().negate()))
   .filter(c=>c.kind==='ring')
  const [face]=rings(lid),[inner,outer]=rings(tube)
  for(const [c,r] of [[face,.52],[inner,.39],[outer,.49]])assert.ok(Math.abs(c.radius*unit-r)<1e-6)
  apply(lid,snapPose(lid,oppositeSnap(lid,face),inner))
  close(lid.position.clone().sub(tube.position).multiplyScalar(unit),up.multiplyScalar(.705))
 }
})

test('Connected planar surface has one area center, actual perimeter and opposite side',()=>{
 const cube=mesh(new T.BoxGeometry(2,1,.4).toNonIndexed())
 const intersection=hit(cube,new V(.94,.15,1),new V(0,0,-1))
 const list=snapCandidates(cube,intersection),get=kind=>list.find(p=>p.kind===kind)
 assert.equal(list[0].kind,'face')
 close(get('face').point,new V(0,0,.2))
 close(get('midpoint').point,new V(1,0,.2))
 close(get('edge').point,new V(1,.15,.2))
 close(get('vertex').point,new V(1,.5,.2))
 close(get('free').point,intersection.point)
 close(oppositeSnap(cube,get('vertex')).point,new V(1,.5,-.2))
 assert.equal(get('ring'),undefined)
})

test('A planar annular tube and a separate barrel in a rotated group have two concentric rims',()=>{
 const tube=new T.Group(),top=mesh(new T.RingGeometry(.39,.5,48,3))
 const barrel=mesh(new T.CylinderGeometry(.5,.5,1.3,48,1,true))
 barrel.rotation.x=Math.PI/2;barrel.position.z=.65
 top.position.z=1.3;tube.add(top,barrel)
 tube.position.set(1,-2,.4);tube.rotation.set(.7,-.3,1.1);tube.scale.set(2,2,.75)
 tube.updateMatrixWorld(true)
 const up=normal(tube,new V(0,0,1))
 const intersection=hit(tube,tube.localToWorld(new V(.402,.03,2)),up.clone().negate())
 const list=snapCandidates(tube,intersection),rings=list.filter(p=>p.kind==='ring')
 assert.equal(rings.length,2)
 assert.ok(Math.abs(rings[0].radius-.78)<1e-5)
 assert.ok(Math.abs(rings[1].radius-1)<1e-5)
 close(rings[0].point,tube.localToWorld(new V(0,0,1.3)))
 close(rings[0].normal,up)
 close(rings[0].opposite.point,tube.position)
 assert.equal(list.filter(p=>p.kind==='cardinal').length,8)
 const rim=list.find(p=>p.kind==='rim')
 assert.ok(Math.abs(rim.point.distanceTo(rings[0].point)-.78)<1e-5)
 close(rim.point.clone().sub(rim.opposite.point),up.clone().multiplyScalar(.975))
})

test('Actual open cylinder walls detect end loops on either side despite split seams',()=>{
 for(const sign of [-1,1]){
  const tube=mesh(new T.CylinderGeometry(.4,.4,2,40,4,true).toNonIndexed())
  const list=snapCandidates(tube,hit(tube,new V(1,.99*sign,.1),new V(-1,0,0)))
  assert.equal(list[0].kind,'ring')
  close(list[0].point,new V(0,sign,0))
  close(list[0].normal,new V(0,sign,0))
  close(list[0].opposite.point,new V(0,-sign,0))
  const edge=list.find(p=>p.kind==='edge')
  close(edge.point.clone().sub(edge.opposite.point),new V(0,sign*2,0))
 }
})

test('Hidden lid edge and center mate exactly on X/Y/Z under nested rotated nonuniform parents',()=>{
 for(const targetAxis of [new V(1,0,0),new V(0,1,0),new V(0,0,1)])for(const kind of ['ring','rim']){
  const base=new T.Group(),lid=new T.Group(),cap=mesh(new T.CylinderGeometry(.4,.4,.12,32))
  base.add(lid);lid.add(cap)
  base.rotation.set(.1,.45,-.5);base.scale.set(1.7,.7,1.5);base.position.set(-5,.3,.2)
  lid.rotation.set(-.37,.13,.8);lid.position.set(-.2,.7,2);lid.scale.set(1.2,.8,.9)
  cap.position.set(.1,.8,-.4);cap.rotation.set(.35,-.3,.5)
  base.updateMatrixWorld(true)
  const start=cap.localToWorld(new V(.27,.06,.03)),up=normal(cap,new V(0,1,0))
  const source=snapCandidates(lid,hit(lid,start.addScaledVector(up,.01),up.negate())).find(p=>p.kind===kind)
  const underside=oppositeSnap(lid,source),local=lid.worldToLocal(underside.point.clone())
  const top=cap.worldToLocal(source.point.clone()),bottom=cap.worldToLocal(underside.point.clone())
  close(bottom,top.clone().setY(-.06))
  const destination={point:new V(3,.8,1.3),normal:targetAxis}
  const matrix=lid.matrix.clone()
  const pose=snapPose(lid,underside,destination)
  assert.ok(lid.matrix.equals(matrix))
  assert.deepEqual(pose.s,lid.scale.toArray())
  apply(lid,pose)
  close(lid.localToWorld(local),destination.point)
  close(normal(cap,new V(0,-1,0)),targetAxis.clone().negate())
 }
})

test('No-hit bounding faces follow the group axes; translation-only preserves rotation and scale',()=>{
 const group=new T.Group(),body=mesh(new T.BoxGeometry(1,2,3))
 body.position.set(.4,.3,-1)
 group.add(body);group.rotation.set(.5,.2,1);group.scale.set(-1.2,.5,1.8)
 const list=snapCandidates(group)
 assert.equal(list.filter(p=>p.kind==='side').length,6)
 const top=list.find(p=>p.axis==='z'&&p.sign===1),bottom=list.find(p=>p.axis==='z'&&p.sign===-1)
 close(top.opposite.point,bottom.point)
 const local=new V(.4,.3,.5)
 close(top.point,group.localToWorld(local.clone()))
 const target={point:new V(2,3,4),normal:new V(1,0,0)}
 const q=group.quaternion.clone()
 apply(group,snapPose(group,top,target,false))
 close(group.localToWorld(local),target.point)
 assert.ok(q.angleTo(group.quaternion)<1e-6)
})

test('Topology cache follows edited positions and large geometry falls back to local contacts',()=>{
 const o=mesh(new T.BoxGeometry(1,1,1))
 function snap(){return snapCandidates(o,hit(o,new V(.2,.2,2),new V(0,0,-1)))}
 close(snap()[0].point,new V(0,0,.5))
 o.geometry.translate(.1,0,0)
 close(snap()[0].point,new V(.1,0,.5))
 o.geometry=new T.PlaneGeometry(1,1,125,125)
 const all=snap()
 for(const kind of ['edge','midpoint','vertex','free','side','center'])assert.ok(all.some(c=>c.kind===kind))
})
