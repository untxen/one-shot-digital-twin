import * as T from 'three'
const V=T.Vector3,up=new V(0,0,1)

// Mounting bosses in the original link frames, in metres. Each row gives the
// link index, centre of the clip, surface normal, free bend and segment count
// to the next clip. The wrist end terminates at the tool's inlet.
const fanuc={
 names:['J1_link','J2_link','J3_link','J4_link','J5_link','J6_link'],
 radius:.011,air:.004,stand:.021,
 mounts:[
  [0,[-.276,-.067,-.015],[-1,0,0],[-.11,-.07,.06],7],
  [1,[-.15,.087,.18],[-1,0,0],[-.074,-.028,0],5],
  [1,[-.136,.13,.68],[-1,0,0],[-.16,-.05,.05],7],
  [2,[-.098,.093,.324],[0,0,1],[0,-.045,.16],7],
  [3,[.315,-.117,0],[0,-1,0],[0,-.078,.014],5],
  [3,[.843,-.102,0],[0,-1,0],[.058,-.192,.12],6],
  [4,[.091,-.099,.175],[0,-1,0],[.035,-.095,0],4],
  [5,[.239,-.105,.067],[-1,0,0]]
 ],
 // Capsules for arm, elbow housing, forearm, wrist and end effector.
 guards:[
  [0,[-.08,0,-.16],[.14,0,-.06],.176],
  [1,[0,.15,.035],[0,.17,.866],.122],
  [2,[-.07,0,.108],[.23,0,.163],.143],
  [3,[.29,0,0],[1.016,0,0],.084],
  [4,[0,0,.16],[.15,0,.16],.082],
  [5,[.158,0,0],[.258,0,0],.061]
 ]
}
const syncro={
 names:['L1','L2','L3','L4','L5','L6'],
 radius:.006,air:.0025,stand:.011,
 mounts:[
  [0,[0,-.12,.111],[0,-1,0],[-.075,-.15,.011],7],
  [1,[-.159,-.103,.139],[0,-1,0],[0,-.042,.016],5],
  [1,[-.537,-.085,.175],[0,-1,0],[-.079,-.067,.022],6],
  [2,[.018,-.086,.051],[0,-1,0],[.075,-.105,.022],7],
  [3,[-.064,-.01,.111],[-1,0,0],[-.045,.019,0],5],
  [3,[.047,-.072,.416],[0,-1,0],[-.018,-.095,.035],6],
  [4,[.06,0,.09],[1,0,0],[.063,0,.054],5],
  [5,[.068,0,.078],[1,0,0]]
 ],
 guards:[
  [0,[0,0,.017],[0,0,.194],.096],
  [1,[0,0,.01],[0,0,.164],.089],
  [1,[-.015,0,.165],[-.24,0,.165],.093],
  [1,[-.24,0,.165],[-.603,0,.146],.081],
  [2,[0,0,.02],[0,-.115,.145],.063],
  [3,[0,0,0],[.041,0,.46],.049],
  [4,[0,0,0],[-.059,0,.084],.055],
  [5,[0,0,.006],[0,0,.124],.046]
 ]
}

// Fixed topology for both live rendering and USD points.timeSamples.
// Transporting the cross section avoids sudden flips near vertical tangents.
function hose(parent,name,material,count,sides,radius,offset){
 const g=new T.BufferGeometry(),indices=[],circle=[]
 const attr=()=>new T.BufferAttribute(new Float32Array(count*sides*3),3).setUsage(T.DynamicDrawUsage)
 const p=attr(),n=attr()
 const uv=new T.BufferAttribute(new Float32Array(count*sides*2),2).setUsage(T.DynamicDrawUsage)
 for(let i=0;i<count;i++)for(let j=0;j<sides;j++)uv.setXY(i*sides+j,i/(count-1),j/sides)
 g.setAttribute('uv',uv)
 for(let j=0;j<sides;j++){
  const a=2*Math.PI*j/sides
  circle.push([Math.cos(a),Math.sin(a)])
  for(let i=0;i<count-1;i++){
   const k=i*sides+j,l=i*sides+(j+1)%sides
   indices.push(k,l,k+sides,l,l+sides,k+sides)
  }
 }
 for(let j=1;j<sides-1;j++){
  const k=(count-1)*sides
  indices.push(0,j+1,j,k,k+j,k+j+1)
 }
 g.setAttribute('position',p);g.setAttribute('normal',n);g.setIndex(indices)
 const existing=parent.children.find(o=>o.isMesh&&o.name===name)
 const mesh=existing||new T.Mesh(g,material)
 if(existing){
  // Keep the imported prim path, identity, edits and material binding.
  existing.geometry.dispose()
  existing.geometry=g
 }else parent.add(mesh)
 mesh.name=name;mesh.userData.kind='Mesh';mesh.userData.cable=true
 mesh.userData.diameterMM=radius*2000
 function ring(i,c,u,v){
  for(let j=0;j<sides;j++){
   const [a,b]=circle[j],k=i*sides+j
   const x=u.x*a+v.x*b,y=u.y*a+v.y*b,z=u.z*a+v.z*b
   n.setXYZ(k,x,y,z)
   p.setXYZ(k,c.x+offset*u.x+radius*x,c.y+offset*u.y+radius*y,c.z+offset*u.z+radius*z)
  }
 }
 function finish(){
  p.needsUpdate=n.needsUpdate=true
  g.computeBoundingSphere()
  if(g.boundingBox)g.computeBoundingBox()
 }
 return {mesh,ring,finish}
}

function harness(parent,config,materials){
 const links=config.names.map(name=>parent.children.find(o=>o.name===name))
 if(links.some(o=>!o))return
 const r=config.radius,points=[],pins=[],spans=[]
 // Low-profile cable glands with a shoulder, retaining nut and socket.
 // Keep the original standoff length, even when reducing the tube diameter.
 const base=-config.stand*2.35+.89*r
 const profile=[[0,base],[1.11,base],[1.11,-.80*r],[1.38,-.74*r],[1.38,-.30*r],
  [1.01,-.26*r],[1.01,-.11*r],[1.14,-.07*r],[1.14,.11*r],[1.55,.14*r],
  [1.55,.44*r],[1.29,.50*r],[1.29,.69*r],[.86,.75*r],[0,.75*r]]
 const mount=new T.LatheGeometry(profile.map(([rho,y])=>new T.Vector2(rho*r,y)),10)
 for(const [link,pos,dir,bow,count] of config.mounts){
  const node=links[link],axis=new V(...dir).normalize(),local=new V(...pos)
  const name='Racor_'+(pins.length+1)
  let clip=node.children.find(o=>o.name===name)
  if(!clip){
   clip=new T.Mesh(mount,materials.steel)
   clip.name=name
   clip.position.copy(local).addScaledVector(axis,-.89*r)
   clip.quaternion.setFromUnitVectors(new V(0,1,0),axis)
   node.add(clip)
  }
  clip.userData.kind='Mesh';clip.userData.cableAnchor=true
  const index=points.length
  pins.push({node,local,index,anchor:new V(),previous:new V()})
  points.push({p:new V(),pin:true})
  if(count){
   spans.push({index,count,node,bow:new V(...bow),guide:new V(),bend:new V()})
   for(let j=1;j<count;j++)points.push({p:new V(),old:new V(),rest:new V()})
  }
 }
 const guards=config.guards.map(([link,a,b,radius])=>({
  node:links[link],a:new V(...a),b:new V(...b),origin:new V(),delta:new V(),radius:radius+config.stand
 }))
 // Interpolate the simulated chain at twice its physical resolution.
 // Every old point, including every clip, lies exactly on a rendered ring.
 const count=points.length*2-1,curve=Array.from({length:count},(_,i)=>i%2?new V():points[i/2].p)
 const hoses=[
  hose(parent,'Manguera_protectora',materials.rubber,count,7,r,0),
  hose(parent,'Linea_neumatica',materials.air,count,5,config.air,r+config.air+r*.28)
 ]
 const tangent=new V(),u=new V(),v=new V(),delta=new V(),before=new V(),velocity=new V()
 const dirs=points.map(()=>new V()),previousDir=new V(),spin=new T.Quaternion(),left=new V(),right=new V()
 function draw(){
  // Unit bisectors prevent overshoot when a short wrist run meets a long span.
  for(let i=0;i<points.length;i++){
   const c=points[i].p
   left.subVectors(c,points[i-1]?.p||c).normalize()
   right.subVectors(points[i+1]?.p||c,c).normalize()
   dirs[i].addVectors(left,right).normalize()
   if(!dirs[i].lengthSq())dirs[i].copy(up)
  }
  for(let i=0;i<points.length-1;i++){
   const a=points[i].p,b=points[i+1].p,k=a.distanceTo(b)*.145
   curve[i*2+1].lerpVectors(a,b,.5).addScaledVector(dirs[i],k).addScaledVector(dirs[i+1],-k)
  }
  u.set(0,1,0).applyQuaternion(links[0].quaternion)
  for(let i=0;i<curve.length;i++){
   const c=curve[i]
   if(i%2)tangent.subVectors(curve[i+1],curve[i-1]).normalize()
   else tangent.copy(dirs[i/2])
   if(!tangent.lengthSq())tangent.copy(up)
   if(i)u.applyQuaternion(spin.setFromUnitVectors(previousDir,tangent))
   v.crossVectors(tangent,u)
   if(v.lengthSq()<1e-8)v.set(Math.abs(tangent.x)>.8?0:1,Math.abs(tangent.x)>.8?1:0,0).cross(tangent)
   v.normalize();u.crossVectors(v,tangent)
   previousDir.copy(tangent)
   for(const h of hoses)h.ring(i,c,u,v)
  }
  for(const h of hoses)h.finish()
 }
 function repel(p){
  for(const g of guards){
   delta.subVectors(p,g.origin)
   const t=Math.max(0,Math.min(1,delta.dot(g.delta)*g.invLen2))
   delta.addScaledVector(g.delta,-t)
   const d2=delta.lengthSq()
   if(d2<g.radius*g.radius&&d2>1e-14)p.addScaledVector(delta,g.radius/Math.sqrt(d2)-1)
  }
 }
 // Verlet particles with a bend-memory spring. Sliding through the guides
 // allows a short service loop to pay out as adjacent axes rotate.
 function integrate(dt,fraction,reset){
  for(const pin of pins)points[pin.index].p.lerpVectors(pin.previous,pin.anchor,fraction)
  for(const s of spans){
   const {index,count,bend,guide}=s,a=points[index].p,b=points[index+count].p
   const chord=delta.subVectors(b,a).length()
   // Remove longitudinal bow as an axis swings parallel to the guide.
   // A purely longitudinal control point would fold the tube onto itself.
   delta.normalize()
   bend.copy(guide).addScaledVector(delta,-guide.dot(delta))
   const slack=bend.length()
   s.length=Math.hypot(chord,2*slack)/count
   for(let j=1;j<count;j++){
    const t=j/count,{p,old,rest}=points[index+j]
    rest.lerpVectors(a,b,t).addScaledVector(bend,4*t*(1-t))
    if(reset){p.copy(rest);old.copy(p);continue}
    before.copy(p)
    velocity.subVectors(p,old).multiplyScalar(Math.exp(-12*dt))
    p.add(velocity).lerp(rest,Math.min(.4,dt*dt*810))
    p.z-=9.81*dt*dt
    old.copy(before)
   }
  }
  for(let pass=0;pass<5;pass++){
   for(const {index,count,length} of spans){
    for(let k=0;k<count;k++){
     const i=index+(pass%2?count-1-k:k),a=points[i],b=points[i+1]
     delta.subVectors(b.p,a.p)
     const d=delta.length()
     if(d<1e-8)continue
     delta.multiplyScalar((1-length/d)*((a.pin||b.pin) ? .92 : .46))
     if(!a.pin)a.p.add(delta)
     if(!b.pin)b.p.sub(delta)
    }
   }
   if(pass===1||pass===4)for(const {p,pin} of points)if(!pin)repel(p)
  }
 }
 let idle=1
 function step(dt=0,reset=false){
  if(links.some(link=>link.parent!==parent))return false
  let change=0
  for(const pin of pins){
   pin.previous.copy(pin.anchor)
   pin.anchor.copy(pin.local).multiply(pin.node.scale).applyQuaternion(pin.node.quaternion).add(pin.node.position)
   change=Math.max(change,pin.anchor.distanceToSquared(pin.previous))
  }
  const moving=change>1e-14
  if(!reset&&!moving&&(!Number.isFinite(dt)||dt<=0||idle>=.8))return false
  // Seek, discontinuous IK change or pause: place directly at equilibrium.
  reset=reset||change>.36||!Number.isFinite(dt)||dt<=0||dt>.25
  for(const s of spans)s.guide.copy(s.bow).applyQuaternion(s.node.quaternion)
  for(const g of guards){
   g.origin.copy(g.a).applyQuaternion(g.node.quaternion).add(g.node.position)
   g.delta.subVectors(g.b,g.a).applyQuaternion(g.node.quaternion)
   g.invLen2=1/g.delta.lengthSq()
  }
  if(reset){
   integrate(0,1,true)
   for(const q of points)if(!q.pin)q.old.copy(q.p)
   for(let k=0;k<8;k++)integrate(1/90,1,false)
   for(const q of points)if(!q.pin)q.old.copy(q.p)
  }else{
   const n=Math.min(16,Math.ceil(dt*90))
   for(let j=1;j<=n;j++)integrate(dt/n,j/n,false)
  }
  idle=reset?1:moving?0:idle+dt
  draw()
  return true
 }
 return {step,meshes:hoses.map(h=>h.mesh)}
}

// Fine braided jacket in a mipmapped height field, avoiding extra triangles.
function braid(){
 const size=64,pixels=new Uint8Array(size*size*4)
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const a=Math.PI*2*x/size,b=Math.PI*2*y/size
  const shade=115+48*Math.cos(a*4+b*2)+42*Math.cos(a*4-b*2)
  pixels.set([shade,shade,shade,255],(y*size+x)*4)
 }
 const map=new T.DataTexture(pixels,size,size)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.repeat.set(78,3)
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}
export function installCables(root,{reuse=false}={}){
 const materials={
  rubber:new T.MeshStandardMaterial({name:'Poliuretano_grafito',color:0x272d36,roughness:.45,bumpMap:braid(),bumpScale:.0018}),
  air:new T.MeshStandardMaterial({name:'Neumatica_azul',color:0x1682ac,roughness:.30}),
  steel:new T.MeshStandardMaterial({name:'Racores_acero',color:0x95a3b2,metalness:.68,roughness:.32})
 }
 const packs=[]
 root.traverse(o=>{
  if(reuse&&!o.children.some(c=>c.isMesh&&c.name==='Manguera_protectora'))return
  const config=o.children.some(c=>c.name==='J1_link')?fanuc:o.children.some(c=>c.name==='L1')?syncro:null
  if(!config)return
  const pack=harness(o,config,materials)
  if(pack)packs.push(pack)
 })
 function reset(){for(const pack of packs)pack.step(0,true)}
 function step(dt){
  let changed=false
  for(const pack of packs)if(pack.step(dt))changed=true
  return changed
 }
 reset()
 return {meshes:packs.flatMap(p=>p.meshes),reset,step}
}
