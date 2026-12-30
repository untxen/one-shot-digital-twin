import {MathUtils} from 'three'
import {samplePath} from './robot-path.js'
import {t} from '../physical/language.js'

export const maxDeviationMm=1,maxDeviationDeg=1
const angularRate=Math.PI/2
const toDeg=MathUtils.radToDeg

// The position spline is still parametrized by distance. The time of each
// segment also accommodates its shortest rotation, including turns in place.
export function pathMotion({points,orientations=[],mode,speed,unit=1,rig}){
 const path=samplePath(points.map(p=>p.toArray()),mode)
 const fractions=points.map(()=>0),segments=[],turns=points.map((_,i)=>orientations[i]||null)
 // Only solve free endpoints adjoining a controlled span. They provide a
 // natural reference for the blend and remain unconstrained at the waypoint.
 const free=new Map()
 function endRotation(i){
  if(turns[i])return turns[i]
  if(!free.has(i)){
   const state=rig.snapshot()
   try{rig.reset();rig.move(points[i]);free.set(i,rig.orientation().clone())}
   finally{rig.restore(state)}
  }
  return free.get(i)
 }
 let duration=0
 for(let i=1;i<points.length;i++){
  const start=path.fractions[i-1],end=path.fractions[i]
  const length=(end-start)*path.length*unit
  const rotate=!!(turns[i-1]||turns[i])
  const a=rotate?endRotation(i-1):null,b=rotate?endRotation(i):null
  const angle=a?a.angleTo(b):0
  duration+=Math.max(length/speed,angle/angularRate)
  fractions[i]=duration
  segments.push({i,length,angle,a,b,start,end})
 }
 if(duration>0)for(let i=1;i<fractions.length;i++)fractions[i]/=duration
 function pose(f){
  if(f<=0||!duration)return {target:path.at(0),rotation:turns[0]||null}
  if(f>=1)return {target:path.at(1),rotation:turns.at(-1)}
  let lo=0,hi=fractions.length-1
  while(lo+1<hi){
   const mid=(lo+hi)>>1
   if(fractions[mid]<=f)lo=mid
   else hi=mid
  }
  const r=(f-fractions[lo])/(fractions[hi]-fractions[lo])
  const {a,b,start,end}=segments[lo]
  return {target:path.at(start+r*(end-start)),rotation:r===0?turns[lo]:a?.clone().slerp(b,r)||null}
 }
 return {...path,fractions,duration,segments,pose,at:f=>pose(f).target,speed}
}

export function poseError(rig,{target,rotation},unit){
 return {mm:rig.tcp().distanceTo(target)*unit*1000,
  deg:rotation?toDeg(rig.orientation().angleTo(rotation)):0}
}

const parts=new Map(Object.entries({Hombro:'Shoulder',Brazo:'Arm',Antebrazo:'Forearm',Muneca:'Wrist',Pinza:'Gripper'}))
const part=name=>t(name,parts.get(name)||name)
export function collisionText(hit){
 const message=hit.self?t('Autocolisión','Self-collision'):t('Colisión','Collision')
 return message+' · '+part(hit.a)+' ↔ '+(hit.self?part(hit.b):hit.b)
}
export function issueText(issue){
 const prefix=issue.approach?t('Aproximación','Approach'):Math.round(issue.fraction*100)+'%'
 const hit=issue.collision
 let reason
 if(hit)reason=collisionText(hit)
 else if(issue.limit)reason=t('Demasiadas muestras. Acorta la trayectoria.','Too many samples. Shorten this path.')
 else if(issue.jump)reason=t('Salto entre posturas articulares','Joint configuration jump')
 else reason=t('Pose no alcanzada','Pose out of reach')+' · '+issue.mm.toFixed(2)+' mm / '+issue.deg.toFixed(2)+'°'
 return prefix+' · '+reason
}

// Inspect the approach and the saved path, with extra samples when a small
// TCP step produces a large change at a joint. Store only checked poses.
// No intermediate state escapes a batch, even on cancellation or failure.
export async function inspectMotion({motion,rig,unit,detector,signal,onProgress,retain=false,
 yieldFrame=()=>new Promise(resolve=>setTimeout(resolve,0))}){
 const original=rig.snapshot(),home=rig.tcp().clone(),from=rig.orientation().clone()
 const start=motion.pose(0),distance=home.distanceTo(start.target)*unit
 const angle=start.rotation?start.rotation.angleTo(from):0
 const approachSeconds=Math.max(distance/motion.speed,angle/angularRate)
 const seconds=approachSeconds+motion.duration
 const report={checks:0,maxErrorMm:0,maxAngleDeg:0,approachSeconds,seconds,frames:[],issue:null}
 const readings=rig.readings||rig.axes
 let before=original,priorAxes=readings.map(a=>a.value),last=performance.now(),suspended=false
 const approach=f=>({target:home.clone().lerp(start.target,f),rotation:start.rotation?from.clone().slerp(start.rotation,f):null})
 const segments=[{approach:true,length:distance,angle,i:0},...motion.segments]
 const fail=issue=>{report.issue=issue;return false}
 function inspect(segment,left,right,depth=0){
  const {approach:entry,i}=segment
  const fraction=entry?0:MathUtils.lerp(motion.fractions[i-1],motion.fractions[i],right)
  const time=entry?right*approachSeconds:approachSeconds+fraction*motion.duration
  const pose=entry?approach(right):motion.pose(fraction)
  const base={approach:!!entry,fraction,time,...pose}
  if(report.checks>=24000)return fail({...base,limit:true})
  if(time>0||!entry)rig.move(pose.target,pose.rotation)
  const state=rig.snapshot(),axes=readings.map(a=>a.value)
  const {mm,deg}=poseError(rig,pose,unit)
  const jump=axes.some((v,j)=>Math.abs(v-priorAxes[j])>(readings[j].linear ? .012/unit : 3))
  const missed=!(mm<=maxDeviationMm&&deg<=maxDeviationDeg)
  if(jump&&!missed&&depth<7&&right>left){
   rig.restore(before)
   const mid=(left+right)/2
   return inspect(segment,left,mid,depth+1)&&inspect(segment,mid,right,depth+1)
  }
  const collision=detector.check()
  report.checks++
  report.maxErrorMm=Math.max(report.maxErrorMm,mm)
  report.maxAngleDeg=Math.max(report.maxAngleDeg,deg)
  if(collision||missed||jump)return fail({...base,mm,deg,state,collision,jump:jump&&!missed})
  if(retain)report.frames.push({time,state,...pose})
  before=state;priorAxes=axes
  return true
 }
 signal?.throwIfAborted()
 try{
  for(const segment of segments){
   const n=Math.max(1,Math.ceil(segment.length/.01),Math.ceil(toDeg(segment.angle)/1.5))
   if(n>24000){fail({approach:!!segment.approach,fraction:motion.fractions[segment.i],limit:true});break}
   for(let j=segment.approach?0:1;j<=n;j++){
    if(!inspect(segment,Math.max(0,j-1)/n,j/n))return report
    if(performance.now()-last>=14){
     rig.restore(original)
     suspended=true
     onProgress?.(report.checks)
     await yieldFrame()
     signal?.throwIfAborted()
     suspended=false
     rig.restore(before)
     last=performance.now()
    }
   }
  }
  return report
 }finally{if(!suspended)rig.restore(original)}
}
