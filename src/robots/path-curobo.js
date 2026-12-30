import {MathUtils,Quaternion,Vector3} from 'three'
import {t} from '../physical/language.js'
import {maxPathPoints} from './robot-path.js'
import {inspectMotion,pathMotion,issueText} from './path-motion.js'

const V=Vector3,Q=Quaternion
const vec=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(Number.isFinite)
const invalid=()=>{throw Error(t('La propuesta de cuRobo no corresponde al robot o a los puntos elegidos.','The cuRobo proposal does not match the robot or the selected poses.'))}

// Both built-in URDFs have a calibrated tool and a metric, right-handed base.
// A station marker is not the FANUC frame. It can wrap a scaled, Y-up cell.
export function calibratedModel(rig,unit){
 if(!rig.wrist||rig.tool||rig.yawOnly||rig.axes.some(a=>a.linear))return null
 const frame=rig.wrist.parent,scale=frame.getWorldScale(new V()).multiplyScalar(unit)
 if(scale.distanceTo(new V(1,1,1))>.0001)return null
 const localTip=rig.wrist.worldToLocal(rig.tcp().clone())
 if(rig.axes.length===6&&rig.wrist.name==='J6_link'&&localTip.distanceTo(new V(.383,0,0))<.0001&&
    frame.getObjectByName('J1_link')&&frame.getObjectByName('J5_link'))return 'r03'
 if(rig.axes.length===5&&rig.wrist.name==='Pinza'&&localTip.distanceTo(new V(0,0,-.87))<.0001&&
    frame.getObjectByName('Hombro')&&frame.getObjectByName('Muneca'))return 'arm'
 return null
}

async function segment(path,report,signal){
 const {rig,unit,detector}=path
 const model=calibratedModel(rig,unit)
 if(!model||!report.issue?.collision)invalid()
 const motion=pathMotion(path),issue=report.issue
 const index=issue.approach?0:motion.fractions.findIndex(f=>f>=issue.fraction)
 if(index<0)invalid()
 // Follow the same IK branch to the two taught poses bounding the collision.
 // This pass extracts anchors only. The final candidate requires the full check.
 const anchors=await inspectMotion({motion,rig,unit,detector:{check:()=>null},signal,retain:true})
 if(anchors.issue)throw Error(issueText(anchors.issue))
 const at=i=>i<0?anchors.frames[0]:anchors.frames.find(s=>Math.abs(s.time-(anchors.approachSeconds+motion.fractions[i]*motion.duration))<1e-8)
 const a=at(index-1),b=at(index)
 if(!a||!b)invalid()
 const frame=rig.wrist.parent
 const pose=rig.snapshot()
 try{
  for(const [i,s] of [[index-1,a],[index,b]]){
   rig.restore(s.state)
   if(detector.check())throw Error(i<0?t('La pose inicial está en colisión.','The start pose is in collision.'):
    t('Ajusta el punto bloqueado ','Move the blocked waypoint ')+'P'+String(i+1).padStart(2,'0'))
  }
 }finally{rig.restore(pose)}
 const obstacles=detector.planningBoxes(frame,frame.worldToLocal(a.target.clone()),frame.worldToLocal(b.target.clone()),issue.collision)
 if(!obstacles.length)throw Error(t('No hay obstáculos para cuRobo. Prueba el planificador web.','No obstacles available to cuRobo. Try the browser planner.'))
 return {index,frame,request:{model,q:a.state.angles,goalQ:b.state.angles,obstacles}}
}

// Independently compare every returned joint sample to FK in this scene.
// Never apply remote transforms to the scene or keep them after validation.
function validatedSamples(plan,{frame,request},rig,unit){
 const {steps}=plan||{}
 if(plan?.provider!=='cuRobo'||plan.model!==request.model||typeof plan.gpu!=='string'||!plan.gpu||
    !Array.isArray(steps)||steps.length<3||steps.length>8192)invalid()
 const start=rig.snapshot(),base=frame.getWorldQuaternion(new Q())
 try{
  return steps.map((step,i)=>{
   const {q,t:time,tcp,orientation}=step||{}
   const dt=i?time-steps[i-1].t:0
   if(!Number.isFinite(time)||time>900||(i?dt<=0||dt>.101:time!==0)||
      !vec(q,rig.axes.length)||!vec(tcp,3)||!vec(orientation,4)||Math.abs(Math.hypot(...orientation)-1)>.0001)invalid()
   for(const [j,v] of q.entries()){
    if(v<rig.axes[j].min-.001||v>rig.axes[j].max+.001||
       Math.abs(v-(i?steps[i-1].q[j]:request.q[j]))>Math.min(30,dt*600+.05)||
       i===steps.length-1&&Math.abs(v-request.goalQ[j])>.06)invalid()
   }
   const p=frame.localToWorld(new V(...tcp)),r=base.clone().multiply(new Q(...orientation)).normalize()
   rig.restore({bind:false,angles:q})
   if(!(rig.tcp().distanceTo(p)*unit<.002&&rig.orientation().angleTo(r)<MathUtils.degToRad(.2)))invalid()
   return {p,r}
  })
 }finally{rig.restore(start)}
}

// Reduce redundant samples for editing. Keep extra samples around quick
// changes of tool orientation or direction. Recheck the interpolated result.
function simplify(samples,unit,stride){
 const kept=[]
 let last=samples[0]
 for(let i=1;i<samples.length-1;i++){
  const cur=samples[i]
  if(cur.p.distanceTo(last.p)*unit>=stride||cur.r.angleTo(last.r)>=stride*1.6){
   kept.push(cur);last=cur
  }
 }
 if(!kept.length)kept.push(samples[Math.floor(samples.length/2)])
 return kept
}

async function repairSpan(path,report,requestGPU,signal,onProgress){
 const {rig,unit,detector,mode,speed}=path
 const span=await segment(path,report,signal)
 signal.throwIfAborted()
 const {data,ms}=await requestGPU(span.request,signal)
 signal.throwIfAborted()
 const samples=validatedSamples(data,span,rig,unit)
 const {index}=span
 let issue
 for(const stride of [.065,.023,.009]){
  const via=simplify(samples,unit,stride)
  if(via.length+path.points.length>maxPathPoints)break
  const points=path.points.slice(),orientations=path.orientations.slice()
  points.splice(index,0,...via.map(v=>v.p))
  orientations.splice(index,0,...via.map(v=>v.r))
  const motion=pathMotion({...path,points,orientations})
  const result=await inspectMotion({motion,rig,unit,detector,signal,onProgress})
  // A second obstruction beyond the next mandatory waypoint can be
  // planned independently. Never skip or loosen the obstructed endpoint.
  const beyond=result.issue?.collision&&!result.issue.approach&&result.issue.fraction>motion.fractions[index+via.length]
  if(!result.issue||beyond)return {points,orientations,mode,speed,report:result,inserted:via.map((_,i)=>index+i),
   gpu:data.gpu,ms,samples:samples.length}
  issue=result.issue
 }
 throw Error(issue?t('Propuesta descartada · ','Proposal rejected · ')+issueText(issue):
  t('La propuesta supera el límite de puntos.','The proposal exceeds the waypoint limit.'))
}

export async function proposeCuRobo({requestGPU,signal,onProgress,report,...path}){
 const inserted=[]
 let samples=0
 for(let pass=0;pass<6;pass++){
  signal.throwIfAborted()
  const next=await repairSpan(path,report,requestGPU,signal,onProgress)
  inserted.push(...next.inserted)
  samples+=next.samples
  if(!next.report.issue)return {...next,inserted,samples}
  report=next.report
  path={...path,points:next.points,orientations:next.orientations}
 }
 throw Error(t('Demasiados tramos bloqueados. Acorta la trayectoria.','Too many blocked segments. Shorten the path.'))
}
