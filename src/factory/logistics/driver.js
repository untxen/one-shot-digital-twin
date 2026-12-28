import {animateStackerWheels,truckHitch} from './driver-kinematics.js'

// The simplified AGIBOT export batches geometry by paint. Recover its wheel
// and knuckle shells using welded components rather than clipping the body.
function separateWheels(item){
 const rubber=item.result.find(p=>p.color==='tire')
 const {vertices:v,triangles:t}=rubber
 const index=new Map(),parent=[]
 const find=a=>parent[a]===a?a:parent[a]=find(parent[a])
 for(let i=0;i<v.length;i+=3){
  const key=v.slice(i,i+3).join()
  if(!index.has(key))index.set(key,i/3)
  parent.push(index.get(key))
 }
 for(let i=0;i<t.length;i+=3){
  parent[find(t[i])]=find(t[i+1])
  parent[find(t[i+1])]=find(t[i+2])
 }
 const parts=new Map(),mounts=[]
 for(let i=0;i<t.length;i+=3){
  const k=find(t[i])
  if(!parts.has(k))parts.set(k,[])
  parts.get(k).push(t[i],t[i+1],t[i+2])
 }
 for(const x of [.23,-.23])for(const y of [.218,-.218]){
  const id='G2_'+(x>0?'D':'T')+(y>0?'I':'D')
  const spec={id,x,y,z:.03,radius:.07082,axis:'y',steer:true}
  const origin=[x,y,spec.z].map(a=>Math.round(a*1e5))
  for(const [k,ids] of parts){
   if(!ids.every(i=>Math.abs(v[3*i]-origin[0])<7200&&Math.abs(v[3*i+1]-origin[1])<6300&&v[3*i+2]<=16801))continue
   const wheel=ids.some(i=>v[3*i+2]<0)
   const remap=new Map(),vertices=[],triangles=[]
   for(const i of ids){
    if(!remap.has(i)){
     remap.set(i,remap.size)
     for(let j=0;j<3;j++){
      const n=v[3*i+j]
      // The base closes the sockets at 147 mm (front) and 131.5 mm (rear). End
      // the inserted bearing here instead of drawing two solid caps.
      vertices.push((!wheel&&j===2?Math.min(n,x>0?13550:12000):n)-origin[j])
     }
    }
    triangles.push(remap.get(i))
   }
   spec[wheel?'tire':'yoke']={vertices,triangles,color:'tire'}
   parts.delete(k)
  }
  if(!spec.tire||!spec.yoke)throw Error('Falta el módulo de dirección de '+id)
  mounts.push(spec)
 }
 const fixed={color:rubber.color,triangles:[],vertices:[]},remap=new Map()
 for(const ids of parts.values()){
  // The textured A01 tiller differs slightly from the proxy used for the
  // original IK solve. Open just the pad tips by 0.31–1.49 mm, preserving
  // the hinges and leaving <0.5 mm of contact clearance at the two grips.
  const xs=ids.map(i=>v[3*i]),min=Math.min(...xs)
  let spread=0
  if(Math.max(...xs)>48000&&ids.every(i=>v[3*i+2]>=102900&&v[3*i+2]<=109000)){
   const y=Math.min(...ids.map(i=>v[3*i+1]))
   spread=y>34000?31:y>28000?-149:y>7500?111:-52
  }
  for(const i of ids){
   if(!remap.has(i)){
    remap.set(i,remap.size)
    const x=v[3*i]
    fixed.vertices.push(x,v[3*i+1]+spread*Math.min(1,(x-min)/900),v[3*i+2])
   }
   fixed.triangles.push(remap.get(i))
  }
 }
 return {body:{result:item.result.map(p=>p===rubber?fixed:p)},mounts}
}

function moduleWheel(api,parent,spec){
 const {cell,own,parts,box,cyl}=api
 const {id,x,y,z,radius,axis,steer,tire,yoke}=spec
 const pivot=cell((steer?'Direccion_':'Eje_')+id,x,y,z,parent)
 pivot.userData.wheel={radius,axis,steer,z}
 own(pivot)
 if(yoke)parts(id+'_yoke',{result:[yoke]})
 const wheel=cell('Rodadura_'+id,0,0,0,pivot)
 wheel.userData.rolling=true
 own(wheel)
 parts(id+'_tire',{result:Array.isArray(tire)?tire:[tire]})
 // Sidewall witness marks make the wheel rotation legible even when the
 // tyre texture is nearly uniform. They do not change the rolling radius.
 if(axis==='y'){
  const s=Math.sign(y)
  cyl('steel',0,s*.0369,0,.022,.001,'y',16)
  box('orange',0,s*.0371,-.048,.008,.0014,.024)
 }else{
  const s=Math.sign(x),side=steer?.0391:.0485
  box('label',s*side,0,-radius*.68,.001,.006,radius*.33)
 }
 own(parent)
}

// Both the fork truck and the G2 are independent siblings. The G2's four
// steered modules drive its trajectory. The tiller constraint moves the A01.
export function buildDriver(api,vehicle,keys){
 const {own,cell,library,parts,collider,shadow,animate}=api
 const robot=library.omnipicker
 if(!robot)return
 const driver=cell('AGIBOT_G2_OmniPicker',0,0,0,vehicle.parent)
 driver.userData.provenance={url:robot.meta.url,license:robot.meta.license,author:robot.meta.author}
 driver.userData.grip={...truckHitch,target:vehicle.name,mode:'rigid'}
 own(driver)
 const {body,mounts}=separateWheels(robot)
 parts('omnipicker',body)
 shadow(0,0,-.040822,1.08,.91)
 collider(driver,'kinematic',163.545,'box',[.378,.318,.188],[.004,0,.147])
 for(const spec of mounts)moduleWheel(api,driver,spec)
 animate(driver,keys)
 animateStackerWheels(driver,true)
 own(vehicle)
 return driver
}

export function stackerWheels(api,vehicle,model){
 // Retain original NVIDIA hubs, tread and their UVs. Align the two load
 // wheels with the same physical axle after the straddle conversion.
 for(const [id,x,y,radius,indices,cy,cz] of [
  ['AP_DI',-.70186,-.574,.04270,[4,3],-.571335,.043405],
  ['AP_DD', .70709,-.574,.04232,[7,8],-.574470,.043040],
  ['AP_TI',-.22016, .60633,.07790,[10],.60633,.08325],
  ['AP_TD', .24400, .74227,.07838,[16],.742265,.08325]
 ]){
  const steer=indices.length===1
  const origin=[steer?x:x-Math.sign(x)*.5,cy,cz]
  const tire=indices.map(index=>{
   const p=model.result[index]
   const vertices=p.vertices.map((n,j)=>n-origin[j%3]*1e5)
   // Fit the simplified outer surface to a circle concentric with the hub.
   for(let j=0;j<vertices.length;j+=3){
    const r=Math.hypot(vertices[j+1],vertices[j+2])
    if(r>radius*96500){vertices[j+1]*=radius*1e5/r;vertices[j+2]*=radius*1e5/r}
   }
   return {...p,vertices}
  })
  moduleWheel(api,vehicle,{id,x,y,z:radius,radius,axis:'x',steer,tire})
 }
 animateStackerWheels(vehicle,true)
}
