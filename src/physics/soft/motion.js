import {createSoftTrial} from './solver.js'
export const hz=120, duration=3, count=duration*hz

// Only the displayed chart needs the complete history. Other bodies keep
// one solver each and advance by fixed ticks when the editor timeline moves.
export function makeMotion(config){
 let live=createSoftTrial(config),index=0
 const base=live
 const display={rest:base.rest,indices:base.indices,
  get positions(){return live.positions},
  get strain(){return live.strain},
  read:()=>live.read()}
 function seek(seconds){
  const next=Math.max(0,Math.min(count,Math.round(seconds*hz)))
  if(!Number.isFinite(next)||next===index)return false
  if(next<index){live=createSoftTrial(config);index=0}
  while(index<next){live.step(1/hz);index++}
  return true
 }
 function curve(){
  const probe=createSoftTrial(config),points=[probe.read()]
  for(let i=1;i<=count;i++){probe.step(1/hz);points.push(probe.read())}
  return points
 }
 return {display,seek,curve}
}
