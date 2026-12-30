import * as T from 'three'
import {startVisit} from './visit.js'
import {mapHall} from '../rendering/surfaces.js'
import {mountWalkPilot} from '../copilot/walk-pilot.js'
import {walkLights} from './walk-lights.js'
import {visitLocale,visitText} from './language.js'
import {column,dockTrim,exitDoor} from '../factory/hall-details.js'

// The cutaway is part of the authored stage. This interior shell belongs only
// to the viewport so the walk camera never changes the stage or its export.
const axisX=new T.Vector3(1,0,0),identity=new T.Quaternion(),north=new T.Vector3(0,0,1)
const rad=Math.PI/180,clamp=T.MathUtils.clamp
export function hall(root,software=false){
 const scene=new T.Group(),buckets=new Map(),finishes={
  steel:[0x657a89,.46,.39],frame:[0x374855,.46,.36],panel:[0x506473,.32,.5],wall:[0xd6dad9,.07,.8],
  roof:[0xd0d5d8,.1,.79],bright:[0xeaeeeb,.09,.65],safety:[0xf8ba37,.12,.48],band:[0xc02735,.24,.31],
  emergency:[0x218a62,.09,.46,.48],lamp:[0xfff6e5,.1,.4,3.8],glass:[0xb6daf2,.13,.23,.47],pane:[0xd7eaf4,.12,.23,.58]
 }
 scene.name='Recorrido · interior de la nave'
 const cube=new T.BoxGeometry(),pin=new T.CylinderGeometry(1,1,1,8),m=new T.Matrix4(),point=new T.Vector3(),normal=new T.Matrix3()
 function add(k,geo,mat){
  if(!buckets.has(k))buckets.set(k,{p:[],n:[],i:[]})
  const b=buckets.get(k),base=b.p.length/3,attr=geo.attributes
  normal.getNormalMatrix(mat)
  for(let i=0;i<attr.position.count;i++){
   point.fromBufferAttribute(attr.position,i).applyMatrix4(mat)
   b.p.push(point.x,point.y,point.z)
   point.fromBufferAttribute(attr.normal,i).applyNormalMatrix(normal)
   b.n.push(point.x,point.y,point.z)
  }
  if(geo.index)for(const i of geo.index.array)b.i.push(i+base)
  else for(let i=0;i<attr.position.count;i++)b.i.push(base+i)
 }
 const scale=new T.Vector3(),at=new T.Vector3(),turn=new T.Quaternion()
 function box(k,x,y,z,w,d,h){
  add(k,cube,m.compose(at.set(x,y,z),identity,scale.set(w,d,h)))
 }
 function brace(k,x,y,z,X,Y,Z,size){
  const line=point.set(X-x,Y-y,Z-z),len=line.length()
  add(k,cube,m.compose(at.set((x+X)/2,(y+Y)/2,(z+Z)/2),turn.setFromUnitVectors(north,line.normalize()),scale.set(size,size,len)))
 }
 // East and south extensions continue the steel grid of the two authored walls.
 for(const east of [false,true]){
  const n=east?4:7,pitch=east?4.78:4.9,u0=east?-9.56:-14.7
  const wall=(k,u,v,z,w,d,h)=>east?box(k,20-v,u,z,d,w,h):box(k,u,-10+v,z,w,d,h)
  const bolt=(u,v,z,r,h,up=false,k='bright')=>{
   turn.setFromAxisAngle(up?axisX:north,up||east?Math.PI/2:0)
   add(k,pin,m.compose(at.set(east?20-v:u,east?u:-10+v,z),turn,scale.set(r,h,r)))
  }
  const bar=(u,v,z,U,V,Z,s,k='bright')=>east?brace(k,20-v,u,z,20-V,U,Z,s):brace(k,u,-10+v,z,U,-10+V,Z,s)
  const alarm=(u,v,z)=>{
   const source=root.getObjectByName('SimReady_Aviso_muelle')
   if(!source)return
   m.makeRotationZ(east?Math.PI:Math.PI/2).setPosition(east?20-v:u,east?u:-10+v,z)
   for(const o of source.children)if(o.isMesh)add(o.name==='Geo_steel'?'steel':'band',o.geometry,m)
  }
  // Reuse the authored A01 girders, already batched along the opposite wall.
  const source=root.getObjectByName('SimReady_Vigas_'+(east?'Oeste':'Norte'))
  if(source)for(const o of source.children)if(o.isMesh){
   o.updateWorldMatrix(true,false)
   const shift=east?[34.3,.02,.036]:[0,-19.3,.036]
   add(o.name==='Geo_steel'?'bright':'steel',o.geometry,m.makeTranslation(...shift).multiply(o.matrixWorld))
  }
  for(let i=0;i<=n;i++){
   const x=u0+i*pitch
   if(i>0&&i<n)column(wall,bolt,x,.26,{top:7.924,depth:.368})
   if(i===n)continue
   // The W07 receiving square occupies the north-east aisle.
   // Keep the pedestrian exit south of the lift's turning envelope.
   const c=x+pitch*.5,dock=east?i===1:i===0,exit=east?i===2:i===3
   wall('wall',c,-.08,4.03,pitch,.24,8.06)
   wall('panel',c,.067,.78,pitch,.05,1.56)
   wall('band',c,.1,1.64,pitch,.06,.15)
   wall('steel',c,.08,4.62,pitch,.075,.11)
   wall('frame',c,.14,7.79,pitch,.16,.29)
   if(software)for(let j=1;j<20;j++)wall('bright',x+pitch*j/20,.057,4.7,.029,.03,6)
   // Inset clerestory with horizontal mullions, sill and a brighter upper pane.
   wall('frame',c,.111,5.98,pitch-.45,.112,2.24)
   const gap=(pitch-.58)/5
   for(let j=-2;j<=2;j++)for(const r of [-1,1])
    wall(r>0?'pane':'glass',c+j*gap,.182,5.98+.53*r,gap-.045,.05,1.012)
   wall('steel',c,.21,4.84,pitch-.33,.2,.08)
   wall('frame',c,.206,5.98,pitch-.52,.044,.038)
   if(dock){
    wall('frame',c,.16,2.21,3.86,.19,4.42)
    wall('steel',c,.278,2.09,3.55,.085,4.18)
    for(let j=0;j<20;j++)wall('panel',c,.33,.13+j*.205,3.55,.029,.022)
    wall('band',c,.293,4.26,3.78,.16,.35)
    for(let j=-1;j<=1;j++){
     wall('frame',c+j*1.03,.358,1.77,.847,.051,.435)
     wall('glass',c+j*1.03,.388,1.77,.766,.03,.35)
    }
    for(const s of [-1,1]){
     wall('safety',c+s*1.838,.344,.6,.145,.2,1.2)
     for(const z of [.54,.85])wall('frame',c+s*1.838,.45,z,.15,.02,.09)
    }
    dockTrim(wall,bolt,c,.345,1.77,1.03,1.767)
   }else if(exit){
    exitDoor({wall,bolt,bar,alarm},east?c-.673:c)
   }
  }
 }
 // Join cladding around the corners, then roof decking, purlins and trusses.
 for(const x of [-14.82,19.82])for(const y of [-9.9,9.9])box('frame',x,y,4.02,.52,.71,8.04)
 for(const s of [-1,1]){
  box('frame',2.5,9.93*s,7.92,35.18,.18,.16)
  box('frame',2.5+17.43*s,0,7.92,.18,20.18,.16)
 }
 for(let i=0;i<14;i++){
  const x=-13.75+2.5*i
  for(let j=0;j<8;j++)box('roof',x,-8.75+2.5*j,8.064,2.501,2.501,.158)
  box('steel',x-1.25,0,7.926,.076,20,.128)
  for(let j=0;j<8;j++)box('bright',x-1.13+j*.31,0,7.95,.055,20,.074)
 }
 for(const y of [-9.38,-5.24,-.81,3.66]){
  for(const z of [7.05,7.79])box('steel',2.5,y,z,34.8,.127,.106)
  for(let j=0;j<38;j++)brace('steel',-14.8+j*34.6/38,y,7.11+(j%2)*.61,-14.8+(j+1)*34.6/38,y,7.11+((j+1)%2)*.61,.064)
  for(const x of [-14.46,19.46])brace('frame',x,y,6.58,x*.91,y,7.84,.127)
 }
 for(const y of [-8.87,1.03]){
  box('band',2.5,y,6.986,34.75,.061,.061)
  for(let j=-7;j<=9;j++){
   box('steel',j*2,y,7.39,.025,.025,.81)
   box('steel',j*2,y,6.94,.09,.09,.107)
  }
 }
 const fixtures=root.getObjectByName('SimReady_Luminarias')
 // Reuse the actual SimReady luminaire across three more rows. Opaque meshes
 // are merged by finish instead of allocating an area light for each module.
 for(const y of [-6.91,-2.46,2]){
  box('steel',2.5,y,7.75,34.8,.153,.2)
  if(fixtures)fixtures.traverseVisible(o=>{
   if(!o.isMesh)return
   const material=o.material.emissiveIntensity>0&&o.material.emissive?.getHex()?'lamp':'steel'
   add(material,o.geometry,m.makeTranslation(0,y-6.45,0).multiply(o.matrixWorld))
  })
  for(let j=0;j<15;j++){
   const x=-14.5+2.42*j
   if(!fixtures){
    box('frame',x,y,7.211,.119,1.52,.14)
    for(const s of [-1,1])box('steel',x,y+s*.5,7.46,.014,.014,.42)
   }
   box('lamp',x,y,7.136,.081,1.484,.009)
  }
 }
 if(software){
  // The simple software rasterizer clips triangles at the near plane. Small
  // floor tiles keep a continuous floor even when the large base spans the eye.
  finishes.floor=[0x9ca8af,.09,.55];finishes.lane=[0x3d4c56,.12,.62];finishes.walk=[0x367f79,.08,.5]
  for(let j=0;j<40;j++)for(let i=0;i<35;i++){
   const y=-9.75+.5*j,k=y>-8&&y< -4?'lane':y> -9.5&&y< -8.5?'walk':'floor'
   box(k,-14.5+i,y,k==='floor'?-.0195:-.012,1,.501,.04)
  }
  // Backing panels prevent a clipped, long façade triangle from opening a
  // gap at the edge of the software camera's field of view.
  for(const s of [-1,1]){
   for(let i=0;i<70;i++)box('wall',-14.75+i*.5,s*10.15,4,.501,.04,8.05)
   for(let i=0;i<40;i++)box('wall',2.5+s*17.68,-9.75+i*.5,4,.04,.501,8.05)
  }
 }
 cube.dispose();pin.dispose()
 for(const [k,b] of buckets){
  const [color,metalness,roughness,emission]=finishes[k],geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3))
  geo.setIndex(b.i)
  const mat=new T.MeshStandardMaterial({name:'Interior_'+k,color,metalness,roughness,emissive:emission?color:0,emissiveIntensity:emission||0})
  const mesh=new T.Mesh(geo,mat)
  mesh.name='Cerramiento_'+k;mesh.receiveShadow=true
  scene.add(mesh)
 }
 return scene
}

// Broad phase for a person-sized cylinder. Rasterize the static triangles once
// at ankle-to-head height, not the bounding boxes of entire material batches.
// Animated meshes retain local bounds and follow their parent matrices.
const R=.235,R2=R*R,step=.05,W=700,H=400,ankle=.065
export function walkSpace(root,interior,head=1.84){
 let visitor=null,goal=null
 // Vertical capsules at walking height. Sweep the peer's footprint from its
 // interpolated point to its last reported position so latency cannot create
 // an opening between two consecutive poses.
 function setVisitor(p,target=p){visitor=p;goal=target}
 function peerDistance(x,y){
  if(!visitor)return Infinity
  const u=goal.x-visitor.x,v=goal.y-visitor.y
  const t=clamp(((x-visitor.x)*u+(y-visitor.y)*v)/(u*u+v*v||1),0,1)
  return Math.hypot(x-visitor.x-u*t,y-visitor.y-v*t)
 }
 const occupancy=new Uint8Array(W*H),moving=[],nearby=[],tmp=new T.Vector3(),world=new T.Box3()
 function axis(x){return Math.floor(x/step)}
 function raster(g,matrix){
  const pos=g.attributes.position,arr=new Float32Array(pos.count*3),indices=g.index?.array
  for(let i=0;i<pos.count;i++)tmp.fromBufferAttribute(pos,i).applyMatrix4(matrix).toArray(arr,i*3)
  for(let i=0,N=indices?.length||pos.count;i<N;i+=3){
   const ia=(indices?indices[i]:i)*3,ib=(indices?indices[i+1]:i+1)*3,ic=(indices?indices[i+2]:i+2)*3
   const a=arr[ia+2],b=arr[ib+2],c=arr[ic+2]
   if(Math.min(a,b,c)>head||Math.max(a,b,c)<ankle)continue
   const x0=Math.max(0,axis(15+Math.min(arr[ia],arr[ib],arr[ic]))),x1=Math.min(W-1,axis(15+Math.max(arr[ia],arr[ib],arr[ic])))
   if(x1<x0)continue
   const y0=Math.max(0,axis(10+Math.min(arr[ia+1],arr[ib+1],arr[ic+1]))),y1=Math.min(H-1,axis(10+Math.max(arr[ia+1],arr[ib+1],arr[ic+1])))
   for(let j=y0;j<=y1;j++)occupancy.fill(1,j*W+x0,j*W+x1+1)
  }
 }
 for(const tree of [root,interior].filter(Boolean)){
  tree.updateMatrixWorld(true)
  tree.traverseVisible(o=>{
   if(!o.isMesh||o.userData.cable||o.userData.liquid||o.userData.flexible||o.userData.safetyDraft||/BORRADOR/i.test(o.name))return
   const g=o.geometry
   if(!g?.attributes.position)return
   if(!g.boundingBox)g.computeBoundingBox()
   for(let p=o;p;p=p.parent)if(p.userData.keys?.length||p.userData.body?.mode==='dynamic'||p.userData.person||p.userData.rackMotion||p.userData.operator){
    moving.push({o,base:g.boundingBox,box:new T.Box3()})
    return
   }
   world.copy(g.boundingBox).applyMatrix4(o.matrixWorld)
   if(world.min.z<=head&&world.max.z>=ankle)raster(g,o.matrixWorld)
  })
 }
 function sync(){
  root.updateMatrixWorld(true);nearby.length=0
  for(const {o,base,box} of moving){
   box.copy(base).applyMatrix4(o.matrixWorld)
   if(box.min.z<head&&box.max.z>ankle)nearby.push(box)
  }
 }
 sync()
 function clear(x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y)||x< -15+R||x>20-R||Math.abs(y)>10-R)return false
  if(visitor&&peerDistance(x,y)<.59)return false
  const u=x+15,v=y+10,x0=axis(u-R),x1=Math.min(W-1,axis(u+R)),y1=Math.min(H-1,axis(v+R))
  for(let j=axis(v-R);j<=y1;j++)for(let i=x0;i<=x1;i++){
   if(!occupancy[j*W+i])continue
   const dx=Math.max(0,i*step-u,u-(i+1)*step),dy=Math.max(0,j*step-v,v-(j+1)*step)
   if(dx*dx+dy*dy<R2)return false
  }
  for(const b of nearby){
   if(x<b.min.x-R||x>b.max.x+R||y<b.min.y-R||y>b.max.y+R)continue
   const dx=Math.max(0,b.min.x-x,x-b.max.x),dy=Math.max(0,b.min.y-y,y-b.max.y)
   if(dx*dx+dy*dy<R2)return false
  }
  return true
 }
 function recover(p){
  if(clear(p.x,p.y))return true
  if(visitor&&peerDistance(p.x,p.y)<.59){
   const away=Math.atan2(p.y-visitor.y,p.x-visitor.x)
   const x=visitor.x+.603*Math.cos(away),y=visitor.y+.603*Math.sin(away)
   if(clear(x,y)){p.x=x;p.y=y;return true}
  }
  // A scripted vehicle has priority. Move aside locally rather than modifying
  // its route or imparting an artificial impulse to the simulated equipment.
  for(let k=1;k<=64;k++)for(let i=0;i<24;i++){
   const x=p.x+.026*k*Math.cos(i*Math.PI/12),y=p.y+.026*k*Math.sin(i*Math.PI/12)
   if(clear(x,y)){p.x=x;p.y=y;return true}
  }
  return false
 }
 function move(p,dx,dy){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.041))
  for(let i=0;i<n;i++){
   if(clear(p.x+dx/n,p.y))p.x+=dx/n
   if(clear(p.x,p.y+dy/n))p.y+=dy/n
  }
 }
 return {occupancy,nearby,clear,recover,move,sync,setVisitor,head,get visitor(){return visitor}}
}

export const stops=[
 ['Pasarela',2.5,-8.92,-18,5],
 ['Llenado',-3.12,-2.14,-28,-8],
 ['Embalaje',3.31,-2.36,5,-8],
 ['Paletizado',7.08,-8.96,32,-2],
 ['Cortina',-7.12,-8.96,-35,-5],
 ['Taller CNC',-5.22,2.8,-28,-1],
 ['Almacén',3.47,7.77,97,5]
]
const keyNames=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','PageUp','PageDown','Space','KeyM','KeyH','Escape'])
const moveKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'])
export function walkPlayer(nav,reduced=false){
 const pos={x:stops[0][1],y:stops[0][2],yaw:stops[0][3],pitch:stops[0][4],z:1.64}
 let strafe=0,advance=0,distance=0,eye=1.64
 function setEyeHeight(z){
  if(Number.isFinite(z))pos.z=eye=clamp(z,1.25,nav.head-.10)
 }
 function clear(){strafe=advance=0;distance=0;pos.z=eye}
 function look(dx,dy){
  pos.yaw=((pos.yaw+dx)%360+360)%360
  pos.pitch=clamp(pos.pitch+dy,-83,83)
 }
 function place({x=pos.x,y=pos.y,yaw=pos.yaw,pitch=pos.pitch}){
  if(![x,y,yaw,pitch].every(Number.isFinite)||!nav.clear(x,y))throw Error('Elige un punto libre dentro de la nave.')
  clear();Object.assign(pos,{x,y,yaw,pitch});look(0,0)
 }
 function update(dt,keys){
  dt=clamp(dt,0,.1)
  const pressed=(a,b)=>+(keys.has(a)||!!b&&keys.has(b))
  const forward=pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')
  const right=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')
  const spin=pressed('KeyE')-pressed('KeyQ'),tilt=pressed('PageUp')-pressed('PageDown')
  if(spin||tilt)look(dt*92*spin,dt*74*tilt)
  const speed=(pressed('ShiftLeft','ShiftRight')?3.5:1.68)/Math.max(1,Math.hypot(forward,right))
  const s=Math.sin(pos.yaw*rad),c=Math.cos(pos.yaw*rad),blend=1-Math.exp(-dt*16)
  // Keep the acceleration in camera space. Turning while holding W should
  // immediately rotate the walking direction, even during a sprint.
  strafe+=(right*speed-strafe)*blend;advance+=(forward*speed-advance)*blend
  if(Math.abs(strafe)+Math.abs(advance)<.003)strafe=advance=0
  const vx=advance*s+strafe*c,vy=advance*c-strafe*s
  const x=pos.x,y=pos.y,z=pos.z
  if(!nav.recover(pos)){
   for(const [,x,y] of stops)if(nav.clear(x,y)){place({x,y});return true}
   return false
  }
  if(vx||vy)nav.move(pos,vx*dt,vy*dt)
  if(!reduced){
   const d=Math.hypot(pos.x-x,pos.y-y)
   distance+=d
   const target=eye+.016*Math.sin(distance*8.46)*Math.min(1,d/Math.max(.0001,dt))
   pos.z+=(target-pos.z)*blend
   if(Math.abs(pos.z-eye)<.00015&&d<.0001)pos.z=eye
  }
  return !!(spin||tilt||pos.x!==x||pos.y!==y||pos.z!==z)
 }
 return {pos,place,look,update,clear,setEyeHeight}
}
// A browser embedded in another app can refuse relative mouse input. In
// that case continue the turn at the last crossed edge until re-entry.
export function edgeTurn(x,y,w,h,leaving=false){
 const border=28,axis=(p,size)=>clamp((p-size+border)/border,0,1)-clamp((border-p)/border,0,1)
 let dx=axis(x,w),dy=axis(y,h)
 if(leaving){
  const horizontal=Math.min(x,w-x),vertical=Math.min(y,h-y)
  if(horizontal<=vertical)dx=x<w/2?-1:1
  else dy=y<h/2?-1:1
 }
 return [dx,dy]
}
function floorMap(canvas,nav){
 const base=document.createElement('canvas'),ctx=canvas.getContext('2d')
 if(!ctx)return ()=>{}
 base.width=canvas.width=W;base.height=canvas.height=H
 canvas.style.height='auto';canvas.style.aspectRatio=W+' / '+H
 const b=base.getContext('2d'),img=b.createImageData(W,H)
 for(let i=0;i<nav.occupancy.length;i++)if(nav.occupancy[i])img.data.set([144,166,178,180],i*4)
 b.putImageData(img,0,0)
 b.fillStyle='#459683';b.fillRect(10,11,W-20,22)
 b.strokeStyle='#c9b272';b.lineWidth=2;b.setLineDash([11,9])
 for(const y of [42,119]){b.beginPath();b.moveTo(12,y);b.lineTo(W-12,y);b.stroke()}
 return p=>{
  ctx.clearRect(0,0,W,H)
  ctx.save();ctx.translate(0,H);ctx.scale(1,-1);ctx.drawImage(base,0,0)
  ctx.fillStyle='#fc9a5875'
  for(const {min,max} of nav.nearby)ctx.fillRect((min.x+15)/step,(min.y+10)/step,(max.x-min.x)/step,(max.y-min.y)/step)
  if(nav.visitor){
   const b=nav.visitor
   ctx.save();ctx.translate((b.x+15)/step,(b.y+10)/step);ctx.rotate(-b.yaw*rad)
   ctx.fillStyle='#ffae69';ctx.strokeStyle='#4b2615';ctx.lineWidth=4
   ctx.beginPath();ctx.moveTo(0,21);ctx.lineTo(14,-12);ctx.lineTo(0,-7);ctx.lineTo(-14,-12);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()
  }
  ctx.translate((p.x+15)/step,(p.y+10)/step);ctx.rotate(-p.yaw*rad)
  ctx.fillStyle='#a5ffde45';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-54,63);ctx.lineTo(54,63);ctx.fill()
  ctx.fillStyle='#a6ffe4';ctx.strokeStyle='#0c332c';ctx.lineWidth=4
  ctx.beginPath();ctx.moveTo(0,22);ctx.lineTo(16,-14);ctx.lineTo(0,-8);ctx.lineTo(-16,-14);ctx.closePath();ctx.fill();ctx.stroke()
  ctx.restore()
 }
}

export function mountWalk({view,icon,notice,playing,playback,pause,prepare,visitToken='',getPilot,context}){
 const shared=!!visitToken
 const stage=view.renderer.domElement,button=document.getElementById('walkButton')
 const hud=document.createElement('div')
 hud.hidden=true;hud.id='walkHud';hud.setAttribute('aria-label','Recorrido en primera persona')
 hud.innerHTML=`<div id="walkTop" class="walkBar"><strong>${icon('Footprints',16)} NOVA COLA · 07</strong>
 <select aria-label="Ir a zona de la nave" id="walkSpot">${stops.map(([name],i)=>'<option value="'+i+'">'+name+'</option>').join('')}<option value="" disabled>Ir a zona…</option></select>
 </div>
 <div id="walkTools" class="walkBar">
 <button id="walkMapToggle" title="Mostrar u ocultar el mapa (M)" aria-label="Mapa" aria-pressed="true">${icon('Map')}</button>
 <button id="walkFull" title="Pantalla completa" aria-label="Pantalla completa" aria-pressed="false">${icon('Maximize')}</button>
 <button id="walkLock" title="Mirar sin arrastrar. Otro clic en la escena o Tab libera el cursor." aria-label="Capturar ratón" aria-pressed="false">${icon('Crosshair')}<span class="walkLong">Capturar ratón</span></button>
 <button id="walkPlay"></button>
 <button id="walkExit" title="Volver al editor (Esc)" aria-label="Salir del paseo">${icon('X')} Salir</button>
 </div>
 <div id="walkCross"></div>
 <canvas id="walkMap" role="img" aria-label="Mapa de planta con tu posición y dirección de mirada"></canvas>
 <div id="walkHints" class="walkBar" role="group" aria-label="Controles del paseo">
  <span class="walkMove"><kbd>WASD</kbd> Caminar</span><span class="walkRun"><kbd>Mayús</kbd> Correr</span>
  <button id="walkCursor" type="button" aria-live="polite">${icon('Mouse',15)}<b>Clic para mirar</b></button>
  <button id="walkTalk" type="button" aria-keyshortcuts="${shared?'T':'V'}">${shared?'<kbd>T</kbd> Chat':'<kbd>V</kbd> Copilot'}</button>
  <button id="walkLightKey" type="button" aria-keyshortcuts="L"><kbd>L</kbd> Luces</button>
  <span class="walkExtra">${shared?'<kbd>H</kbd> Saludar':'<kbd>Espacio</kbd> Pausar'}</span>
  <span class="walkLeave"><kbd>Esc</kbd><b id="walkEscape">Salir</b></span>
 </div>
 <div id="walkGain" class="walkBar" role="group" aria-label="Sensibilidad del ratón" title="Sensibilidad del ratón · usa también la rueda mientras miras">
  <button id="walkSlower" aria-label="Bajar sensibilidad">−</button>
  <output id="walkSpeed" aria-label="Sensibilidad del ratón"></output>
  <button id="walkFaster" aria-label="Subir sensibilidad">+</button>
 </div>
 <div id="walkPad">${[['W','Up','Avanzar'],['A','Left','Izquierda'],['S','Down','Retroceder'],['D','Right','Derecha']].map(([key,arrow,name])=>'<button aria-label="'+name+'" data-walk-key="Key'+key+'">'+icon('Arrow'+arrow,20)+'</button>').join('')}</div>`
 view.host.append(hud)
 const el=id=>hud.querySelector('#walk'+id),spot=el('Spot'),canvas=el('Map'),keys=new Set()
 if(shared){
  el('Play').hidden=true
  el('Exit').title='Abandonar la sala (Esc)'
 }
 el('Talk').hidden=!shared&&!getPilot
 let state=null,drag=null,changed=false,lastPlay,lastMap=0,locked=false,tapTime=0
 let pending=false,relative=false,releasedAt=-Infinity,edgeX=0,edgeY=0,sensitivity=1,scroll=0,dragged=false,outside=false
 try{const v=Number(localStorage.getItem('axis.walkSensitivity'));if(v>=.25&&v<=3)sensitivity=v}catch{}
 function adjust(step){
  sensitivity=clamp(sensitivity+step*.25,.25,3)
  el('Speed').textContent=sensitivity.toLocaleString(visitLocale())+'×'
  el('Slower').disabled=sensitivity<=.25
  el('Faster').disabled=sensitivity>=3
  if(step)try{localStorage.setItem('axis.walkSensitivity',String(sensitivity))}catch{}
 }
 // Canvas is excluded from the editor's automatic text translation.
 function localize(){
  canvas.setAttribute('aria-label',visitText('Mapa de planta con tu posición y dirección de mirada'))
  adjust(0)
 }
 localize()
 document.addEventListener('easy-twin-language',localize)
 function read(){
  if(!state)return {enabled:false}
  const {x,y,z,yaw,pitch}=state.player.pos
  return {enabled:true,x,y,z,yaw,pitch,play:playing(),mouse:!locked?'free':relative?'locked':'edge',sensitivity}
 }
 function camera(){
  const {x,y,z,yaw,pitch}=state.player.pos,c=view.camera,u=yaw*rad,v=pitch*rad
  c.position.set(x,y,z)
  c.lookAt(x+Math.sin(u)*Math.cos(v),y+Math.cos(u)*Math.cos(v),z+Math.sin(v))
  c.updateMatrixWorld();view.invalidate();changed=false
 }
 function playButton(){
  if(shared)return
  lastPlay=playing()
  const b=el('Play'),text=lastPlay?'Pausar':'Reproducir'
  b.innerHTML=icon(lastPlay?'Pause':'Play')+'<span class="walkLong">'+text+'</span>'
  b.title=text+' la línea (Espacio)';b.setAttribute('aria-label',text+' la línea')
 }
 function tapPlay(){
  if(shared)return
  if(playing())pause()
  else playback().catch(e=>notice(e.message))
  hud.focus({preventScroll:true})
 }
 function resetKeys(){keys.clear();tapTime=0;drag=null;state?.player.clear();changed=true}
 function press(code){
  if(moveKeys.has(code)&&![...keys].some(k=>moveKeys.has(k)))tapTime=.1
  keys.add(code)
 }
 function release(code){
  // A down/up pair can reach us between two animation frames. Consume only
  // the unused part of a tenth of a second, once per contiguous movement.
  if(state&&tapTime>0&&keys.has(code)&&moveKeys.has(code)&&![...keys].some(k=>k!==code&&moveKeys.has(k))){
   state.player.update(tapTime,keys)
   tapTime=0;state.player.clear();spot.value='';camera();state.draw(state.player.pos)
  }
  keys.delete(code)
 }
 function toggleMap(){canvas.hidden=!canvas.hidden;el('MapToggle').setAttribute('aria-pressed',String(!canvas.hidden));lastMap=0}
 function openTalk(){
  if(!state)return
  loseFocus()
  if(shared)state.room?.chat()
  else state.pilot?.open()
 }
 function key(e){
  if(!state||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
  // Tab only leaves mouse look. Once free, normal keyboard navigation and
  // text entry must keep working, including inside the two chat panels.
  if(e.code==='Tab'&&(locked||pending)&&e.type==='keydown'){
   e.preventDefault();e.stopImmediatePropagation()
   loseFocus();hud.focus({preventScroll:true})
   return
  }
  if(e.target.closest?.('dialog,textarea,input,#visitChat,#walkPilot,#walkLightPanel'))return
  if(e.code==='KeyL'&&e.type==='keydown'){
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)state.lights.open()
   return
  }
  if(!shared&&e.code==='KeyV'&&e.type==='keydown'){
   e.preventDefault();e.stopImmediatePropagation()
   if(!e.repeat)openTalk()
   return
  }
  if(shared&&(e.code==='KeyT'||e.code==='Enter'||e.code==='NumpadEnter')){
   if(e.code!=='KeyT'&&e.target.closest?.('button,select'))return
   if(e.type==='keydown'&&!e.repeat){
    e.preventDefault();e.stopImmediatePropagation()
    openTalk()
   }
   return
  }
  if(!keyNames.has(e.code))return
  if(e.type==='keyup'){release(e.code);return}
  if(e.target===spot&&['ArrowUp','ArrowDown','PageUp','PageDown','Space'].includes(e.code))return
  if(e.code==='Space'&&e.target.closest?.('button:focus-visible'))return
  e.preventDefault();e.stopPropagation()
  if(e.repeat)return
  if(e.code==='Escape'){
   if(locked||pending)freeMouse()
   else if(performance.now()-releasedAt>160)stop()
  }
  else if(e.code==='Space')tapPlay()
  else if(e.code==='KeyM')toggleMap()
  else if(e.code==='KeyH')state.room?.wave()
  else press(e.code)
 }
 function mode(active,native=false){
  if(locked&&!active){releasedAt=performance.now();resetKeys()}
  pending=false;locked=active;relative=native;drag=null;edgeX=edgeY=scroll=0;outside=false
  hud.classList.toggle('locked',locked)
  hud.classList.toggle('edgeLook',locked&&!relative)
  el('Lock').setAttribute('aria-pressed',String(locked))
  el('Lock').querySelector('span').textContent=locked?'Liberar ratón':'Capturar ratón'
  el('Lock').setAttribute('aria-label',locked?'Liberar ratón':'Capturar ratón')
  el('Escape').textContent=locked?'Soltar':'Salir'
  el('Cursor').innerHTML=locked?'<kbd>Tab</kbd><b>o clic · Usar botones</b>':icon('Mouse',15)+'<b>Clic para mirar</b>'
 }
 function freeMouse(){
  mode(false)
  if(document.pointerLockElement===stage)document.exitPointerLock()
 }
 function loseFocus(){
  if(!state)return
  if(locked||pending)freeMouse()
  resetKeys()
 }
 function captureMouse(){
  if(!state||locked||pending)return
  state.room?.hideChat()
  hud.focus({preventScroll:true})
  pending=true
  if(!stage.requestPointerLock){lockError();return}
  const current=state
  try{
   const promise=stage.requestPointerLock()
   promise?.catch(()=>{if(state===current)lockError()})
  }catch{lockError()}
 }
 function mouseDelta(dx,dy){
  if(!Number.isFinite(dx)||!Number.isFinite(dy))return
  state.player.look(dx*.115*sensitivity,-dy*.115*sensitivity);changed=true
 }
 function wheel(e){
  if(!state||!locked||e.ctrlKey||e.metaKey)return
  e.preventDefault();e.stopImmediatePropagation()
  scroll+=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?96:1)
  if(Math.abs(scroll)>=48){adjust(-Math.sign(scroll));scroll=0}
 }
 function fallbackLook(e){
  if(!state||!locked||relative||e.pointerType!=='mouse')return
  const leaving=e.type==='pointerout'
  if(leaving&&e.relatedTarget)return
  if(hud.contains(e.target)){
   edgeX=edgeY=0;outside=true
   return
  }
  if(!leaving&&!outside)mouseDelta(e.movementX,e.movementY)
  outside=leaving
  const r=stage.getBoundingClientRect()
  ;[edgeX,edgeY]=edgeTurn(e.clientX-r.left,e.clientY-r.top,r.width,r.height,leaving)
 }
 function point(e){
  if(!state)return
  e.stopImmediatePropagation()
  if(e.type==='contextmenu'){e.preventDefault();return}
  if(e.type==='click'){
   if(e.button===0&&!dragged&&!e.sourceCapabilities?.firesTouchEvents&&e.pointerType!=='touch'&&e.pointerType!=='pen')toggleMouse()
   return
  }
  if(e.type==='pointerdown'){
   if((locked||pending)&&e.button===2){freeMouse();return}
   if(!locked&&!drag&&!pending){
    dragged=false
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,distance:0,mouse:e.pointerType==='mouse'}
    stage.setPointerCapture(e.pointerId)
   }
   hud.focus({preventScroll:true})
  }else if(e.type==='pointermove'){
   if(locked)return
   if(drag?.id!==e.pointerId)return
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   drag.distance+=Math.hypot(dx,dy)
   if(drag.distance>=5)dragged=true
   if(drag.mouse)mouseDelta(dx,dy)
   else{state.player.look(dx*.21,-dy*.21);changed=true}
   drag.x=e.clientX;drag.y=e.clientY;changed=true
  }else if(drag?.id===e.pointerId)drag=null
 }
 function lockChange(){
  if(document.pointerLockElement===stage){
   if(!state||(!pending&&!locked)){document.exitPointerLock();return}
   mode(true,true)
  }else if(relative)mode(false)
 }
 function lockError(){if(state&&pending)mode(true)}
 function lockedLook(e){
  if(state&&relative&&document.pointerLockElement===stage)mouseDelta(e.movementX,e.movementY)
 }
 function tick(dt){
  if(!state)return
  if(playing()!==lastPlay)playButton()
  if(!view.locked)view.lock(true)
  const {nav,player,draw}=state
  if(playing()||view.dirty)nav.sync()
  const now=performance.now()
  if(state.room){
   state.room.tick(dt,now)
   if(!state||!state.room.ready)return
  }
  if(locked&&!relative&&(edgeX||edgeY)){
   const angle=Math.min(.05,dt)*125*sensitivity
   player.look(angle*edgeX,-angle*edgeY);changed=true
  }
  tapTime=Math.max(0,tapTime-dt)
  if(player.update(dt,keys)){
   if(spot.value&&Math.hypot(player.pos.x-stops[+spot.value][1],player.pos.y-stops[+spot.value][2])>.25)spot.value=''
   changed=true
  }
  if(changed)camera()
  state.room?.paint(now)
  if(!canvas.hidden&&now-lastMap>85){lastMap=now;draw(player.pos)}
 }
 function stop(reason){
  if(!state)return {enabled:false}
  const {controller,previous}=state
  if(document.fullscreenElement===view.host)document.exitFullscreen().catch(()=>{})
  state.room?.close()
  state.pilot?.dispose()
  state.lights?.dispose()
  freeMouse();resetKeys();state=null;controller.abort()
  view.walkRoot.removeFromParent()
  for(const mesh of view.walkRoot.children){
   view.livePass?.decorated?.delete(mesh.material)
   mesh.geometry.dispose();mesh.material.dispose()
  }
  view.walkRoot=null
  view.camera=previous.camera
  view.orbit.enabled=previous.orbit
  view.grid.visible=previous.grid
  view.tr.enabled=previous.tool
  if(view.shade!==previous.shade)view.setShading(previous.shade)
  view.lock(shared||playing())
  hud.hidden=true
  document.body.classList.remove('walking')
  button.setAttribute('aria-pressed','false')
  if(shared){
   const panel=document.createElement('section')
   panel.id='visitEnded';panel.setAttribute('role','status')
   panel.innerHTML='<div>'+icon('Footprints',24)+'<strong>Visita finalizada</strong><p></p></div>'
   panel.querySelector('p').textContent=typeof reason==='string'?reason:'Has salido de la sala. Ya puedes cerrar esta pestaña.'
   document.body.append(panel)
  }else button.focus({preventScroll:true})
  view.layout();view.invalidate()
  return read()
 }
 function start(p){
  if(shared&&!visitToken)throw Error('Esta visita ya ha terminado.')
  prepare()
  const controller=new AbortController(),capture={signal:controller.signal,capture:true}
  view.root.updateMatrixWorld(true)
  const shell=hall(view.root,view.software)
  if(!view.software){mapHall(shell);view.surfaces?.bind(shell)}
  // Shared rooms allow swapping avatars in place. Keep the entire height
  // range clear, including the helmet, even before a taller avatar is chosen.
  const nav=walkSpace(view.root,shell,shared?2.20:1.84),player=walkPlayer(nav,matchMedia('(prefers-reduced-motion: reduce)').matches)
  try{
   if(p.x==null&&p.y==null&&!nav.recover(player.pos))throw Error('No hay espacio libre junto a la entrada.')
   player.place(p)
  }catch(e){for(const o of shell.children){o.geometry.dispose();o.material.dispose()}throw e}
  const previous={camera:view.camera,orbit:view.orbit.enabled,grid:view.grid.visible,tool:view.tr.enabled,shade:view.shade}
  state={previous,nav,player,controller,draw:floorMap(canvas,nav)}
  view.walkRoot=shell;view.scene.add(shell)
  view.camera=new T.PerspectiveCamera(65,1,.028,85)
  view.camera.up.set(0,0,1)
  view.orbit.enabled=false;view.tr.enabled=false;view.grid.visible=false
  if(view.shade!=='material')view.setShading('material')
  view.lock(true)
  spot.value=p.x!=null||p.y!=null?'':'0'
  hud.hidden=false;hud.tabIndex=-1
  document.body.classList.add('walking')
  button.setAttribute('aria-pressed','true')
  playButton();camera();view.layout();state.draw(player.pos)
  hud.focus({preventScroll:true})
  for(const k of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture','contextmenu','click'])stage.addEventListener(k,point,capture)
  for(const k of ['pointermove','pointerout'])document.addEventListener(k,fallbackLook,capture)
  stage.addEventListener('wheel',wheel,{...capture,passive:false})
  for(const k of ['keydown','keyup'])document.addEventListener(k,key,capture)
  document.addEventListener('mousemove',lockedLook,capture)
  document.addEventListener('visibilitychange',loseFocus,capture)
  window.addEventListener('blur',loseFocus,capture)
  if(shared){
   state.room=startVisit({token:visitToken,view,nav,player,hud,icon,resetKeys:loseFocus,change:()=>{spot.value='';changed=true},finish:stop})
   visitToken=''
  }else if(getPilot){
   state.pilot=mountWalkPilot({hud,icon,getPilot,resetKeys:loseFocus,context})
  }
  state.lights=walkLights({view,hud,icon,free:loseFocus,closeOther(){
   state.pilot?.minimize()
   state.room?.hideChat()
  }})
 }
 async function action(p){
  if(!p.enabled)return stop()
  if(!state)start(p)
  else if([p.x,p.y,p.yaw,p.pitch].some(k=>k!=null)){
   state.nav.sync();state.player.place(p);camera();spot.value=''
  }
  if(!shared&&p.play===false&&playing())pause()
  if(!shared&&p.play===true&&!playing())await playback()
  return read()
 }
 function toggleMouse(){if(locked||pending)freeMouse();else captureMouse()}
 // In edge mode the browser still shows a real cursor. Let the first click
 // operate the control, even when native pointer lock is unavailable.
 hud.addEventListener('click',e=>{
  if((pending||locked&&!relative)&&!e.target.closest('#walkLock,#walkCursor'))loseFocus()
 },true)
 el('Lock').onclick=el('Cursor').onclick=toggleMouse
 el('Talk').onclick=openTalk
 el('LightKey').onclick=()=>state?.lights.open()
 el('Full').hidden=!document.fullscreenEnabled||!view.host.requestFullscreen
 el('Full').onclick=async()=>{
  try{
   if(document.fullscreenElement===view.host)await document.exitFullscreen()
   else await view.host.requestFullscreen()
  }catch{el('Full').hidden=true}
 }
 document.addEventListener('fullscreenchange',()=>{
  el('Full').setAttribute('aria-pressed',String(document.fullscreenElement===view.host))
  if(state){loseFocus();view.layout()}
 })
 el('Slower').onclick=()=>adjust(-1)
 el('Faster').onclick=()=>adjust(1)
 document.addEventListener('pointerlockchange',lockChange)
 document.addEventListener('pointerlockerror',lockError)
 el('MapToggle').onclick=toggleMap
 el('Exit').onclick=stop
 el('Play').onclick=tapPlay
 spot.onchange=()=>{
  const [,x,y,yaw,pitch]=stops[+spot.value]
  resetKeys();const p={x,y,yaw,pitch}
  if(state.nav.recover(p)){state.player.place(p);camera();state.draw(state.player.pos)}
  else{spot.value='';notice('Zona temporalmente ocupada.')}
  hud.focus({preventScroll:true})
 }
 for(const b of el('Pad').children){
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(b.dataset.walkKey)}
  b.onpointercancel=b.onpointerup=b.onlostpointercapture=()=>release(b.dataset.walkKey)
 }
 button.onclick=()=>action({enabled:true}).catch(e=>notice(e.message))
 return {get active(){return !!state},tick,action,stop,read,guide:()=>state?.pilot?.open(),roomFrame:()=>state?.room?.frame()??null}
}
