import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {buildPlant} from '../../../src/factory/factory.js'
const doc=buildPlant(readFileSync('assets/plant/plant.bin'))
assert.equal(doc.liquid.meshes.length,21)
const [surface,side,drops]=doc.tank.meshes
let max=0,peak=0,highest=0,maxError=0
const snap=o=>o.geometry.attributes.position.array.slice()
const start=[surface,side,drops].map(snap)
for(let i=0;i<960;i++){
 const f=i/4
 doc.liquid.setFrame(f)
 const s=doc.tank.at(f)
 assert.ok(s.crest<481&&s.trough>0)
 max=Math.max(s.droplets,max)
 peak=Math.max(peak,s.sprayML)
 const pos=drops.geometry.attributes.position
 for(let j=0;j<pos.count;j++){
  highest=Math.max(highest,pos.getZ(j))
  assert.ok(Math.hypot(pos.getX(j),pos.getY(j))<.23601)
  assert.ok(pos.getZ(j)>=.062&&pos.getZ(j)<.543)
 }
 // Integrate the actual rendered triangles including displaced water in flight.
 const p=surface.geometry.attributes.position,ix=surface.geometry.index.array
 let vol=s.sprayML/1e6
 for(let j=0;j<ix.length;j+=3){
  const a=ix[j],b=ix[j+1],c=ix[j+2]
  const twiceArea=(p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-(p.getY(b)-p.getY(a))*(p.getX(c)-p.getX(a))
  assert.ok(twiceArea>0)
  vol+=twiceArea*(p.getZ(a)+p.getZ(b)+p.getZ(c)-3*.062)/6
 }
 maxError=Math.max(maxError,Math.abs(vol*1000-62))
 assert.ok(Math.abs(s.integratedLitres-62)<1e-8)
}
assert.ok(max>5&&peak>1&&highest>.51&&maxError<.00001)
doc.liquid.setFrame(240)
assert.deepEqual([surface,side,drops].map(snap),start)
doc.liquid.setFrame(24)
assert.ok(doc.line.at(24).drops>0&&doc.line.at(24).bubbles>0)
console.log('MiR · 960 samples · peak',max,'drops ·',peak.toFixed(2),'mL airborne · volume error',maxError.toFixed(7),'L')
