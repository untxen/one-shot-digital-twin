import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,BoxGeometry,Group,Mesh,Raycaster,Vector3} from 'three'
import {buildPlant} from '../../../src/factory/factory.js'
import {hall,walkSpace} from '../../../src/visits/walk.js'
import {roomState} from '../../../src/visits/peer-state.js'

const {root}=buildPlant(readFileSync('assets/plant/plant.bin'))
root.updateMatrixWorld(true)
const find=name=>{
 const o=root.getObjectByName(name)
 assert.ok(o,name)
 return o
}
const aisle=find('W07_Almacen'),r4=find('R04_SimReady_S02'),r5=find('R05_SimReady_S02')
const bounds=o=>new Box3().setFromObject(o,true)
for(const rack of [r4,r5]){
 assert.equal(rack.userData.provenance.author,'NVIDIA')
 assert.match(rack.userData.provenance.url,/rack_h3m_s02/)
}
assert.ok(!bounds(find('Estanterias')).intersectsBox(bounds(r4)))
assert.ok(!bounds(r4).intersectsBox(bounds(r5)))
assert.deepEqual(r5.position.toArray(),[17.52,8.56,0])
assert.deepEqual(find('Recepcion_W07').position.toArray(),[18.82,6.37,0])
assert.ok(Math.abs(bounds(find('Recepcion_W07')).max.z-.003)<1e-6)
let tris=0,pallets=0
aisle.traverse(o=>{
 if(o.isMesh)tris+=o.geometry.index.count/3
 if(o.name.startsWith('A07_')){
  pallets++
  assert.ok(o.children.some(mesh=>mesh.geometry.attributes.uv))
 }
})
assert.equal(pallets,8)
assert.ok(tris<50000,'Exceso de triángulos en W07')
const from=(x,y,z,dx,dy,dz,max=45)=>new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz),0,max)
for(const x of [17.02,17.52,18.02])for(const y of [8.24,8.88]){
 const beam=from(x,y,2,0,0,-1).intersectObject(r5,true)[0]
 assert.ok(beam&&Math.abs(beam.point.z-1.822)<1e-5,'Apoyo de travesaño incorrecto')
}
// Probe the full passage of a 1.20 x 0.80 m load from the aisle at both levels.
for(const x of [16.91,17.52,18.13])for(const z of [.02,.75,1.3,1.84,2.4,3.2]){
 assert.equal(from(x,6.7,z,0,1,0,2.27).intersectObject(aisle,true).length,0)
}
const frame=find('Estructura_acero')
for(const software of [false,true]){
 const shell=hall(root,software)
 for(const [x,y] of [[19,6],[19,-8],[17,0]]){
  assert.ok(from(x,y,1.64,0,0,1).intersectObject(shell.getObjectByName('Cerramiento_roof')).length)
  assert.ok(from(x,y,1.64,0,0,-1).intersectObject(software?shell.getObjectByName('Cerramiento_floor'):find('Pavimento'),true).length)
  for(const z of [1.64,4,7.9])for(let i=0;i<36;i++){
   const a=i*Math.PI/18
   assert.ok(from(x,y,z,Math.sin(a),Math.cos(a),0).intersectObjects([shell,frame],true).length,
    'Fachada abierta desde W07 a '+z+' m, '+i*10+'°')
  }
 }
}

const stock=new Group()
stock.userData.rackMotion=true
stock.position.set(17.52,6,.35)
stock.add(new Mesh(new BoxGeometry(.8,1.2,.7)))
root.add(stock)
const nav=walkSpace(root,hall(root))
for(const [x,y] of [[15,0],[-15,0],[20,0],[15.45,8.48],[17.52,6]])assert.equal(nav.clear(x,y),false)
assert.equal(nav.clear(18.82,6.37),true)
stock.position.set(18.82,6.37,.35)
nav.sync()
assert.equal(nav.clear(17.52,6),true)
assert.equal(nav.clear(18.82,6.37),false)

// Leave the parked load on W07 while sweeping the two approaches.
// Sweep the lane from both G2 drop-off positions. The vehicle spans 1.55 m,
// including the outer stabilisers. Adjacent probes overlap by >= 2 cm.
for(const [x0,sign] of [[13.222,1],[12.824,-1]]){
 const y0=sign*5.015
 for(let x=x0-.67;x<16.45;x+=.15)for(const dy of [-.56,-.19,.19,.56])
  assert.ok(nav.clear(x,y0+dy),'Paso ocupado hacia D0'+(sign>0?2:3)+' x='+x+' y='+(y0+dy))
 // The driver walks the outer radius of the 1.07 m turn.
 for(let i=0;i<=60;i++){
  const t=i*Math.PI/120,s=Math.sin(t),c=Math.cos(t)
  const x=16.45+1.07*s,y=y0-1.07*(1-c)
  for(const [u,v] of [[.2445,1.984],[-.1,1.984],[.59,1.984],[-.56,0],[.56,0],[-.56,1.35],[.56,1.35]])
   assert.ok(nav.clear(x-u*s+v*c,y-u*c-v*s),'Giro ocupado en '+x+' / '+y)
 }
}
for(let y=-8.07;y<7.12;y+=.15)for(const dx of [-.56,-.19,.19,.56])
 assert.ok(nav.clear(17.52+dx,y),'Paso ocupado hacia R05 y='+y)

const room=roomState({now:()=>1})
for(const x of [18.82,19.765,-14.765,19.766,-14.766]){
 const expected=x===19.766||x===-14.766?400:200
 assert.equal(room.exchange(2,{x,y:6.37,yaw:25,pitch:-2,wave:1}).status,expected)
}
room.close()
console.log('W07 · 35 × 20 m, R04/R05, apoyos a 1.822 m, pasillos D02/D03, colisiones y visita, '+tris+' triángulos')
