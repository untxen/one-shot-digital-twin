import {t} from '../physical/language.js'
import {worldPath} from './robot-path.js'
import {createPathOverlay} from './path-overlay.js'
import {makePathRig} from './path-rig.js'
import {createPathCollision} from './path-collision.js'
import {inspectMotion,pathMotion,issueText} from './path-motion.js'

function nextFrame(signal){
 return new Promise((resolve,reject)=>{
  const abort=()=>{cancelAnimationFrame(id);reject(signal.reason)}
  const id=requestAnimationFrame(now=>{signal.removeEventListener('abort',abort);resolve(now)})
  signal.addEventListener('abort',abort,{once:true})
  if(signal.aborted)abort()
 })
}

// Validate the exact sequence used for playback against the paused scene.
// A late animation frame can skip displaying samples, never skip testing them.
export async function runRobotPath({doc,view,map,owner,hardware,signal,factor=1,manual,valid,onFrame}){
 const path=worldPath(owner.object.userData.robotPath,owner.object)
 if(!path)throw Error(t('Guarda una trayectoria en este robot.','Save a path on this robot first.'))
 const rig=makePathRig(doc,map,owner,hardware)
 if(!rig)throw Error(t('El robot no está disponible.','Robot is unavailable.'))
 const hud=document.createElement('div')
 hud.id='pathRunHud';hud.setAttribute('translate','no')
 let overlay,detector,finished=false
 try{
  if(manual&&!rig.applyTo?.(manual))throw Error(t('Detén la simulación antes de mover este robot.','Stop simulation before moving this robot.'))
  const unit=doc.unit||1
  const motion=pathMotion({...path,unit,rig})
  if(!(motion.duration>0&&Number.isFinite(motion.duration)))throw Error(t('Revisa la velocidad y los puntos de la trayectoria.','Check the path speed and waypoints.'))
  detector=createPathCollision({doc,view,map,owner,rig,hardware})
  hud.textContent=t('Comprobando trayectoria…','Checking path…')
  view.host.append(hud)
  overlay=createPathOverlay(view)
  overlay.update({points:path.points,samples:motion.samples,selected:-1,actual:rig.tcp()})
  const check=()=>{
   signal.throwIfAborted()
   if(!valid())throw Error(t('La escena ha cambiado.','Scene changed.'))
  }
  check()
  const report=await inspectMotion({motion,rig,unit,detector,signal,retain:true,
   onProgress:n=>{check();hud.textContent=t('Comprobando colisiones · ','Checking collisions · ')+n},
   yieldFrame:()=>nextFrame(signal)})
  check()
  const failure=issue=>{
   const error=Error(issueText(issue))
   if(issue.collision)error.pathCollision=owner.object
   return error
  }
  if(report.issue)throw failure(report.issue)
  const {frames,seconds,checks,maxErrorMm,maxAngleDeg,approachSeconds}=report
  let index=0,elapsed=0,prior=await nextFrame(signal)
  for(;;){
   check()
   while(index+1<frames.length&&frames[index+1].time<=elapsed)index++
   const sample=frames[index]
   rig.restore(sample.state)
   if(manual)rig.applyTo(manual)
   const hit=detector.check()
   if(hit)throw failure({collision:hit,approach:elapsed<approachSeconds,fraction:(elapsed-approachSeconds)/motion.duration})
   overlay.update({actual:rig.tcp(),target:sample.target,rotation:sample.rotation})
   hud.textContent=(elapsed<approachSeconds?t('Aproximación','Approach'):t('Trayectoria','Robot path'))+
    ' · '+Math.round(elapsed/seconds*100)+'% · '+(seconds/factor).toFixed(2)+' s'
   onFrame?.()
   view.invalidate()
   if(index===frames.length-1)break
   const now=await nextFrame(signal)
   elapsed=Math.min(seconds,elapsed+Math.min(.1,(now-prior)/1000)*factor);prior=now
  }
  check()
  if(rig.commit?.()===false)throw Error(t('No se pudo aplicar la pose final.','Could not apply the final pose.'))
  finished=true
  return {robot:owner.label,mode:path.mode,points:path.points.length,length:motion.length*unit,
   seconds:seconds/factor,approachSeconds:approachSeconds/factor,maxErrorMm,maxAngleDeg,checks,collisions:0,
   tcp:rig.tcp().multiplyScalar(unit).toArray(),orientation:rig.orientation().toArray()}
 }finally{
  hud.remove();overlay?.dispose();detector?.dispose()
  if(!finished&&valid()){
   rig.stop()
   if(manual)rig.applyTo(manual)
  }
  view.invalidate()
 }
}
