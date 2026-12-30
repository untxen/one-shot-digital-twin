import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// The attachment frame is the centre of the grasp in metres. +Z points
// towards the wrist, Y is the closing axis. Geometry is authored in mm.
const V=T.Vector3,lerp=T.MathUtils.lerp,clamp=T.MathUtils.clamp
const finish=(color,metalness=.6,roughness=.34)=>new T.MeshStandardMaterial({color,metalness,roughness})

// Contact sensing is deliberately separate from visual target selection.
// Only after reaching the measured pose can the tool feel the real surface.
function probe(body,block){
 body.updateWorldMatrix(true,false)
 block.updateWorldMatrix(true,true)
 const matrix=body.matrixWorld,inverse=matrix.clone().invert(),ray=new T.Raycaster()
 return (x,y,z,axis,sign)=>{
  ray.ray.origin.set(x,y,z).applyMatrix4(matrix)
  ray.ray.direction.set(0,0,0).setComponent(axis,sign).transformDirection(matrix)
  const hit=ray.intersectObject(block,true)[0]
  return hit?.point.applyMatrix4(inverse).getComponent(axis)
 }
}

// Two continuous silicone shells. Longitudinal chambers bend towards the
// part. Transverse strips stop independently at the measured contact depth.
function softFinger(sign,{mount,open,grip,height},silicone,mesh){
 const fine=height<24,width=fine?5.8:Math.min(14,grip*.265),depth=fine?3.9:6.7
 const bottom=-Math.min(10,height*.34),socket=mount-11,half=open/2
 const across=21,ring=2*across,rows=73
 const geo=new T.BufferGeometry(),indices=[]
 const pos=new T.BufferAttribute(new Float32Array(rows*ring*3),3).setUsage(T.DynamicDrawUsage)
 const colors=new T.BufferAttribute(new Float32Array(rows*ring*3),3)
 const coords=Array.from({length:across},(_,i)=>width*(2*i/(across-1)-1))
 const layers=[]
 for(let row=0;row<rows;row++){
  const z=lerp(bottom,socket,row/(rows-1))
  const u=clamp((z-1)/(socket-1),0,1),blend=u*u*(3-2*u)
  const wave=Math.sin(Math.PI*row/8)**2
  const rib=Math.pow(wave,.42)
  layers.push({z,blend,bow:Math.sin(u*Math.PI),rib})
  for(let i=0;i<ring;i++){
   const j=row*ring+i,k=row*ring+(i+1)%ring
   if(row<rows-1)indices.push(j,k,k+ring,j,k+ring,j+ring)
   const inner=i<across
   const light=inner?.32+.22*wave:.36+.64*rib
   colors.setXYZ(j,light,light,light)
  }
 }
 for(let i=0;i<across-1;i++){
  const j=ring-1-i,end=(rows-1)*ring
  indices.push(i,j,j-1,i,j-1,i+1,end+i,end+j-1,end+j,end+i,end+i+1,end+j-1)
 }
 if(sign<0)indices.reverse()
 geo.setAttribute('position',pos);geo.setAttribute('color',colors);geo.setIndex(indices)
 mesh(geo,silicone,0,0,0,sign>0?'Flex +Y':'Flex −Y')
 // A pressure-driven stroke is constrained by the first hit along each
 // strip. Limit the transverse slope so a pad bridges sharp reentrant edges.
 function sense(sample){
  const profile=coords.map(x=>sign*sample(x,sign*(half+4),0,1,-sign))
  if(profile.some(y=>!Number.isFinite(y)||y>half+.1))return null
  const maxStep=1.6*(coords[1]-coords[0])
  for(let i=1;i<across;i++)profile[i]=Math.max(profile[i],profile[i-1]-maxStep)
  for(let i=across-2;i>=0;i--)profile[i]=Math.max(profile[i],profile[i+1]-maxStep)
  return profile
 }
 function bend(fraction,profile){
  const stroke=grip/2-(profile?width*.92:0),free=lerp(half,stroke,fraction)
  const padY=coords.map((_,i)=>Math.max(free,profile?.[i]??0))
  for(const [row,{z,blend,bow,rib}] of layers.entries()){
   for(let i=0;i<across;i++){
    const x=coords[i],edge=Math.abs(x/width)**9
    const y=lerp(padY[i],half-depth*.5,blend)+bow*depth*(.3+1.15*fraction)
    const thick=depth*(.62+.38*rib)*(1-.11*fraction)*(1+.46*blend)
    pos.setXYZ(row*ring+i,x,sign*(y+edge*.35),z)
    pos.setXYZ((row+1)*ring-1-i,x,sign*(y+thick-edge*.4),z)
   }
  }
  pos.needsUpdate=true
  geo.computeVertexNormals();geo.computeBoundingSphere()
  if(geo.boundingBox)geo.computeBoundingBox()
 }
 return {bend,sense}
}

export function createGripper(id,{mount=.08,open=.027,grip=.017,height=.018}={}){
 if(!['flex','vacuum','parallel'].includes(id))throw Error('Unknown gripper')
 if(![mount,open,grip,height].every(Number.isFinite)||mount<=.025||open<=grip||grip<=0||height<=0||mount-height/2<.014)
  throw Error('Invalid gripper dimensions')
 const dims={mount:mount*1000,open:open*1000,grip:grip*1000,height:height*1000}
 const root=new T.Group(),body=new T.Group()
 root.name='Gripper · '+id;root.add(body);body.scale.setScalar(.001)
 const steel=finish('#b9c9d5',.78,.27),graphite=finish('#293744'),dark=finish('#101a24',.17,.54)
 const brass=finish('#eba655',.68,.3),blue=finish('#159ad7',.3,.32)
 const flange=dims.mount,D=dims.height/2,half=dims.open/2,fine=D<12
 // At a full wrist flange the quick changer takes up the extra reach.
 // Short mounts may instead use the bare slide attachment.
 const H=dims.mount=flange>=98&&D<45?72:flange
 function mesh(geo,mat,x,y,z,name='',parent=body){
  const m=new T.Mesh(geo,mat)
  m.name=name;m.position.set(x,y,z);m.castShadow=m.receiveShadow=true
  parent.add(m);return m
 }
 function box(w,d,h,mat,x,y,z,r=1,parent=body){
  return mesh(new RoundedBoxGeometry(w,d,h,2,r),mat,x,y,z,'',parent)
 }
 function round(r,h,mat,x,y,z,n=24,parent=body){
  return mesh(new T.CylinderGeometry(r,r,h,n).rotateX(Math.PI/2),mat,x,y,z,'',parent)
 }
 function hose(points,r){
  const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
  mesh(new T.TubeGeometry(path,24,r,8),blue,0,0,0,'Pneumatic line')
 }
 if(flange>H){
  const length=flange-H
  round(30,5,steel,0,0,flange-2.5,48)
  round(29.5,3.8,dark,0,0,flange-6.8,48)
  round(28.5,length-12,graphite,0,0,H+3.5+(length-12)/2,48)
  round(28.9,1.4,blue,0,0,H+6,48)
  round(27,4.4,steel,0,0,H+1.8,48)
  for(let i=0;i<8;i++){
   const a=(i+.5)*Math.PI/4,x=23*Math.cos(a),y=23*Math.sin(a)
   round(2.2,1.2,dark,x,y,H-.6,24)
   round(1.45,.45,steel,x,y,H-1.3,6)
  }
  for(const sign of [-1,1]){
   const z=H+length*.49
   round(3.9,6,brass,0,sign*30,z,6).rotation.x=Math.PI/2
   round(3.6,2.4,dark,0,sign*34,z).rotation.x=Math.PI/2
   hose([[0,sign*35,z],[0,sign*39,z-2],[-7,sign*40,z-7],
    [-17,sign*32,H+5],[-19,sign*18,H],[-15,sign*10,H-4]],1.8)
  }
 }
 const rail=id==='vacuum'?31:2*half+13
 box(33,rail,7.6,graphite,0,0,H-4,1.8)
 box(33.4,rail-.8,1.1,steel,0,0,H-1.6,.4)
 box(27,rail-3,1.4,dark,0,0,H-8,.5)
 for(const sign of [-1,1]){
  for(const x of [-12,12]){
   round(2.15,1.2,steel,x,sign*(rail/2-4),H-8.1)
   round(1,.4,dark,x,sign*(rail/2-4),H-8.8,6)
  }
  box(.6,9,2,blue,sign*16.5,0,H-4.7,.3)
 }
 let setShape,sense,profile=null,lastGap,lastForm='',disposed=false
 if(id==='flex'){
  const silicone=finish('#0cc9c1',.04,.49)
  silicone.vertexColors=true
  const fingers=[-1,1].map(sign=>{
   box(fine?15:Math.min(32,2*dims.grip*.265+4),11,5,steel,0,sign*half,H-10,.95)
   box(fine?13:Math.min(30,2*dims.grip*.265+2),9,2.4,dark,0,sign*half,H-12,.8)
   for(const y of [5,half]){
    round(2.9,3.8,brass,-9,sign*y,H-10,6)
    round(2.1,2.6,dark,-9,sign*y,H-12)
   }
   hose([[-9,sign*5,H-12],[-12,sign*6,H-16],[-16,sign*(half+5)/2,H-19],
    [-13,sign*half,H-16],[-9,sign*half,H-12]],1.3)
   return softFinger(sign,dims,silicone,mesh)
  })
  setShape=f=>fingers.forEach((finger,i)=>finger.bend(f,profile?.[i]))
  sense=sample=>{
   const contact=fingers.map(f=>f.sense(sample))
   return contact.every(Boolean)?contact:null
  }
 }else if(id==='vacuum'){
  // Two telescopic ejectors. The pads spread to the solid lands of frames
  // and rings, where a single central cup would leak through the bore.
  const lip=fine?2.05:D<20?3.3:6.8
  const stem=H-D-15
  round(8.7,stem*.5,steel,0,0,H-8-stem*.25)
  round(9.2,3,graphite,0,0,H-9.8)
  round(9,1.8,blue,0,0,H-10-stem*.39)
  const head=new T.Group();body.add(head)
  round(5.2,stem*.64,graphite,0,0,stem*.32,24,head)
  box(37,13,5,steel,0,0,0,1.4,head)
  box(35,12,2,graphite,0,0,-2.5,.65,head)
  const pods=[-1,1].map(sign=>{
   const pod=new T.Group();head.add(pod)
   round(3.2,4,brass,0,0,-4,6,pod)
   round(2.45,3,steel,0,0,-6,20,pod)
   const section=[[.26,0],[.5,.18],[.5,.27],[.92,.47],[.53,.61],[1,.94],[1,1],[.85,1],[.33,.65],[.28,0]]
   const cup=new T.LatheGeometry(section.map(([r,d])=>new T.Vector2(lip*r,d*5)),36)
   cup.rotateX(-Math.PI/2)
   const bellows=mesh(cup,blue,0,0,-6.5,'Vacuum cup',pod)
   round(1.6,.7,dark,0,0,-6.3,16,pod)
   return {sign,pod,bellows}
  })
  hose([[0,9,H-7],[0,13,H-12],[0,11,H-14],[0,7,H-13]],1.5)
  setShape=(f,form)=>{
   const spread=form==='marco'?14.75:form==='anillo'?13.5:fine?5:D<20?4.6:10
   const compression=profile?Math.max(0,(f-.8)*4):0
   head.position.z=D+11.9+Math.min(4,stem*.12)*(1-f)-compression
   pods.forEach(({sign,pod,bellows},i)=>{
    pod.position.x=spread*sign
    const seal=profile?.[i]??D+.4
    bellows.scale.z=1+(f*(D+.4-seal)-compression)/5
   })
  }
  sense=sample=>{
   const contact=[]
   for(const {pod} of pods){
    const ring=Array.from({length:12},(_,i)=>{
     const a=i*Math.PI/6
     return sample(pod.position.x+.92*lip*Math.cos(a),.92*lip*Math.sin(a),H,2,-1)
    })
    if(ring.some(z=>!Number.isFinite(z)||Math.abs(z-D)>1.5)||Math.max(...ring)-Math.min(...ring)>.7)return null
    contact.push(Math.max(...ring))
   }
   return contact
  }
 }else{
  const jaws=[-1,1].map(sign=>{
   const jaw=new T.Group();body.add(jaw)
   const width=fine?7:14,thickness=fine?3.4:6,length=H-6+Math.min(8,D*.78)
   box(width+4,10,6,graphite,0,sign*4,H-10,1,jaw)
   box(width,thickness,length,steel,0,sign*(thickness/2+.7),H-7-length/2,.7,jaw)
   box(width,.9,Math.min(14,D*1.45),dark,0,sign*.45,0,.24,jaw)
   return {sign,jaw}
  })
  setShape=f=>jaws.forEach(({sign,jaw})=>jaw.position.y=sign*lerp(half,dims.grip/2,f))
  sense=sample=>jaws.every(({sign})=>Math.abs(sign*sample(0,sign*(half+4),0,1,-sign)-dims.grip/2)<2)?[]:null
 }
 function update(opening,lastTarget=lastForm){
  if(!Number.isFinite(opening))throw Error('Invalid gripper opening')
  if(opening===lastGap&&lastTarget===lastForm)return
  lastGap=opening;lastForm=lastTarget
  setShape(clamp((open-opening)/(open-grip),0,1),lastForm)
 }
 update(open)
 return {id,root,update,
  contact(block){
   profile=sense(probe(body,block))
   setShape(clamp((open-lastGap)/(open-grip),0,1),lastForm)
   return !!profile
  },
  release(){
   profile=null;lastForm=''
   setShape(clamp((open-lastGap)/(open-grip),0,1),lastForm)
  },
  dispose(){
   if(disposed)return
   disposed=true
   root.removeFromParent()
   const resources=new Set()
   root.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material)}})
   for(const resource of resources)resource.dispose()
   root.clear()
  }}
}
