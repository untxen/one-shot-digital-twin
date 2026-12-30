import {Vector3} from 'three'
import {t} from '../physical/language.js'
import {maxPathPoints} from './robot-path.js'
import {pathMotion,inspectMotion,poseError,maxDeviationDeg,maxDeviationMm} from './path-motion.js'

// A limited Cartesian search for the browser. Always preserve the user's
// waypoints, including free orientations, and only insert extra waypoints.
function* candidates(path,motion,report,rig,unit,axis,i){
 const {issue}=report
 const start=i?path.points[i-1]:rig.tcp().clone(),end=path.points[i]
 const chord=end.clone().sub(start),length=chord.length()
 const up=axis==='Y'?new Vector3(0,1,0):new Vector3(0,0,1)
 const side=chord.clone().normalize().cross(up)
 if(side.lengthSq()<1e-6)side.set(1,0,0)
 side.normalize()
 const lift=side.clone().cross(chord).normalize()
 const directions=[side,side.clone().negate()]
 if(!length||lift.dot(up)>.01)directions.unshift(up)
 if(length)directions.push(lift.clone().negate())
 const f0=i?motion.fractions[i-1]:0,f1=motion.fractions[i]
 if(i&&f0===f1)return
 const contact=i?(issue.fraction-f0)/(f1-f0):issue.time/report.approachSeconds
 const center=Math.min(.8,Math.max(.2,contact+.12))
 const rotation=f=>i?motion.pose(f0+f*(f1-f0)).rotation:
  path.orientations[0]?rig.orientation().clone().slerp(path.orientations[0],f):null
 function offset(direction,distance,...positions){
  const points=path.points.slice(),orientations=path.orientations.slice()
  points.splice(i,0,...positions.map(f=>start.clone().lerp(end,f).addScaledVector(direction,distance)))
  orientations.splice(i,0,...positions.map(rotation))
  return {...path,points,orientations,inserted:[...path.inserted,...positions.map((_,j)=>i+j)]}
 }
 // On a slope, try crossing at the higher endpoint's elevation first.
 const rise=chord.dot(up)
 if(Math.abs(rise)>.25*length&&Math.abs(rise)<.98*length)
  yield offset(up,Math.abs(rise)*.9,rise>0 ? .1 : .9)
 const scale=Math.min(.9/unit,Math.max(.18/unit,length))
 for(const ratio of [.25,.5,1])for(const direction of directions){
  yield offset(direction,ratio*scale,center)
  // Two knots hold the offset across wide obstacles.
  if(length&&path.points.length+2<=maxPathPoints)
   yield offset(direction,.8*ratio*scale,.1,.9)
 }
}

// Quickly reject obstructed or unreachable knots. This probe cannot certify
// the incoming/outgoing curves. Only inspectMotion may admit a complete path.
function probe({points,orientations},index,rig,detector,unit,seed){
 const saved=rig.snapshot(),target=points[index],rotation=orientations[index]
 try{
  if(seed)rig.restore(seed)
  rig.move(target,rotation)
  const {mm,deg}=poseError(rig,{target,rotation},unit)
  if(!(mm<=maxDeviationMm&&deg<=maxDeviationDeg))return {miss:true}
  return detector.check()
 }finally{rig.restore(saved)}
}

export async function proposeDetour({points,orientations=[],mode,speed,unit=1,axis='Z',rig,detector,report,signal,onProgress}){
 signal?.throwIfAborted()
 if(!report?.issue?.collision)throw Error(t('Comprueba primero la trayectoria.','Check for a collision first.'))
 if(report.issue.approach&&report.issue.time===0)throw Error(t('Corrige la colisión en la pose inicial.','Resolve the collision at the starting pose first.'))
 if(points.length>=maxPathPoints)throw Error(t('No caben más puntos.','Waypoint limit reached.'))
 let path={points:points.map(p=>p.clone()),orientations:points.map((_,i)=>orientations[i]?.clone()||null),mode,speed,inserted:[]}
 let motion=pathMotion({...path,unit,rig}),attempt=0,samples=0
 while(path.points.length<maxPathPoints){
  const {issue}=report
  const i=issue.approach?0:motion.fractions.findIndex((f,j)=>j>0&&f>=issue.fraction)
  const originalIndex=i-path.inserted.length
  for(const trial of candidates(path,motion,report,rig,unit,axis,i)){
   if(attempt>=32||samples>=16000)break
   attempt++
   onProgress?.(attempt)
   await new Promise(resolve=>setTimeout(resolve,0))
   signal?.throwIfAborted()
   const added=trial.inserted.slice(path.inserted.length)
   if(added.some(j=>probe(trial,j,rig,detector,unit,issue.state)))continue
   const proposal=pathMotion({...trial,unit,rig})
   const checked=await inspectMotion({motion:proposal,rig,unit,detector,signal})
   signal?.throwIfAborted()
   if(!checked.issue)return {...trial,report:checked}
   samples+=checked.checks
   // Keep the repair only if the next collision lies beyond the original
   // end of this segment. Always recheck from home after each insertion.
   if(checked.issue.collision&&!checked.issue.approach&&checked.issue.fraction>proposal.fractions[i+added.length]){
    path=trial;motion=proposal;report=checked
    break
   }
  }
  if(report.issue!==issue)continue
  const hit=probe(path,i,rig,detector,unit,issue.state)
  if(hit&&!hit.miss){
   const label='P'+String(originalIndex+1).padStart(2,'0')
   throw Error(t('Hay una colisión en '+label+'. Mueve ese punto antes de recalcular.',
    'Collision at '+label+'. Move that waypoint before replanning.'))
  }
  break
 }
 throw Error(t('No se encontró un desvío válido. Ajusta los puntos próximos a la colisión.',
  'No valid detour found. Adjust waypoints near the collision.'))
}
