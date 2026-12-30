import * as T from 'three'
import {t} from './language.js'
import {releaseUSDTool} from './usd-effector.js'

// All matrices in this file are rigid. The cached USD stays in its own stage
// coordinates. Only the mounting frame and the cloned joint links move.
const V=T.Vector3,M=T.Matrix4
const shift=(x,y,z)=>new M().makeTranslation(x,y,z)
const rad=T.MathUtils.degToRad
const clamp=T.MathUtils.clamp
const schunk=['egk-25','egu-50','ezu-35']
const hands=['inspire-rh56','ability-left-large','ability-left-small','ability-right-large',
 'ability-right-small','svh-left','svh-right','allegro']

function bounds(node,frame){
 const box=new T.Box3(),p=new V(),m=new M()
 node.traverse(o=>{
  if(!o.isMesh)return
  const attr=o.geometry.attributes.position
  m.multiplyMatrices(frame,o.matrixWorld)
  for(let i=0;i<attr.count;i++)box.expandByPoint(p.fromBufferAttribute(attr,i).applyMatrix4(m))
 })
 if(box.isEmpty())throw Error(t('Falta geometría en el USD.','The USD is missing geometry.'))
 return box
}

function visual(id,model){
 const data=model.userData,known=schunk.includes(id)||hands.includes(id)
 const box=bounds(model,new M()),size=box.getSize(new V())
 const extents=size.toArray()
 const axis=data.approach??(known?'+Z':'+'+'XYZ'[extents.indexOf(Math.max(...extents))])
 if(!/^[+-][XYZ]$/.test(axis))throw Error('USD · approach')
 const direction=new V().setComponent('XYZ'.indexOf(axis[1]),axis[0]==='+'?1:-1)
 const orientation=new T.Quaternion().setFromUnitVectors(direction,new V(0,0,-1))
 const roll=data.roll??(/^(ability-|svh-)/.test(id)?90:0)
 const seat=new M().makeRotationZ(rad(roll)).multiply(new M().makeRotationFromQuaternion(orientation))
 const oriented=bounds(model,seat),anchor=oriented.getCenter(new V())
 anchor.z=oriented.max.z
 if(data.flange)anchor.fromArray(data.flange).applyMatrix4(seat)
 else if(known)anchor.set(0,0,id==='allegro'?-.15:0)
 const mount=anchor.z-oriented.min.z
 if(!Number.isFinite(mount)||mount<=0)throw Error('USD · flange')
 seat.setPosition(-anchor.x,-anchor.y,-oriented.min.z)
 return {seat,mount,controller:'visual',canPick:false,update(){},
  get toolWarning(){
   return schunk.includes(id)?
    t('El USD de SCHUNK no incluye dedos de contacto. Solo se puede visualizar.',
      'The SCHUNK USD has no contact fingers. This is a visual mount only.'):
    t('Montaje visual. Esta herramienta no tiene un controlador de agarre compatible.',
      'Visual mount only. This tool has no compatible grasp controller.')
  }}
}

function mechanism(model,baseName){
 const links=new Map(),joints=new Map()
 model.traverse(o=>{
  if(o.userData.path)links.set(o.userData.path,o)
  const j=o.userData.joint
  if(j)joints.set(j.name,j)
 })
 const base=model.getObjectByName(baseName),inverse=base.matrixWorld.clone().invert()
 const local=o=>new M().multiplyMatrices(inverse,o.matrixWorld)
 // USD pivot positions are relative to body0, not to the stage.
 function pivot(name){
  const joint=joints.get(name)
  return new V().fromArray(joint.localPos0).applyMatrix4(local(links.get(joint.body0)))
 }
 function actuator(node){
  const start=local(node),parent=local(node.parent).invert()
  return transform=>{
   node.matrix.multiplyMatrices(parent,transform).multiply(start)
   node.matrix.decompose(node.position,node.quaternion,node.scale)
   node.matrixWorldNeedsUpdate=true
  }
 }
 return {inverse,joints,pivot,actuator}
}

function sliders(model){
 const {inverse,joints,actuator}=mechanism(model,'base_link')
 const left=model.getObjectByName('left_gripper'),right=model.getObjectByName('right_gripper')
 const a=actuator(left),b=actuator(right)
 const travel=Math.min(joints.get('Slider_1').upperLimit,joints.get('Slider_2').upperLimit)
 // In this release q=0 already shows the pads 50 mm apart, and the USD
 // axes point outwards. Command the authored 25 mm stroke as inward travel
 // from that open pose. This is kinematic control, not a PhysX drive.
 const seat=new M().makeRotationX(-Math.PI/2).multiply(inverse)
 const box=bounds(model,seat),length=box.max.z-box.min.z
 return {seat,offset:-box.max.z,min:0,max:2*travel,length:()=>length,
  drive(gap){
   const stroke=clamp(travel-gap/2,0,travel)
   a(shift(0,0,stroke));b(shift(0,0,-stroke))
   return stroke
  }}
}

// Both 2F models have a parallelogram on each side. In the base link frame
// the moving coupler (the pad) translates along the outer knuckle's arc.
// The inner knuckle has the same rotation about the opposite fixed pivot.
function linkage(model,id){
 const {inverse,joints,pivot,actuator}=mechanism(model,id==='2f-85'?'base_link':'robotiq_base_link')
 const limits=['finger_joint','right_outer_knuckle_joint'].map(name=>joints.get(name))
 const lo=rad(Math.max(...limits.map(j=>j.lowerLimit)))
 const hi=rad(Math.min(...limits.map(j=>j.upperLimit)))
 const sides=['left','right'].map((side,i)=>{
  const sign=i?1:-1,part=name=>model.getObjectByName(side+'_'+name)
  const A=pivot(limits[i].name),B=pivot(side+'_inner_finger_joint')
  const offset=B.clone().sub(A)
  const D=id==='2f-85'?pivot(side+'_inner_finger_knuckle_joint').sub(offset):pivot(side+'_inner_knuckle_joint')
  const outer=actuator(part('outer_knuckle')),finger=actuator(part('outer_finger'))
  const inner=actuator(part('inner_knuckle')),pad=actuator(part('inner_finger'))
  const box=bounds(part('inner_finger'),inverse)
  const gap=i?box.min.y:-box.max.y
  const over=(p,angle)=>shift(...p).multiply(new M().makeRotationX(angle)).multiply(shift(-p.x,-p.y,-p.z))
  return {gap,reach:box.max.z,y:offset.y*sign,z:offset.z,
   drive(angle){
    const rot=over(A,sign*angle)
    outer(rot);finger(rot);inner(over(D,sign*angle))
    pad(shift(...B.clone().applyMatrix4(rot).sub(B)))
   }}
 })
 const {gap,reach,y,z}=sides[0]
 const width=q=>2*(gap+y*(Math.cos(q)-1)-z*Math.sin(q))
 const angle=goal=>{
  let low=lo,high=hi
  for(let i=0;i<25;i++){
   const mid=(low+high)/2
   if(width(mid)>goal)low=mid
   else high=mid
  }
  return (low+high)/2
 }
 return {seat:new M().makeRotationY(Math.PI).multiply(inverse),offset:0,
  min:Math.max(0,width(hi)),max:width(lo),
  length(goal){
   const q=angle(goal)
   return reach+y*Math.sin(q)+z*(Math.cos(q)-1)
  },
  drive(goal){
   const q=angle(goal)
   for(const side of sides)side.drive(q)
   return q
  }}
}

// Discover a symmetric two-slide mechanism directly from the USD. Only
// outward axes and a metric, rigid frame are accepted. A fixed fingertip
// can be a sibling of its carriage in the stage, rather than its child.
const finite=(array,n)=>Array.isArray(array)&&array.length===n&&array.every(Number.isFinite)
const probes=[-.006,-.004,-.002,0,.002,.004,.006]
function jointFrame(link,rotation){
 if(!link||!finite(rotation,4))return
 const [w,x,y,z]=rotation,q=new T.Quaternion(x,y,z,w)
 if(Math.abs(q.length()-1)>.0001)return
 const m=link.matrixWorld
 if(Math.abs(m.determinant()-1)>.0001||Math.abs(m.getMaxScaleOnAxis()-1)>.0001)return
 return new T.Quaternion().setFromRotationMatrix(m).multiply(q).normalize()
}
function slide(j,links,fixed){
 const base=links.get(j.body0),moving=links.get(j.body1)
 const {lowerLimit:lo,upperLimit:hi}=j
 if(!finite([lo,hi],2)||lo>=hi||
    !finite(j.localPos0,3)||!finite(j.localPos1,3)||!/^[XYZ]$/.test(j.axis))return
 const q=jointFrame(base,j.localRot0),peer=jointFrame(moving,j.localRot1)
 if(!q||!peer||q.angleTo(peer)>.001)return
 const axis=new V().setComponent('XYZ'.indexOf(j.axis),1).applyQuaternion(q)
 const offset=new V().fromArray(j.localPos1).applyMatrix4(moving.matrixWorld)
  .sub(new V().fromArray(j.localPos0).applyMatrix4(base.matrixWorld))
 const current=offset.dot(axis)
 if(current<lo-.0001||current>hi+.0001||offset.addScaledVector(axis,-current).length()>.0001)return
 const bodies=new Set([j.body1])
 for(const path of bodies)for(const child of fixed.get(path)??[]){
  if(bodies.has(child)||!links.has(child))return
  bodies.add(child)
 }
 if(bodies.has(j.body0))return
 const nodes=[...bodies].map(path=>links.get(path)).filter(o=>{
  for(let p=o.parent;p;p=p.parent)if(bodies.has(p.userData.path))return false
  return true
 })
 const drivers=[]
 for(const node of nodes){
  if(!node.parent||node.getObjectById(base.id))return
  const inv=new T.Matrix3().setFromMatrix4(node.parent.matrixWorld).invert()
  const direction=axis.clone().applyMatrix3(inv)
  if(Math.abs(direction.length()-1)>.0001)return
  const start=node.matrix.clone(),origin=new V().setFromMatrixPosition(start)
  drivers.push(position=>{
   node.position.copy(origin).addScaledVector(direction,position-current)
   node.matrix.copy(start).setPosition(node.position)
   node.matrixWorldNeedsUpdate=true
  })
 }
 return {nodes,axis,current,lo,hi,drive(position){for(const move of drivers)move(clamp(position,lo,hi))}}
}

function opposedSlides(model,{height=.03,open=.05,grip=.028}={}){
 const data=model.userData,links=new Map(),fixed=new Map(),moving=[]
 if((data.metersPerUnit??1)!==1||(data.roll??0)!==0)return
 model.traverse(o=>{
  if(o.userData.path)links.set(o.userData.path,o)
  const j=o.userData.joint
  if(!j||j.enabled===false)return
  if(j.type!=='fixed')moving.push(j)
  else if(j.body0){
   if(!fixed.has(j.body0))fixed.set(j.body0,[])
   fixed.get(j.body0).push(j.body1)
  }
 })
 if(moving.length!==2||moving.some(j=>j.type!=='prismatic')||
    moving[0].body0!==moving[1].body0||moving[0].body1===moving[1].body1)return
 const [a,b]=moving.map(j=>slide(j,links,fixed))
 if(!a||!b||a.axis.dot(b.axis)>-.999999)return
 if(a.nodes.some(p=>b.nodes.some(q=>p.getObjectById(q.id)||q.getObjectById(p.id))))return
 const base=links.get(moving[0].body0).matrixWorld
 const flange=new V().setFromMatrixPosition(base),z=new V(0,0,-1).transformDirection(base)
 if(data.flange){
  if(!finite(data.flange,3))return
  flange.fromArray(data.flange)
 }
 if(data.approach){
  if(!/^[+-][XYZ]$/.test(data.approach))return
  z.set(0,0,0).setComponent('XYZ'.indexOf(data.approach[1]),data.approach[0]==='+'?-1:1)
 }
 if(Math.abs(z.dot(a.axis))>.0001)return
 const x=a.axis.clone().cross(z).normalize(),y=z.clone().cross(x)
 const frame=new M().makeBasis(x,y,z).setPosition(flange).invert()
 const tip=side=>Math.min(...side.nodes.map(node=>bounds(node,frame).min.z))
 let left,right
 try{left=tip(a);right=tip(b)}catch{return}
 if(Math.abs(left-right)>.0005||left>=-.015)return
 const mount=-Math.min(left,right)-Math.min(.008,height*.34)
 const seat=shift(0,0,mount).multiply(frame),inverse=seat.clone().invert()
 // Trace from the centre of the gap into each jaw at full travel. Offset
 // the probe instead of mutating any link while testing an unknown tool.
 const probe=(side,sign)=>{
  const direction=new V(0,sign,0).transformDirection(inverse)
  const samples=probes.map(x=>{
   const from=new V(x,sign*(side.current-side.hi),0).applyMatrix4(inverse)
   return new T.Raycaster(from,direction).intersectObjects(side.nodes,true)[0]?.distance
  })
  if(!samples.every(Number.isFinite))return
  const half=Math.min(...samples)
  if(half<.002||Math.max(...samples)-half>.002||samples.filter(v=>v-half<.0005).length<2)return
  return half
 }
 const p=probe(a,1),q=probe(b,-1)
 if(!p||!q||Math.abs(p-q)>.0005||Math.abs((a.hi-a.lo)-(b.hi-b.lo))>.0005)return
 const narrow=[p-a.hi+a.lo,q-b.hi+b.lo]
 if(Math.min(...narrow)<-.0005)return
 const min=2*Math.max(0,...narrow),max=2*Math.min(p,q)
 if(min>=max||min>.08)return
 const opening=clamp(Math.min(open,height<.024?grip+.004:Infinity),min,max)
 const canPick=grip>=min&&grip+.002<=opening
 // Reject a tool whose base or carriages would run into the part before
 // its pads close. Test the authored vertices in the proposed closed pose.
 if(canPick){
  const shifts=new Map()
  for(const node of a.nodes)shifts.set(node,a.hi-a.current+grip/2-p)
  for(const node of b.nodes)shifts.set(node,-(b.hi-b.current+grip/2-q))
  const point=new V(),matrix=new M()
  let clear=true
  model.traverse(o=>{
   if(!o.isMesh||!clear)return
   let link=o
   while(link&&!shifts.has(link))link=link.parent
   const offset=shifts.get(link)??0,vertices=o.geometry.attributes.position
   matrix.multiplyMatrices(seat,o.matrixWorld)
   for(let i=0;i<vertices.count;i++){
    point.fromBufferAttribute(vertices,i).applyMatrix4(matrix)
    if(point.z<height/2+.0004&&Math.abs(point.y+offset)<grip/2-.0004){
     clear=false
     break
    }
   }
  })
  if(!clear)return
 }
 let aperture
 return {seat,mount,opening,canPick,controller:'opposed-slides',jaws:[b.nodes,a.nodes],
  get aperture(){return aperture},
  get toolWarning(){
   if(canPick)return ''
   const part=Math.round(grip*1000),range=Math.round(min*1000)+'–'+Math.round(max*1000)+' mm'
   return t('La pieza mide '+part+' mm. El recorrido útil es de '+range+'. Cambia de herramienta.',
    'The part is '+part+' mm wide. Usable span is '+range+'. Change tools.')
  },
  update(value){
   const target=clamp(value,min,max)
   if(target===aperture)return
   aperture=target
   a.drive(a.hi+target/2-p)
   b.drive(b.hi+target/2-q)
  }}
}

// Verify opposing physical surfaces at the completed stroke. A successful
// detection by itself cannot engage the kinematic grasp constraint.
function contact(root,block,slides){
 root.updateWorldMatrix(true,true,true);block.updateWorldMatrix(true,true,true)
 const frame=root.matrixWorld,inv=frame.clone().invert(),ray=new T.Raycaster()
 const hit=(node,x,y,sign)=>{
  ray.ray.origin.set(x,y,0).applyMatrix4(frame)
  ray.ray.direction.set(0,sign,0).transformDirection(frame)
  const h=(Array.isArray(node)?ray.intersectObjects(node,true):ray.intersectObject(node,true))[0]
  return h?.point.applyMatrix4(inv).y
 }
 return [-1,1].every((sign,index)=>{
  if(slides){
   // A narrow groove can interrupt the pad centre. Require a real pair
   // of opposed contact surfaces at matched transverse sample positions.
   const gaps=[]
   for(const x of probes){
    const jaw=sign*hit(slides.jaws[index],x,0,sign),part=sign*hit(block,x,sign*.08,-sign)
    if(jaw>0&&part>0)gaps.push(jaw-part)
   }
   return gaps.length>0&&Math.abs(Math.min(...gaps))<.0015
  }
  const jaw=sign*hit(root,0,0,sign)
  const part=Math.max(...[-.001,0,.001].map(x=>sign*hit(block,x,sign*.08,-sign)))
  return jaw>0&&part>0&&Math.abs(jaw-part)<.0015
 })
}

function robotiq(id,model,{height=.03,open=.05,grip=.028}={}){
 const mech=id==='hand-e'?sliders(model):linkage(model,id)
 const canPick=grip>=mech.min&&grip+.002<=mech.max
 // Use a narrower approach in the loose-parts bin so the stock fingertips
 // can enter the gaps. The flange is placed from actual closed tip reach.
 const opening=Math.min(mech.max,open,height<.024?grip+.004:Infinity)
 const mount=mech.length(canPick?grip:opening)-Math.min(.008,height*.34)
 const seat=shift(0,0,mount+mech.offset).multiply(mech.seat)
 let aperture,position
 return {seat,mount,canPick,opening,controller:'robotiq',
  get aperture(){return aperture},
  get position(){return position},
  get toolWarning(){
   if(canPick)return ''
   const part=Math.round(grip*1000),limit=Math.round(mech.max*1000)
   return t('La pieza mide '+part+' mm. La apertura máxima es de '+limit+' mm. Cambia de herramienta.',
    'The part is '+part+' mm wide. Maximum opening is '+limit+' mm. Change tools.')
  },
  update(value){
   const target=clamp(value,mech.min,mech.max)
   if(target===aperture)return
   aperture=target;position=mech.drive(target)
  }}
}

export function nativeGrip(id,options,model){
 try{
  model.updateMatrixWorld(true)
  const robot=['hand-e','2f-85','2f-140'].includes(id)
  const slides=id.startsWith('simready:')?opposedSlides(model,options):undefined
  const tool=robot?robotiq(id,model,options):slides??visual(id,model)
  const root=tool.root=new T.Group(),seat=new T.Group()
  root.name=id;root.add(seat)
  seat.matrixAutoUpdate=false;seat.matrix.copy(tool.seat);seat.add(model)
  tool.update(tool.opening)
  root.updateMatrixWorld(true)
  tool.confirm=block=>tool.canPick&&contact(root,block,slides)
  tool.dispose=()=>{root.removeFromParent();releaseUSDTool(model)}
  return tool
 }catch(error){releaseUSDTool(model);throw error}
}
