// Metres and degrees, relative to a nominal horizontal support. Each slot
// has a stable placement independent of build order, camera and timeline.
const tolerances={
 floor:[.035,.028,3.2],
 rack:[.015,.014,1.6],
 reserve:[.007,.008,.75],
 stack:[.005,.005,.55]
}
export function palletPlacement(slot,kind){
 const [x,y,degrees]=tolerances[kind]
 let seed=0x9e3779b9
 for(const ch of slot)seed=Math.imul(seed^ch.charCodeAt(0),16777619)
 function sample(){
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
  return (seed>>>0)/2147483648-1
 }
 return {dx:x*sample(),dy:y*sample(),yaw:degrees*sample()*Math.PI/180}
}
