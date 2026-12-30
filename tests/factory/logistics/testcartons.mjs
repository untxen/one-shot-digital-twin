import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Matrix4,Vector3} from 'three'
import {unzlibSync,strFromU8} from 'fflate'
import {buildPlant} from '../../../src/factory/factory.js'
import {cartonPlacement} from '../../../src/factory/logistics/carton-placement.js'
import {warehouseOperator} from '../../../src/factory/logistics/operator-warehouse.js'
import {generate} from '../../../src/openusd/write.js'

const bin=readFileSync('assets/plant/plant.bin')
const doc=buildPlant(bin),get=name=>doc.root.getObjectByName(name)
const parcel=JSON.parse(strFromU8(unzlibSync(bin))).parcel
const tape=parcel.result.find(r=>r.color==='tape').vertices
const pos=(o,material)=>o.getObjectByName('Geo_'+material).geometry.attributes.position
const signs=[-1,1]
const near=(a,b,tol=2e-6)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b)
let moved=0,leading=0

// Independently check the support and separating planes of each real load.
// The width of the original rack carton exceeds the pallet width by 21 mm.
function check(load,i,j,k,layers,w,d){
 const options=[load,i,j,k,layers,w,d]
 const p=cartonPlacement(...options)
 assert.deepEqual(cartonPlacement(...options),p)
 const {dx,dy,yaw}=p
 const mobile=!j,rack=!i&&j,x=i*.286+dx,y=j*(rack?.2985:.188)+dy
 const c=Math.cos(yaw),s=Math.sin(yaw)
 if(load==='Expedicion_3'&&i===1&&j===-1&&k===layers-1){
  const below=cartonPlacement(load,i,j,k-1,layers,w,d)
  const f=Math.cos(below.yaw),g=Math.sin(below.yaw)
  const ax=dx-below.dx,ay=dy-below.dy
  // The center projects onto the supporting surface with a positive margin.
  assert.ok(Math.abs(f*ax+g*ay)<w/2-.025&&Math.abs(f*ay-g*ax)<d/2-.025)
  const hx=w*c/2+(d/2+.003)*s,hy=w*s/2+(d/2+.003)*c
  assert.ok(x-hx>.002&&y+hy<-.002)
  assert.ok(y-hy<-.51&&y-hy>-.57&&x+hx<.67)
  assert.ok(yaw>.19&&yaw<.22)
  moved++
  return p
 }
 assert.ok(Math.abs(yaw)<.049)
 const below=k&&cartonPlacement(load,i,j,k-1,layers,w,d)
 for(const a of signs)for(const b of signs){
  const u=(w/2+(mobile?.002:0))*a,v=(d/2+.003)*b
  const X=x+c*u-s*v,Y=y+s*u+c*v
  assert.ok(Math.abs(X)<(mobile?.379:rack?.430:.598))
  assert.ok(Math.abs(Y)<(mobile?.261:rack?.598:.398))
  if(i)assert.ok(X*i>.00199)
  if(j)assert.ok(Y*j>.00199)
  if(below){
   // The middle 76% of each edge stays over the supporting carton, even
   // for the turned, forward-lying box on the top tier.
   const m=dx-below.dx+.76*(X-x),n=dy-below.dy+.76*(Y-y)
   const f=Math.cos(below.yaw),g=Math.sin(below.yaw)
   assert.ok(Math.abs(f*m+g*n)<w/2&&Math.abs(f*n-g*m)<d/2)
  }
 }
 if(Math.abs(yaw)>.035&&dy<-.01)leading++
 moved++
 return p
}

// Follow every vertex of the tape through its carton offset and then
// through the rack pallet's transform. This catches misordered rotations,
// missed batches and offsets accidentally applied to the calibrated R03.
function inspect(o){
 const out=pos(o,'tape')
 let cursor=0
 return {
  box(p,x,y,z,w,d,h,frame){
   const {dx,dy,yaw}=p
   const m=new Matrix4().makeRotationZ(yaw).setPosition(x+dx,y+dy,z)
   if(frame)m.premultiply(frame)
   const scale=[w,d,h].map((v,n)=>v*1e-5/parcel.size[n])
   for(let q=0;q<tape.length;q+=3){
    const v=new Vector3().fromArray(tape,q).multiply(new Vector3(...scale)).applyMatrix4(m)
    near(v.distanceTo(new Vector3().fromBufferAttribute(out,cursor++)),0)
   }
  },
  done(){assert.equal(cursor,out.count)}
 }
}
const rack=inspect(get('Cargas_del_rack'))
for(let y=0;y<3;y++)for(let x=0;x<3;x++)for(const a of signs){
 const pallet=get('A07_'+x+'_'+y+'_'+(a+1))
 if(x===2&&y===1){assert.ok(!pallet);continue}
 pallet.updateMatrix()
 const layers=y===1?4:(x+y)%3===1?2:3
 for(let k=0;k<layers;k++)for(const j of signs){
  const p=check('rack/'+x+'/'+y+'/'+a,0,j,k,layers,.819,.556)
  rack.box(p,0,j*.2985,.1404+.39*k,.819,.556,.388,pallet.matrix)
 }
}
rack.done()
for(const [load,n] of Object.entries({Expedicion_1:4,Expedicion_2:3,Expedicion_3:4,Vacios_01:2})){
 const cases=inspect(get(load))
 for(const i of signs)for(const j of signs)for(let k=0;k<n;k++){
  cases.box(check(load,i,j,k,n,.548,.357),i*.286,j*.188,.144+k*.321,.548,.357,.319)
 }
 cases.done()
}
for(const load of ['Carga_R02','Carga_R03']){
 const columns=get(load).children.filter(o=>o.name.startsWith('Columna_'))
 assert.equal(columns.length,3)
 for(const col of columns){
  const i=Math.sign(col.position.x),j=Math.sign(col.position.y)
  const cases=inspect(col)
  for(let k=0;k<3;k++){
   const p=load==='Carga_R03'?{dx:0,dy:0,yaw:0}:check(load,i,j,k,3,.548,.357)
   cases.box(p,0,0,k*.321,.548,.357,.319)
  }
  cases.done()
 }
}
const mobile=inspect(get('Carga_MiR'))
for(let k=0;k<2;k++)mobile.box(check('Carga_MiR',0,0,k,2,.63,.422),0,0,.023+k*.281,.63,.422,.273)
mobile.done()
assert.equal(moved,159)
assert.ok(leading>=4)

// The independently reprinted W07 ink has to sit on every moved sheet.
const job=await warehouseOperator(doc)
for(const name of ['Expedicion_2','Expedicion_8']){
 const ink=pos(get(name),'ink'),seen=new Set()
 for(let n=0;n<ink.count;n++){
  const v=new Vector3().fromBufferAttribute(ink,n)
  const i=Math.sign(v.x),j=Math.sign(v.y),k=Math.floor((v.z-.144)/.321)
  const {dx,dy,yaw}=cartonPlacement('Expedicion_2',i,j,k,3,.548,.357)
  const x=v.x-i*.286-dx,y=v.y-j*.188-dy
  near(y*Math.cos(yaw)-x*Math.sin(yaw),-.18057)
  assert.ok(Math.abs(x*Math.cos(yaw)+y*Math.sin(yaw)-.091)<.056)
  seen.add([i,j,k].join())
 }
 assert.equal(seen.size,12)
}
job.release()
const root=doc.root.clone(false),sample=get('Expedicion_1').getObjectByName('Geo_tape')
root.add(sample.clone())
const usd=generate({root,axis:'Z',start:0,end:1,unit:1,fps:24,gravity:9.81})
const points=usd.match(/point3f\[\] points = \[([^\]]+)\]/)[1].replace(/[()]/g,'').split(',').map(Number)
const original=sample.geometry.attributes.position.array
assert.equal(points.length,original.length)
points.forEach((value,i)=>near(value,original[i],1e-7))
console.log('Cartons ·',moved,'individual placements, 9 fixed R03 cartons, W07 labels, support, clearance and USD points OK')
