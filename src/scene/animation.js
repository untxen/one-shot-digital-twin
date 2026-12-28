import {MathUtils,Quaternion,Vector3} from 'three'

const destination=new Vector3(),rotation=new Quaternion()

// One interpolation rule for playback, scrubbing and deforming-mesh export.
export function applyAt(o,frame){
 const keys=o.userData.keys
 let lo=0,i=keys.length-1
 while(lo<i){const mid=(lo+i)>>1;if(keys[mid].frame<frame)lo=mid+1;else i=mid}
 const a=keys[Math.max(0,i-1)],b=keys[i]
 const t=a===b?0:MathUtils.clamp((frame-a.frame)/(b.frame-a.frame),0,1)
 o.position.fromArray(a.p).lerp(destination.fromArray(b.p),t)
 o.scale.fromArray(a.s).lerp(destination.fromArray(b.s),t)
 o.quaternion.fromArray(a.q).slerp(rotation.fromArray(b.q),t)
}

// Author standard UsdGeomMesh.points samples. Reduce unchanging runs to their
// two boundaries so a parked arm holds still up to the exact start of motion.
export function deformationClip({root,cables,curtain,liquid,start,end,fps}){
 const result=new Map()
 const systems=[cables,curtain].filter(v=>v?.meshes.length)
 const savedFrame=liquid?.frame||0
 if(!(systems.length||liquid?.meshes?.length)||!(end>start)||!(fps>0))return result
 const meshes=new Set([...systems.flatMap(sys=>sys.meshes),...liquid?.meshes||[]]),keyed=[],poses=[]
 root.traverse(o=>{
  if(meshes.has(o))result.set(o,[])
  if(o.userData.keys?.length){
   keyed.push(o)
   poses.push([o.position.clone(),o.quaternion.clone(),o.scale.clone()])
  }
 })
 if(!keyed.length||!result.size)return new Map()
 // Up to 12 samples per second, with a bound on long, user-edited timelines.
 const step=Math.max(1,Math.round(fps/12),Math.ceil((end-start)/600))
 const same=(a,b)=>{
  for(let i=0;i<a.length;i++)if(Math.abs(a[i]-b[i])>1e-5)return false
  return true
 }
 try{
  for(let f=start,prev=start;;prev=f,f=Math.min(end,f+step)){
   for(const o of keyed)applyAt(o,f)
   for(const s of systems)if(f===start)s.reset();else s.step((f-prev)/fps)
   liquid?.setFrame(f)
   for(const [mesh,clip] of result){
    const arr=mesh.geometry.attributes.position.array
    const last=clip.at(-1),hold=last&&same(arr,last.points)
    if(hold&&clip.at(-2)?.points===last.points)last.frame=f
    else clip.push({frame:f,points:hold?last.points:arr.slice()})
   }
   if(f===end)break
  }
 }finally{
  keyed.forEach((o,i)=>{
   const [p,q,s]=poses[i]
   o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)
  })
  root.updateMatrixWorld(true)
  for(const s of systems)s.reset()
  liquid?.setFrame(savedFrame)
 }
 return result
}

export function pointSamples(clip){
 const q=x=>Math.round(x*1e5)/1e5
 const fields=clip.map(({frame,points:p})=>{
  const section=[]
  for(let i=0;i<p.length;i+=3)section.push('('+q(p[i])+','+q(p[i+1])+','+q(p[i+2])+')')
  return '    '+frame+': ['+section.join(',')+'],'
 })
 return 'point3f[] points.timeSamples = {\n'+fields.join('\n')+'\n}'
}
