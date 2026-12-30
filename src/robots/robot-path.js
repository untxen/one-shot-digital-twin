import {CatmullRomCurve3,Vector3,Quaternion} from 'three'

export const maxPathPoints=1024
// Three coordinates and an optional XYZW quaternion per waypoint.
export const pathJSONLimit=208*maxPathPoints

function validPoints(points){
 if(!Array.isArray(points)||points.length>maxPathPoints)return false
 for(const p of points){
  if(!Array.isArray(p)||p.length!==3)return false
  // The viewport uploads positions as Float32. Keep CPU coordinates in
  // double precision but reject values that would overflow on the GPU.
  for(const n of p)if(!Number.isFinite(n)||!Number.isFinite(Math.fround(n)))return false
 }
 return true
}

// Persist robot-local poses (scene units and XYZW) and speed (metres/second).
// Never serialize the preview pose, sampled curve or temporary scene helpers.
export function sanitizePath(value){
 const {mode,speed,points}=value||{}
 if(mode!=='linear'&&mode!=='spline'||!Number.isFinite(speed)||speed<=0)return null
 if(!validPoints(points)||points.length<2)return null
 const result={mode,speed,points:points.map(p=>p.slice())}
 if(value.orientations!==undefined){
  const q=value.orientations
  if(!Array.isArray(q)||q.length!==points.length)return null
  result.orientations=[]
  for(const a of q){
   if(a===null){result.orientations.push(null);continue}
   if(!Array.isArray(a)||a.length!==4||!a.every(Number.isFinite))return null
   const norm=Math.hypot(...a)
   if(!(norm>1e-8&&Number.isFinite(norm)))return null
   result.orientations.push(Math.abs(norm-1)<1e-12?a.slice():a.map(v=>v/norm))
  }
 }
 return result
}

export function worldPath(data,object){
 const path=sanitizePath(data)
 if(!path)return null
 object.updateWorldMatrix(true,false)
 const base=object.getWorldQuaternion(new Quaternion())
 return {...path,points:path.points.map(p=>new Vector3(...p).applyMatrix4(object.matrixWorld)),
  orientations:path.points.map((_,i)=>path.orientations?.[i]?base.clone().multiply(new Quaternion(...path.orientations[i])).normalize():null)}
}

export function localPath({mode,speed,points,orientations},matrix,base){
 const inverse=matrix.clone().invert(),q=base.clone().invert()
 return sanitizePath({mode,speed,points:points.map(p=>p.clone().applyMatrix4(inverse).toArray()),
  ...(orientations.some(Boolean)?{orientations:orientations.map(r=>r?q.clone().multiply(r).normalize().toArray():null)}:{})})
}

// Use the very same polyline for drawing and playback. Sampling by accumulated
// distance keeps speed constant even with unevenly spaced control points.
export function samplePath(points,mode){
 const knots=[],indices=[],samples=[],distances=[]
 if(validPoints(points))for(const point of points){
  const p=new Vector3(...point)
  // An adjacent duplicate has zero travel. Keep its scrub position without
  // introducing extra tangents or reversing the curve around that point.
  if(!knots.length||!p.equals(knots.at(-1)))knots.push(p)
  indices.push(knots.length-1)
 }
 const curve=mode==='spline'&&knots.length>2?new CatmullRomCurve3(knots,false,'centripetal'):null
 const steps=curve?32:1
 let length=0
 function add(p){
  if(samples.length)length+=samples.at(-1).distanceTo(p)
  samples.push(p)
  distances.push(length)
 }
 for(let i=0;i<knots.length;i++){
  add(knots[i])
  if(curve&&i+1<knots.length)for(let k=1;k<steps;k++)add(curve.getPoint((i+k/steps)/(knots.length-1)))
 }
 if(length>0)for(let i=0;i<distances.length;i++)distances[i]/=length
 const fractions=indices.map(i=>distances[i*steps])
 function at(fraction){
  if(!samples.length)return new Vector3()
  if(!(fraction>0)||!length)return samples[0].clone()
  if(fraction>=1)return samples.at(-1).clone()
  let lo=0,hi=samples.length-1
  while(hi-lo>1){
   const mid=(lo+hi)>>1
   if(distances[mid]<=fraction)lo=mid
   else hi=mid
  }
  const t=(fraction-distances[lo])/(distances[hi]-distances[lo])
  return samples[lo].clone().lerp(samples[hi],t)
 }
 return {length,samples,fractions,at}
}
