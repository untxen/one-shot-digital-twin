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
export function deformationClip(doc){
 const steps=deformationSteps(doc)
 let result
 do{result=steps.next()}while(!result.done)
 return result.value
}
export function* deformationSteps({root,cables,curtain,liquid,start,end,fps}){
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
   // A streaming export can yield to the browser between animation samples.
   // The empty string has no effect on a synchronous USDA serialization.
   if(Math.round((f-start)/step)%8===0)yield ''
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

export function* pointSampleParts(clip){
 const q=x=>Math.round(x*1e5)/1e5
 const parts=['point3f[] points.timeSamples = {\n']
 const limit=48*1024
 let length=parts[0].length
 function flush(){
  const text=parts.join('')
  parts.length=0
  length=0
  return text
 }
 for(let row=0;row<clip.length;row++){
  if(length>=limit)yield flush()
  if(row){parts.push('\n');length++}
  if(!(row in clip))continue
  const {frame,points:p}=clip[row]
  const prefix='    '+frame+': ['
  parts.push(prefix)
  length+=prefix.length
  for(let i=0;i<p.length;i+=3){
   const point=(i?',':'')+'('+q(p[i])+','+q(p[i+1])+','+q(p[i+2])+')'
   parts.push(point)
   length+=point.length
   // Bound temporary strings even for a single very dense mesh sample.
   if(length>=limit)yield flush()
  }
  parts.push('],')
  length+=2
 }
 parts.push('\n}')
 yield flush()
}

export function pointSamples(clip){
 return [...pointSampleParts(clip)].join('')
}
