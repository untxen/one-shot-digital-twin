import assert from 'node:assert/strict'
import {solveTank} from '../../../src/physics/fluids/wave-tank.js'
import {tankRoute} from '../../../src/physics/experiments.js'

const radius=.236,area=Math.PI*radius**2,depth=.062/area
const near=(x,y,e)=>assert.ok(Number.isFinite(x)&&Math.abs(x-y)<e,String(x)+' ≠ '+y)
const start=performance.now(),wave=solveTank(tankRoute)
const runtime=performance.now()-start
const {sample,at}=wave
const rest=solveTank(()=>({x:0,y:0}))
const cruise=solveTank(f=>({x:.04*f,y:1}))
assert.equal(rest.at(130).rise,0)
near(rest.sample(130,.1,.125),depth,1e-7)
near(cruise.at(157).speed,.96,1e-6)
assert.equal(cruise.at(220).rise,0)
near(at(0).frequency,1.387,.01)

// A brief acceleration changes the water at the wall before its wave reaches
// the core. The wave then returns with opposite sign, dissipating over time.
const jolt=f=>({x:.01*Math.max(f-24,0),y:0})
const impulse=solveTank(jolt)
assert.ok(impulse.sample(25,.23,0)<depth-.02)
near(impulse.sample(25,.02,0),depth,.0001)
assert.ok(impulse.sample(29,.02,0)<depth-.01)
assert.ok(impulse.sample(35,.23,0)>depth+.02)
assert.ok(impulse.at(220).rise<.2)
// Rotating the vessel coordinates changes the reported axis, not the motion.
const side=solveTank(f=>({...jolt(f),yaw:Math.PI/2}))
near(impulse.sample(26,.18,0),side.sample(26,0,-.18),1e-7)
near(impulse.at(26).dx,-side.at(26).dy,.002)

assert.ok(at(15).dx< -40&&at(80).dy< -85&&at(100).dx>50)
assert.ok(at(80).crest>450&&at(80).trough<260)
assert.deepEqual(at(0),at(240))
near(sample(76.5,.1,-.12),sample(1036.5,.1,-.12),1e-8)
near(sample(80,radius,0),sample(80,radius+.02,0),1e-8)
let maxError=0,min=Infinity,max=0
let worstJump=0,worstSlope=0,worstKink=0,brakingJump=0,brakingAngle=0
const tau=2*Math.PI
const polar=(f,r,j,n=60)=>sample(f,r*Math.cos(tau*j/n),r*Math.sin(tau*j/n))
for(let f=0;f<=240;f++){
 const state=at(f)
 maxError=Math.max(maxError,Math.abs(wave.volume(f)-62))
 min=Math.min(min,state.trough);max=Math.max(max,state.crest)
 assert.equal(state.litres,62)
 // Sample the surface on the same polar layout as the tank mesh. During
 // braking the previous solution produced an unphysical 120 mm wall step.
 for(let j=0;j<60;j++){
  const before=polar(f,radius,j),after=polar(f+1,radius,j)
  const half=polar(f+.5,radius,j),delta=.0001
  assert.ok(half>=Math.min(before,after)-1e-10&&half<=Math.max(before,after)+1e-10)
  const left=(before-polar(f-delta,radius,j))/delta
  const right=(polar(f+delta,radius,j)-before)/delta
  near(left,right,.00002)
  for(let m=1;m<=12;m++){
   const r=radius*m/12,z=polar(f,r,j)
   const angular=z-polar(f,r,j+1),radial=z-polar(f,r-radius/12,j)
   const jump=Math.max(Math.abs(angular),Math.abs(radial))
   const slope=Math.max(Math.abs(angular)*60/(tau*r),Math.abs(radial)*12/radius)
   worstJump=Math.max(worstJump,jump)
   worstSlope=Math.max(worstSlope,slope)
   worstKink=Math.max(worstKink,Math.abs(angular+z-polar(f,r,j-1)))
   if(f%120===99){
    if(m===12)brakingJump=Math.max(brakingJump,Math.abs(angular))
    brakingAngle=Math.max(brakingAngle,Math.atan(slope)*360/tau)
   }
  }
 }
}
assert.ok(maxError<1e-9)
assert.ok(min>0&&max<481)
assert.ok(worstJump<.032&&worstSlope<1.35&&worstKink<.02)
assert.ok(brakingJump<.012&&brakingAngle<32)
// At one-degree spacing inspect the true circular boundary, including the
// junction of the periodic motion. Check acceleration and reflected waves.
for(const f of [0,76,80,89,99,108,239.9]){
 for(let j=0;j<360;j++){
  const h=polar(f,radius,j,360)
  assert.ok(Math.abs(h-polar(f,radius,j+1,360))<.006)
  assert.ok(h>0&&h<.481)
 }
}
// Independent polar quadrature of the rendered height field includes
// interpolation and the staircase approximation of the cylindrical wall.
for(const f of [15,30,76,80,85,91.5,108,119,155,205]){
 let sum=0
 for(let i=0;i<42;i++){
  const r=radius*Math.sqrt((i+.5)/42)
  for(let j=0;j<120;j++){
   const a=(j+.5)/120*2*Math.PI
   sum+=sample(f,r*Math.cos(a),r*Math.sin(a))
  }
 }
 near(1000*area*sum/(42*120),62,.02)
}
const shock=solveTank(f=>({x:.03*Math.sin(f),y:.03*Math.cos(f),yaw:f/3}),{frames:480})
for(let f=0;f<480;f++){
 const value=shock.at(f)
 assert.ok(value.crest<481&&value.trough>0)
 near(shock.volume(f),62,1e-9)
}
console.log('Wave tank · '+wave.cells+' cells across, '+wave.steps+' substeps per frame, 240 frames in '+runtime.toFixed(1)+' ms, '+min+'–'+max+' mm, maximum volume error '+maxError.toExponential(2)+' L')
console.log('Frame 99 · maximum edge increment '+(brakingJump*1000).toFixed(2)+' mm, local angle '+brakingAngle.toFixed(1)+'°. Full cycle peak increment '+(worstJump*1000).toFixed(2)+' mm.')
