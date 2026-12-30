import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Dimensions in the existing J6 frame. Both heads end on the same suction
// plane and stay within the original 320 × 254 mm cross section.
export const vacuumReach=.383

// The factory batches these primitives along with the rest of the plant.
// The preview uses the same dimensions, with its own disposable materials.
export function drawVacuum(id,box,cyl){
 if(id!=='pad4'&&id!=='pad6')throw RangeError('Unknown vacuum head')
 cyl('steel',.22,0,0,.052,.10,'x')
 box('dark',.282,0,0,.032,.31,.234)
 if(id==='pad4'){
  for(const a of [-1,1])for(const b of [-1,1]){
   cyl('steel',.323,.12*a,.087*b,.016,.06,'x',12)
   cyl('rubber',.366,.12*a,.087*b,.04,.034,'x',12,.48)
  }
  return
 }

 // Two vacuum rails with three spring-compensated bellows each. The
 // nominal pose shows the uncompressed lips level with the original TCP.
 cyl('dark',.247,0,0,.063,.012,'x',24)
 cyl('orange',.258,0,0,.059,.009,'x',24)
 for(const sign of [-1,1]){
  const z=sign*.087
  box('steel',.302,0,z,.011,.30,.043)
  box('orange',.282,0,sign*.118,.018,.278,.003)
  for(const y of [-.12,0,.12]){
   cyl('dark',.312,y,z,.023,.011,'x',6)
   cyl('steel',.329,y,z,.012,.026,'x',18)
   for(let j=0;j<4;j++)cyl('orange',.32+j*.005,y,z,.016,.0024,'x',16)
   cyl('steel',.34,y,z,.019,.006,'x',16)
   cyl('rubber',.348,y,z,.019,.012,'x',24,1.8)
   cyl('rubber',.357,y,z,.034,.006,'x',24,.66)
   cyl('rubber',.363,y,z,.022,.006,'x',24,.040/.022)
   cyl('rubber',.369,y,z,.04,.006,'x',24,.65)
   cyl('rubber',.376,y,z,.026,.008,'x',24,.038/.026)
   cyl('orange',.3815,y,z,.038,.003,'x',24)
  }
  for(const y of [-.137,.137]){
   cyl('steel',.264,y,z,.009,.006,'x',12)
   cyl('dark',.2605,y,z,.004,.0015,'x',6)
  }
 }
}

export function applyVacuum(robot,id='pad4'){
 if(id!=='pad4'&&id!=='pad6'&&id!=='empty')return false
 const wrist=robot?.getObjectByName('J6_link')
 const four=wrist?.children.find(o=>o.name==='Pad4')
 const six=wrist?.children.find(o=>o.name==='Pad6')
 if(!four||!six)return false
 four.visible=id==='pad4'
 six.visible=id==='pad6'
 return true
}

const finishes={
 steel:[0xa6b5c3,.78,.31],dark:[0x293846,.51,.35],
 rubber:[0x1b2431,.12,.64],orange:[0xf68717,.25,.33]
}
export function previewVacuum(id='pad4'){
 const root=new T.Group(),parts=new Map()
 function put(key,g,x,y,z){
  // (x,y,z) in J6 becomes (z,y,reach-x) in the catalog.
  g.translate(x,y,z).rotateY(Math.PI/2).translate(0,0,vacuumReach)
  if(!parts.has(key))parts.set(key,[])
  parts.get(key).push(g)
 }
 drawVacuum(id,
  (key,x,y,z,w,d,h)=>put(key,new T.BoxGeometry(w,d,h),x,y,z),
  (key,x,y,z,r,h,axis,sides=20,ratio=1)=>put(key,new T.CylinderGeometry(r*ratio,r,h,sides).rotateZ(-Math.PI/2),x,y,z))
 root.name=id==='pad4'?'Pad4':'Pad6'
 for(const [key,pieces] of parts){
  const [color,metalness,roughness]=finishes[key]
  const material=new T.MeshStandardMaterial({name:key,color,metalness,roughness})
  const mesh=new T.Mesh(mergeGeometries(pieces),material)
  mesh.name='Geo_'+key;mesh.receiveShadow=mesh.castShadow=true
  root.add(mesh)
  for(const g of pieces)g.dispose()
 }
 return root
}
