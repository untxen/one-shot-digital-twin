// PhysxSurfaceVelocityAPI acts on a rigid body, in stage units per second.
// Only called for new shapes in the factory's Isaac Sim export profile.
export function isaacBelt(o,body,doc,apis,fields){
 const c=o.userData.conveyor
 if(!c||body?.shape!=='box'||!['fixed','kinematic'].includes(body.mode))return body
 const index=['X','Y','Z'].indexOf(c.axis)
 if(index<0||!Number.isFinite(c.speed)||!(doc.unit>0))throw Error('Revisa el eje, la velocidad y la escala de la cinta '+o.name)
 const velocity=speed=>{
  const v=[0,0,0]
  v[index]=Number((speed/doc.unit).toPrecision(9))
  return '('+v.join(', ')+')'
 }
 const samples=c.enabled&&c.speed!==0&&c.axis==='X'?o.conveyorProfile?.(c.speed):null
 const name='vector3f physxSurfaceVelocity:surfaceVelocity'
 apis.push('PhysxSurfaceVelocityAPI')
 fields.push('bool physxSurfaceVelocity:surfaceVelocityEnabled = '+!!c.enabled,
  'bool physxSurfaceVelocity:surfaceVelocityLocalSpace = true',
  name+' = '+velocity(samples?.[0]?.[1]??(c.enabled?c.speed:0)))
 if(samples?.length)fields.push(name+'.timeSamples = {\n'+
  samples.map(([t,v])=>'    '+t+': '+velocity(v)+',').join('\n')+'\n}')
 return {...body,mode:'kinematic',friction:c.friction}
}
