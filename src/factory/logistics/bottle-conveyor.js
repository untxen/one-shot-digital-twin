import {Matrix4,Vector3} from 'three'
import {tractionImpulse} from './conveyor.js'

// PET containers are constrained by parallel side rails. The reduction to
// one translation leaves friction at the base as the only driving force.
// The gripping heads take over once the last row reaches its position sensor.
const gravity=9.81,mu=.55,hz=120
const limit=x=>Math.min(1,Math.max(0,x))
const motor=u=>u*u*(3-2*u)
const dryMass=.028
const waterMass=1000*Math.PI*(.081*.66)**2*(.269*.66)
const feetPerRow=3

// A servo schedules the motion of the *belt*. The supported mass follows
// through the same bounded contact impulse used for free loads in Rapier.
function transport(v,belt,load,gravity,friction,dt){
 const impulse=tractionImpulse(belt-v,load*gravity*dt,friction,load)
 return {v:v+impulse/load,force:impulse/dt}
}

export function bottleConveyor({period,hold,travel,stroke,fps,n}){
 const duration=travel/fps,peak=1.5*stroke/duration
 const defaults=Object.freeze({enabled:true,axis:'X',speed:peak,friction:mu})
 const count=Math.round(duration*hz),dt=duration/count
 // This fixed-step solve supplies the nominal trajectory for seek, liquid
 // acceleration samples and USD time samples even without a running viewer.
 const offsets=new Float64Array(count+1)
 let velocity=0
 for(let i=1;i<=count;i++){
  const belt=stroke*(motor(i/count)-motor((i-1)/count))/dt
  velocity=transport(velocity,belt,dryMass,gravity,mu,dt).v
  offsets[i]=offsets[i-1]+velocity*dt
 }
 if(Math.abs(offsets[count]-stroke)>1e-8)throw Error('El indexador PET no alcanza la estación.')
 offsets[count]=stroke
 function drive(u){return 4*peak*u*(1-u)}
 function offset(t){
  const k=limit((t-hold)/travel)*count,i=Math.floor(k)
  if(i>=count)return stroke
  const a=k-i,b=1-a
  // Hermite interpolation keeps velocity continuous at subframe seeks.
  return offsets[i]*b*b*(1+2*a)+offsets[i+1]*a*a*(1+2*b)
   +dt*a*b*(b*drive(i/count)-a*drive((i+1)/count))
 }
 // The line clock is an encoder. Invert the measured travel rather than
 // advancing subsequent operations while the containers are still in transit.
 function encoder(x){
  let lo=hold,hi=hold+travel
  for(let i=0;i<38;i++){
   const m=(hi+lo)/2
   if(offset(m)<=x)lo=m
   else hi=m
  }
  return (lo+hi)/2
 }
 function bind(rail,axis,origin,dose){
  rail.userData.conveyorDefault={...defaults}
  rail.userData.conveyor={...defaults}
  const shaft=rail.getObjectByName('Eje_motriz_PET')
  const turn=metres=>{if(shaft?.parent)shaft.rotation.set(0,metres*4*Math.PI/stroke,0)}
  const rows=axis.children.map(tray=>({tray,feet:tray.children.slice(0,feetPerRow)}))
  const foot=new Vector3(),relative=new Matrix4()
  let distance=0,slipDistance=0,speed=0,beltSpeed=0,force=0,contacts=0,load=0,current=NaN,reason='',weight=gravity
  const cycle=f=>Math.min(n-1,Math.floor(f/period))
  const status=()=>({frame:current,blocked:!!reason,reason,contacts,loadKg:load,tractionN:force,
   nominal:peak,distance,speed,beltSpeed,slip:beltSpeed-speed,slipDistance})

  // The drive never substitutes a proximity test for a supporting surface.
  // Test each actual foot against the top of the fitted collision box in
  // local belt coordinates. An empty or lifted pocket opens the interlock.
  function support(round){
   contacts=load=0
   const body=rail.userData.body
   if(!rail.parent||!axis.parent||!body?.half||!body.offset)return
   const [cx,cy,cz]=body.offset,[hx,hy,hz]=body.half
   rail.updateWorldMatrix(true,false)
   axis.updateWorldMatrix(true,false)
   relative.copy(rail.matrixWorld).invert().multiply(axis.matrixWorld)
   if(relative.elements[0]<.999||relative.elements[10]<.999)return
   for(let station=0;station<n;station++){
    const {tray,feet}=rows[n-1+station-round]
    if(tray.parent!==axis||tray.scale.x<.99)continue
    const expected=origin+station*stroke+distance
    // Replace small interpolation errors in the exported keyframe cache
    // with the live displacement. A deliberately edited pose must survive.
    if(Math.abs(tray.position.x-expected)>.006)continue
    tray.position.x=expected
    tray.updateMatrix()
    const filled=station>9?1:station<9?0:dose(current)
    for(const pet of feet){
     if(pet.parent!==tray)continue
     foot.copy(pet.position).applyMatrix4(tray.matrix).applyMatrix4(relative)
     if(Math.abs(foot.z-cz-hz)>.001||Math.abs(foot.x-cx)>hx-.053||
        Math.abs(foot.y-cy)>Math.min(.163,hy)-.053)continue
     contacts++
     load+=dryMass+filled*waterMass
    }
   }
  }
  function stop(message){
   reason=message
   speed=beltSpeed=force=0
  }
  function interlock(c){
   if(contacts<n*feetPerRow)return 'PET · Falta apoyo. Revisa la cinta y las bases de los envases.'
   if(!c||((!c.enabled||!c.speed)&&!speed))return 'PET · Cinta detenida. Activa el avance en Cinta_envases_indexada.'
   if(c.axis!=='X')return 'PET · Los envases están guiados en X. Restablece el eje de la cinta.'
   if(!c.friction)return 'PET · Sin tracción. Aumenta la fricción de la cinta.'
   if(!(weight>0))return 'PET · Comprueba la gravedad para recuperar la tracción.'
   if(c.speed<0&&distance<=0)return 'PET · Tope de retorno. Selecciona velocidad positiva para continuar.'
   return ''
  }
  function step(f){
   const round=cycle(f),t=f-round*period,c=rail.userData.conveyor
   if(Math.abs(current-f)>1e-6||!Number.isFinite(current)){
    // Seeking deliberately re-seeds the guided bodies from the solved cache.
    distance=offset(t);slipDistance=0
    const u=limit((t-hold)/travel)
    speed=beltSpeed=c?.enabled&&c.friction?drive(u)*Math.sign(c.speed)*Math.min(1,Math.abs(c.speed)/peak):0
    force=0
   }
   current=f
   turn(distance+slipDistance)
   support(round)
   if(t<hold||t>=hold+travel){stop('');return}
   reason=interlock(c)
   if(reason)stop(reason)
  }
  function advance(frame,elapsed,rate=fps,g=gravity){
   weight=g
   if(current!==frame)step(frame)
   if(!Number.isFinite(elapsed)||elapsed<=0||!(rate>0))return frame
   const c=rail.userData.conveyor
   let left=elapsed
   while(left>1e-10){
    const base=cycle(current)*period,t=current-base
    if(t<hold||t>=hold+travel){
     const next=t<hold?base+hold:base+period
     if(current>=next){current+=rate*left;break}
     const seconds=(next-current)/rate
     current=left>=seconds?next:current+rate*left
     left-=seconds
     distance=offset(current-cycle(current)*period)
     stop('')
     continue
    }
    const blocked=interlock(c)
    if(blocked){stop(blocked);break}
    reason=''
    if(!c.enabled||!c.speed){
     // De-energising the motor does not remove a moving row's momentum.
     const h=Math.min(left,1/hz),r=transport(speed,0,load,g,c.friction,h)
     const dx=h*(speed+r.v)/2
     distance=Math.max(0,Math.min(stroke,distance+dx))
     slipDistance-=dx
     speed=Math.abs(r.v)<1e-8||!distance||distance===stroke?0:r.v
     force=r.force;beltSpeed=0
     current=base+(distance===stroke?hold+travel:distance?encoder(distance):hold)
     left-=h
     continue
    }
    const forward=c.speed>0,ratio=Math.min(Math.abs(c.speed)/peak,1)*rate
    const remaining=forward?hold+travel-t:t-hold
    if(remaining<1e-8){
     current=base+hold+(forward?travel:0)
     distance=forward?stroke:0
     stop('')
     continue
    }
    const h=Math.min(left,1/hz,remaining/ratio)
    // Rated motion of the indexer is capped by the machine cycle. Slow,
    // stopped and reverse operation stay within the current indexing window.
    const direction=Math.sign(c.speed),next=t+direction*h*ratio
    const command=t=>direction*drive(limit((t-hold)/travel))*ratio/fps
    const start=command(t),finish=command(next)
    const acceleration=g*c.friction
    const toStop=forward?stroke-distance:distance
    // At low grip the motor must start braking before the normal deceleration
    // ramp to arrive at the mechanical stop without driving through it.
    const dv=acceleration*h
    const brake=Math.sqrt(Math.max(0,dv*dv/4+2*acceleration*toStop-dv*speed*direction))-dv/2
    const previousBelt=beltSpeed
    beltSpeed=acceleration<6*stroke*(ratio/travel)**2
     ?direction*Math.min(Math.abs(finish),Math.max(0,brake)):finish
    const response=transport(speed,beltSpeed,load,g,c.friction,h)
    const sticks=Math.abs(start-speed)<1e-8&&Math.abs(finish-response.v)<1e-8
    // Static grip follows the quadratic velocity curve. Kinetic friction
    // instead gives constant acceleration over this substep.
    const mean=sticks?(speed+4*command((t+next)/2)+response.v)/6:(speed+response.v)/2
    if(!sticks)slipDistance+=h*((previousBelt+beltSpeed)/2-mean)
    distance=Math.max(0,Math.min(stroke,distance+mean*h))
    speed=response.v;force=response.force
    current=base+(Math.abs(offset(next)-distance)<1e-10?next:encoder(distance))
    left-=h
    if(distance>=stroke-1e-9){
     current=base+hold+travel
     distance=stroke
     stop('')
    }else if(!forward&&distance<=1e-9){
     current=base+hold
     distance=0
     stop(interlock(c));break
    }
   }
   return current
  }
  // Sample the nominal velocity without seeking the line, moving the roller
  // or reading the live interlocks. Preserve pauses between indexed strokes.
  rail.conveyorProfile=command=>{
   const gain=Math.sign(command)*Math.min(1,Math.abs(command)/peak)
   const samples=[[0,0]],ticks=travel*8
   for(let i=0;i<n;i++){
    const start=i*period+hold
    for(let k=0;k<=ticks;k++)samples.push([start+k/8,drive(k/ticks)*gain])
   }
   samples.push([period*n,0])
   return samples
  }
  rail.conveyorDrive=(seconds,playback)=>{
   const c=rail.userData.conveyor
   if(playback)return beltSpeed/(c?.speed||1)
   if(c?.enabled&&c.axis==='X')turn(distance+slipDistance+c.speed*seconds)
   return 1
  }
  step(0)
  return {advance,step,status,defaults}
 }
 return {offset,bind}
}
