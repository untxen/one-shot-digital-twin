import {readFileSync} from 'node:fs'
import {buildPlant} from '../../../src/factory/factory.js'
import {duty,caseSpeed} from '../../../src/factory/logistics/rollers.js'
import {applyAt} from '../../../src/scene/animation.js'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
const {root}=buildPlant(readFileSync('assets/plant/plant.bin'))
const belt=root.getObjectByName('Cinta_paquetes')
const modules=belt.children.filter(o=>o.name.startsWith('SimReady_A05_01_CV'))
assert.equal(modules.length,3)
const packages=[]
root.traverse(o=>{if(/^Paquete_R0[23]_/.test(o.name))packages.push(o)})
assert.equal(packages.length,8)
let n=0,probes=0
for(const m of modules){
 const center=m.getWorldPosition(new Vector3()).x
 const periods=duty(center-6.22/6,center+6.22/6,belt.userData.arrivals)
 assert.ok(m.userData.provenance.url.endsWith('sm_warehouse_conveyorBelt_a05_01.usda'))
 const shafts=m.children.filter(o=>o.name.startsWith('Rodillo_'))
 assert.equal(shafts.length,29)
 for(const shaft of shafts){
  const geom=shaft.getObjectByName('Geo_brushed').geometry
  const p=geom.getAttribute('position')
  assert.equal(geom.index.count/3,400)
  const r=-shaft.position.z
  assert.ok(Math.abs(r-.03)<.0005)
  let count=0
  for(let i=0;i<p.count;i++){
   const radius=Math.hypot(p.getX(i),p.getZ(i))
   assert.ok(radius<=r+.00001)
   if(Math.abs(radius-r)<.00001)count++
  }
  assert.ok(count>=60)
  for(const [a,b] of periods){
   const f=(a+b)*.5
   applyAt(shaft,f);const q=shaft.quaternion.clone()
   applyAt(shaft,f+.3)
   const theta=q.angleTo(shaft.quaternion)
   assert.ok(Math.abs(theta*r-.3*caseSpeed)<1e-6)
   probes++
  }
  applyAt(shaft,640)
  const q=shaft.quaternion.clone()
  applyAt(shaft,710)
  assert.ok(q.angleTo(shaft.quaternion)<1e-6)
  assert.ok(Math.abs(shaft.getWorldPosition(new Vector3()).z+r-1.029)<1e-6)
  n++
 }
 for(const box of packages)for(let f=1;f<1200;f++){
  const a=box.userData.keys[Math.floor(f/2)],b=box.userData.keys[Math.floor(f/2)+1]
  if(a.s[0]<.5||Math.abs(a.p[1])>.001||Math.abs(a.p[2]-1.348)>.0001||Math.abs(b.p[0]-a.p[0]-caseSpeed*2)>1e-5)continue
  if(Math.abs(center-a.p[0])<6.22/6+.274-caseSpeed)assert.ok(periods.some(([s,e])=>s<=f&&f<=e))
 }
 assert.ok(Math.abs(new Box3().setFromObject(m,true).min.z)<.001)
}
console.log('NVIDIA A05_01 ·',n,'circular rollers ·',probes,'zone drives synchronized to case speed · idle zones stationary')
