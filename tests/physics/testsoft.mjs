import assert from 'node:assert/strict'
import {createSoftTrial} from '../../src/physics/soft/solver.js'

const params={
 ball:{mode:'ball',height:.65,mass:.45,stiffness:.48,damping:.18},
 bumper:{mode:'bumper',height:.42,mass:2,stiffness:.55,damping:.55}
}
const near=(x,y,tol)=>assert.ok(Math.abs(x-y)<=tol,x+' differs from '+y)

function winding({rest,indices},z){
 for(let i=0;i<indices.length;i+=3){
  const [a,b,c]=indices.subarray(i,i+3).map(v=>3*v)
  const x=rest[b]-rest[a],y=rest[b+1]-rest[a+1],h=rest[b+2]-rest[a+2]
  const u=rest[c]-rest[a],v=rest[c+1]-rest[a+1],w=rest[c+2]-rest[a+2]
  assert.ok((y*w-v*h)*rest[a]+(u*h-x*w)*rest[a+1]+(x*v-y*u)*(rest[a+2]-z)>0,'inward or empty triangle')
 }
}

for(const opt of Object.values(params)){
 const ball=opt.mode==='ball',R=ball?.12:.14,H=ball?.24:.18
 const trial=createSoftTrial(opt),{positions,indices,rest,strain}=trial
 assert.deepEqual(rest,positions)
 assert.equal(strain.length,positions.length/3)
 assert.ok(indices.length>0&&indices.length%3===0)
 winding(trial,ball?opt.height+R:H/2)
 const original=rest.slice(),energy=opt.mass*9.81*opt.height
 let widest=R,lost=0,peak=0,force=0
 for(let frame=1;frame<=360;frame++){
  trial.step(1/120)
  const s=trial.read()
  near(s.time,frame/120,1e-10)
  if(frame<=24){
   near(s.speed,-9.81*s.time,1e-6)
   near(ball?positions[2]:s.ramZ-H,opt.height-4.905*s.time*s.time,.00015)
   assert.equal(s.force,0)
  }
  assert.ok(s.dissipated>=lost&&s.dissipated<=energy)
  assert.ok(s.peakForce>=force&&s.peakForce>=s.force&&s.force>=0)
  assert.ok(s.peakCompression>=peak&&s.peakCompression>=s.compression&&s.compression>=0)
  lost=s.dissipated;peak=s.peakCompression;force=s.peakForce
  for(let i=0;i<positions.length;i+=3){
   widest=Math.max(widest,Math.hypot(positions[i],positions[i+1]))
   assert.ok(positions[i+2]>=-1e-6&&(ball||positions[i+2]<=s.ramZ+1e-6))
   assert.ok(strain[i/3]>=0&&strain[i/3]<=1)
   if(!ball&&rest[i+2]===0)for(let k=i;k<i+3;k++)assert.equal(positions[k],rest[k])
  }
 }
 const end=trial.read()
 assert.equal(end.done,true)
 assert.deepEqual(rest,original)
 assert.ok(widest>R*1.08)
 assert.ok(peak>.18&&peak<.5&&end.compression<peak/2)
 assert.ok(lost>.85*energy&&force>opt.mass*9.81*3)
 near(end.force,opt.mass*9.81,.15)
 assert.equal(end.ramZ===null,ball)
 if(ball)assert.ok(end.rebound>.1&&end.rebound<opt.height)
 trial.step(30)
 assert.deepEqual(trial.read(),end)

 // User playback speed and frame grouping should not change the result.
 const repeat=createSoftTrial(opt)
 for(let i=0;i<90;i++)repeat.step(1/30)
 assert.deepEqual(repeat.read(),end)
 assert.deepEqual(repeat.positions,positions)
 function measure(changes){
  const body=createSoftTrial({...opt,...changes})
  body.step(3)
  return body.read()
 }
 assert.ok(measure({damping:0}).rebound>measure({damping:1}).rebound+.2)
 assert.ok(measure({stiffness:0}).peakCompression>measure({stiffness:1}).peakCompression+.1)
 for(const mass of [.2,3])for(const height of [.1,1.2])
  for(const stiffness of [0,1])for(const damping of [0,1]){
   const state=measure({height,mass,stiffness,damping})
   assert.ok(state.peakCompression>0&&state.peakCompression<1)
   assert.ok(state.rebound>=0&&state.rebound<height*1.03)
   assert.ok(Object.values(state).every(v=>v===null||typeof v==='boolean'||Number.isFinite(v)))
  }
}
console.log('Soft body · free fall, contact, recovery, energy, material response, mesh and replay passed')
