import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {buildPlant} from '../../../src/factory/factory.js'
import {drawBillet} from '../../../src/factory/cnc/cnc.js'

const doc=buildPlant(readFileSync(new URL('../../../assets/plant/plant.bin',import.meta.url)))
const {root,at}=doc.cnc
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)
const axes=['Eje_X_Carro','Eje_Y_Mesa','Eje_Z_Cabezal']
function sample(name,t,attr='p'){
 const keys=doc.root.getObjectByName(name).userData.keys
 const i=keys.findIndex(k=>k.frame>=t)
 assert.notEqual(i,-1,name)
 if(!i)return keys[0][attr]
 const a=keys[i-1],b=keys[i],u=(t-a.frame)/(b.frame-a.frame)
 return a[attr].map((v,j)=>v+u*(b[attr][j]-v))
}
const stock='Aluminio_300x160x56'
const left=i=>'Pasada_'+i
const layer=i=>t=>sample(left(i),t,'s')[0]
const passes=new Set()
let moving=0
root.traverse(o=>{
 const keys=o.userData.keys
 if(!keys)return
 moving++
 assert.equal(keys[0].frame,0)
 assert.equal(keys.at(-1).frame,doc.end)
 for(const [i,k] of keys.entries()){
  if(i)assert.ok(k.frame>keys[i-1].frame)
  assert.ok([...k.p,...k.q,...k.s].every(Number.isFinite))
  assert.ok(k.s.every(v=>v>0))
 }
 for(const attr of ['p','s'])keys[0][attr].forEach((v,i)=>near(v,keys.at(-1)[attr][i]))
})
for(let f=0;f<=1200;f++){
 const s=at(f),[x,y,z]=axes.map((name,i)=>sample(name,f)[i])
 near(x*1000,s.x,.51)
 near((-y-.45)*1000,s.y,.51)
 near((z-1.128)*1000,s.z,.051)
 if(s.rpm||s.pass){
  assert.equal(s.door,'Cerrada')
  assert.equal(s.clamp,'Cerrada')
 }
 if(s.door!=='Cerrada'){
  assert.equal(s.rpm,0)
  near(x,.43);near(z,1.76);near(y,-1.14)
 }
 if(s.cutting){
  passes.add(s.pass)
  assert.equal(s.rpm,12000)
  assert.equal(s.feed,8441)
  assert.equal(s.z,s.pass%2?-5.5:-11)
  const [offset,lane]=sample(left(s.pass),f),width=layer(s.pass)(f)*.3
  near(lane*1000,s.y)
  if(width>.00004)near(offset+Math.sign(s.pass%2-.5)*(-width/2-.012),x,.00003)
 }
 const loaded=sample(stock,f,'s')[0]>.5
 assert.equal(loaded,f<675||f>=1005)
 assert.equal(loaded,s.loaded!=='Sin pieza')
 if(!loaded){
  assert.equal(s.clamp,'Abierta')
  assert.equal(s.door,'Abierta')
 }
}
assert.equal(passes.size,6)
for(const i of passes){
 near(layer(i)(0),1)
 near(layer(i)(620),.0001)
 near(layer(i)(1005),1)
}
for(const [f,name] of [[675,'Pieza_fresada_1'],[1004,'Bloque_Al_1']]){
 const seat=sample(stock,f),table=sample(axes[1],f)
 sample(name,f).forEach((v,i)=>near(v,seat[i]+table[i]+root.position.toArray()[i],.0005))
 assert.equal(sample(name,f,'s')[0],1)
}
// Material loss equals three 24 mm through-slots at 11 mm depth.
function volume(finished){
 let total=0
 drawBillet({box:(material,x,y,z,w,d,h)=>{if(material==='aluminum')total+=w*d*h}},finished)
 return total
}
near(volume(false)-volume(true),.3*.024*.011*3)

// Each lane is an independent NVIDIA conveyor. Check the real geometry
// against the two robot hand-off positions, including open finger clearance.
const lanes=[]
for(const [name,part,frame] of [['entrada','Bloque_Al_1',861],['salida','Pieza_fresada_1',779]]){
 const o=doc.root.getObjectByName('Transportador_CNC_'+name)
 assert.equal(o.userData.provenance.author,'NVIDIA')
 assert.match(o.userData.provenance.url,/warehouse_conveyorBelt_a05_01\.usda$/)
 o.updateWorldMatrix(true,true)
 const [x,y,z]=sample(part,frame),deck=z-.028
 const bounds=new Box3().setFromObject(o,true)
 const rollers=new Box3().setFromObject(o.getObjectByName('Geo_steel'),true)
 near(rollers.max.z,deck,1e-5)
 near(bounds.getCenter(new Vector3()).y,y,1e-5)
 assert.ok(rollers.min.x<x-.15&&rollers.max.x>x+3*.37+.15)
 const p=new Vector3()
 for(const mesh of o.children){
  const vertices=mesh.geometry.attributes.position
  for(let i=0;i<vertices.count;i++){
   p.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld)
   if(p.z>deck+.0001)assert.ok(Math.abs(p.y-y)>.13)
  }
 }
 lanes.push(bounds)
}
assert.ok(lanes[1].min.y-lanes[0].max.y>.025)
console.log('CNC OK · 1201 fotogramas,',moving,'elementos móviles, 6 pasadas, 2 transferencias y 2 transportadores SimReady A05 01.')
