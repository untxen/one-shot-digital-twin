import {Matrix4,Vector3 as V} from 'three'

// The display radius is a working estimate to the tool centre. A dome cannot
// encode axis stops, holes in the workspace or validated safeguarding limits.
const catalogue=[
 {match:/m710ic50e/i,model:'FANUC M-710iC/50E',nominal:2.05,
  spans:[.15,.87,.17,1.016,.16],axisHeight:.565,shoulder:.565,
  source:'https://www.fanuc.eu/uk-en/product/robot/m-710ic50e'},
 {match:/syncro10/i,model:'Addverb Syncro10',nominal:1.30,
  spans:[Math.hypot(.1062,.1993),Math.hypot(.612,.0583),Math.hypot(.1498,.1515),Math.hypot(.0663,.5352),Math.hypot(.0998,.082218)],axisHeight:.0822,shoulder:.2815,
  source:'https://addverb.com/wp-content/uploads/2025/02/%E2%80%98Soon-We-Might-Have-One-Humanoid-for-Every-Human-Says-Addverb-Co-Founder.pdf#page=5'}
]
const knownJoint=new Set(['fixed','revolute','prismatic','spherical'])
const rootTag=o=>o?.userData.articulation||o?.userData.apis?.includes?.('PhysicsArticulationRootAPI')
const tcpName=/^(?:tcp|tool_center_point|tool_frame|tool0|ee_link|end_effector|flange)$/i
const v=a=>new V().fromArray(a||[0,0,0])
const finite=p=>p.toArray().every(Number.isFinite)

// Neither advancing IK nor updating the scene's world matrices is required.
// In particular this works immediately after editing a parent transform.
function matrices(){
 const cache=new Map()
 return function world(o){
  if(!o)return new Matrix4()
  if(cache.has(o))return cache.get(o)
  const m=o.matrixAutoUpdate?new Matrix4().compose(o.position,o.quaternion,o.scale):o.matrix.clone()
  if(o.parent)m.premultiply(world(o.parent))
  cache.set(o,m)
  return m
 }
}
function terminal(body,pivot,world,doc){
 let tcp=null
 const pending=[body],meshes=[]
 while(pending.length){
  const child=pending.pop()
  if(child!==body&&(child.userData.joint||child.userData.cable))continue
  if(/^tcp$/i.test(child.name)){tcp=child;break}
  if(!tcp&&tcpName.test(child.name))tcp=child
  if(child.isMesh)meshes.push(child)
  for(const item of child.children)pending.push(item)
 }
 if(tcp)return {point:new V().setFromMatrixPosition(world(tcp)),kind:'TCP'}
 if(doc.demo&&body.name==='Pinza')return {point:new V(0,0,-.87).applyMatrix4(world(body)),kind:'TCP'}
 // Read mesh vertices only if no tool frame is available. Do not populate
 // bounding volumes on the user's geometry as a side effect of selection.
 const vertex=new V()
 let far=0
 for(const mesh of meshes){
  const points=mesh.geometry?.attributes.position,m=world(mesh)
  for(let i=0;i<points?.count;i++){
   const r=vertex.fromBufferAttribute(points,i).applyMatrix4(m).distanceToSquared(pivot)
   if(Number.isFinite(r))far=Math.max(far,r)
  }
 }
 return {distance:Math.sqrt(far),kind:far?'extremo de la malla':'último eje'}
}
function rootOf(bodies,base,doc){
 const top=o=>{for(let p=o;p&&p!==doc.root;p=p.parent)if(rootTag(p))return p}
 const explicit=top(base)||bodies.map(top).find(Boolean)
 if(explicit)return explicit
 for(let p=base;p&&p!==doc.root;p=p.parent){
  if(/^(?:world|scene|root)$/i.test(p.name))break
  if(bodies.every(b=>{for(let q=b;q;q=q.parent)if(q===p)return true}))return p
 }
 return base
}
function identify(root,edges,spans,mount,pivot,unit){
 if(edges.length!==6||!edges.every(e=>e.j.type==='revolute'))return
 const key=(root.name+' '+(root.userData.provenance?.name||'')).replace(/[^a-z0-9]/gi,'')
 // Resist incorrectly scaled imports and renamed generic arms. Verify all
 // five inter-joint distances and the mounting height in physical metres.
 return catalogue.find(c=>c.match.test(key)&&c.spans.every((s,i)=>Math.abs(spans[i]-s)<.003)&&
  Math.abs(pivot.distanceTo(mount)*unit-c.axisHeight)<.003)
}

export function robotReaches(doc,map){
 if(!doc?.root||!map?.values||!(doc.unit>0)||!Number.isFinite(doc.unit))return []
 const unit=doc.unit,world=matrices(),adj=new Map(),fixed=new Set(),starts=new Set(),targets=new Set()
 const link=(a,b,o,j,pa,pb)=>{
  if(!adj.has(a))adj.set(a,[])
  adj.get(a).push({a,b,o,j,pa,pb})
 }
 for(const o of map.values()){
  const j=o.userData.joint
  if(!j||j.enabled===false||!knownJoint.has(j.type))continue
  let a=map.get(j.a),b=map.get(j.b),pa=j.pos0,pb=j.pos1
  if(a===b||j.a&&!a||j.b&&!b)continue
  if(!b){b=a;a=undefined;[pa,pb]=[pb,pa]}
  if(!a){fixed.add(b);link(b,null,o,j,pb,pa);continue}
  link(a,b,o,j,pa,pb);link(b,a,o,j,pb,pa)
  starts.add(a);targets.add(b)
 }
 const seen=new Set(),results=[]
 for(const first of adj.keys()){
  if(seen.has(first))continue
  const bodies=[],todo=[first],joints=new Set()
  while(todo.length){
   const a=todo.pop()
   if(seen.has(a))continue
   seen.add(a);bodies.push(a)
   for(const e of adj.get(a)){
    joints.add(e.o)
    if(e.b&&!seen.has(e.b))todo.push(e.b)
   }
  }
  const base=bodies.find(o=>fixed.has(o))||bodies.find(o=>o.userData.body?.mode==='fixed')||
   bodies.find(o=>starts.has(o)&&!targets.has(o))||first
  const root=rootOf(bodies,base,doc),axes=[...joints].filter(o=>o.userData.joint.type!=='fixed').length
  if(!axes||axes<2&&!rootTag(root)&&!/robot|manipulator/i.test(root.name))continue
  // Only acyclic chains have an unambiguous length. Fixed world ties do not
  // contribute a segment. Parallel mechanisms need a different solver.
  const ties=bodies.flatMap(o=>adj.get(o).filter(e=>!e.b))
  if(joints.size-ties.length!==bodies.length-1||ties.length>1)continue
  const baseMatrix=world(base),mount=new V().setFromMatrixPosition(baseMatrix)
  if(!finite(mount)||Math.abs(baseMatrix.determinant())<1e-20)continue
  const start=ties.find(e=>e.j.type!=='fixed')
  const initial=start?[{...start,a:null,b:base,pa:start.pb,pb:start.pa}]:[]
  const routes=[{node:base,from:null,path:initial}]
  let best
  while(routes.length){
   const {node,from,path}=routes.pop()
   const next=adj.get(node).filter(e=>e.b&&e.b!==from)
   if(next.length){
    for(const e of next)routes.push({node:e.b,from:node,path:[...path,e]})
    continue
   }
   const active=path.findIndex(e=>e.j.type!=='fixed')
   if(active===-1)continue
   const chain=path.slice(active),firstJoint=chain[0]
   const center=firstJoint.a?v(firstJoint.pa).applyMatrix4(world(firstJoint.a)):v(firstJoint.pb).applyMatrix4(world(firstJoint.b))
   const spans=[]
   let extension=0,partial=false
   for(let i=0;i<chain.length;i++){
    const {b,pb,j}=chain[i],m=world(b)
    if(i+1<chain.length)spans.push(v(pb).applyMatrix4(m).distanceTo(v(chain[i+1].pa).applyMatrix4(m))*unit)
    if(j.type==='prismatic'){
     const stroke=Math.max(Math.abs(j.min),Math.abs(j.max))
     if(Number.isFinite(stroke))extension+=stroke*unit
     else partial=true
    }
   }
   const end=chain.at(-1),pivot=v(end.pb).applyMatrix4(world(end.b))
   const tip=terminal(node,pivot,world,doc)
   const tool=(tip.point?pivot.distanceTo(tip.point):tip.distance)*unit
   const known=identify(root,chain,spans,mount,center,unit)
   let arm=spans.reduce((sum,s)=>sum+s,extension)
   if(known){
    arm=known.nominal
    center.sub(mount).setLength(known.shoulder/unit).add(mount)
   }else if(doc.demo&&root.name==='Brazo_robotico'&&chain.length===5){
    // Same shoulder reference used by the built-in five-axis rig.
    center.copy(v(chain[1].pa).applyMatrix4(world(chain[1].a)))
    arm-=spans[0]
   }
   const reach=arm+tool
   if(!(reach>0)||!Number.isFinite(reach)||!finite(center)||best&&best.reach>=reach)continue
   const inv=baseMatrix.clone().invert()
   best={id:root.uuid,name:root.userData.label||root.name||base.name||'Brazo',base:base.uuid,
    center:center.toArray(),localCenter:center.clone().applyMatrix4(inv).toArray(),
    mount:mount.toArray(),localMount:[0,0,0],axes,arm,tool,reach,nominal:known?.nominal??null,
    method:(known?known.model+' · alcance de referencia':'Suma de tramos entre ejes')+(tool?' + '+tip.kind:''),
    source:known?.source,
    limits:'Estimación de alcance en la posición actual de la base. Excluye carga, topes, obstáculos y distancias de seguridad.'+
     (partial?' Falta la carrera de un eje lineal.':'')+(!tool?' No se ha identificado el útil.':''),
    members:[...new Set([root,...bodies,...joints].map(o=>o.uuid))]}
  }
  if(best)results.push(best)
 }
 return results
}

export function reachFor(o,list){
 for(let p=o;p;p=p.parent){
  const found=list?.find(r=>r.id===p.uuid||r.members.includes(p.uuid))
  if(found)return found
 }
 return null
}
