import * as T from 'three'

// Secondary effects for the cylindrical MiR tank. All lengths are metres.
// The same wall samples drive the uprush, the surface foam and the air it
// entrains. None of these thin optical layers are counted as extra liquid.
const wall=.236,base=.062,ceiling=.480,rest=.062/(Math.PI*wall**2)
const cycle=240,fps=24,gravity=9.81,tau=2*Math.PI,N=112,bubbleCount=54
const wrap=(f,n=cycle)=>f-n*Math.floor(f/n)
const sat=x=>Math.min(1,Math.max(0,x))
const smooth=x=>{x=sat(x);return x*x*(3-2*x)}
const seed=i=>wrap(Math.sin(i*12.9898+7.13)*43758.5453,1)
const dir=Array.from({length:N},(_,i)=>[Math.cos(tau*i/N),Math.sin(tau*i/N)])

// Small, tileable cellular mask. Both the seams between bubbles and pinholes
// in the froth survive close-ups without adding individual geometry.
function frothMap(){
 const w=256,h=32,texels=new Uint8Array(w*h*4)
 const points=Array.from({length:32*4},(_,i)=>[seed(i+37),seed(i-170),seed(i+237)])
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const u=x/8,v=y/8
  let first=4,next=4,light=0
  for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++)for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++){
   const [dx,dy,k]=points[wrap(i,32)+32*wrap(j,4)]
   const d=(u-i-dx)**2+(v-j-dy)**2
   if(d<first){next=first;first=d;light=k}
   else if(d<next)next=d
  }
  const line=1-smooth((next-first)*3.1)
  const opacity=(.08+.68*line+.24*light)*smooth(5*Math.min(y,h-1-y)/h)
  texels.set([255,255,255,255*opacity],4*(x+y*w))
 }
 const t=new T.DataTexture(texels,w,h)
 t.wrapS=T.RepeatWrapping;t.magFilter=T.LinearFilter
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true
 return t
}

function layer(root,name,n,index,order,properties){
 const geo=new T.BufferGeometry()
 geo.setIndex(index)
 geo.setAttribute('position',new T.BufferAttribute(new Float32Array(3*n),3).setUsage(T.DynamicDrawUsage))
 const mat=new T.MeshStandardMaterial({name,transparent:true,depthWrite:false,roughness:.13,side:T.DoubleSide,...properties})
 mat.forceSinglePass=true
 const mesh=new T.Mesh(geo,mat)
 mesh.name=name;mesh.userData={kind:'Mesh',liquid:true};mesh.renderOrder=order
 root.add(mesh)
 return mesh
}

function strips(rows){
 const indices=[]
 for(let i=0;i<N;i++)for(let j=0;j<rows-1;j++){
  const a=i*rows+j,b=a+rows
  indices.push(a,b,a+1,b,b+1,a+1)
 }
 return indices
}

// Precompute one loop, including the decaying foam left at the wall after
// the crest has passed. A layer of height w²/(2g) represents velocity head.
function boundary(fluid){
 const n=N*cycle,level=new Float32Array(n),lift=new Float32Array(n),foam=new Float32Array(n)
 for(let i=0;i<N;i++){
  const [x,y]=dir[i],r=wall-.004
  for(let t=0;t<cycle;t++)level[t*N+i]=fluid.sample(t,x*r,y*r)
  let froth=0,uprush=0
  for(let t=-60;t<cycle;t++){
   const a=wrap(t-1)*N+i,b=wrap(t)*N+i,c=wrap(t+1)*N+i
   const speed=(level[c]-level[a])*.5*fps
   const w=Math.min(.91,Math.max(0,speed-.092))*smooth((level[b]-rest+.006)/.032)
   // The sheet falls back quickly. The bubbles it leaves behind last longer.
   uprush=Math.max(w*w/(2*gravity),uprush*.59)
   froth=Math.max(smooth(w/.46),froth*.805)
   if(t>=0){lift[b]=uprush;foam[b]=froth}
  }
 }
 return {lift,foam}
}

// Phase staggered parcels let each bubble change its birth location only
// while collapsed. A short entrainment pulse decays into a buoyant rise.
function air(root,foam,fluid){
 const indices=[],stride=8,period=20
 for(let i=0;i<bubbleCount;i++)for(let j=0;j<6;j++){
  const k=i*stride,a=k+j,b=k+(j+1)%6
  indices.push(k+6,a,b,k+7,b,a)
 }
 const bubbles=layer(root,'Aire_arrastrado',bubbleCount*stride,indices,3.5,{
  color:'#bde4ed',metalness:.48,roughness:.06,opacity:.8,side:T.FrontSide
 })
 const p=bubbles.geometry.attributes.position
 const events=Array.from({length:bubbleCount},(_,i)=>{
  const phase=i*period/bubbleCount
  const list=Array.from({length:cycle/period},(_,m)=>{
   const k=i+499*m,t=wrap(Math.floor(m*period+phase)-2)
   let j=0,strength=.083
   for(let q=0;q<7;q++){
    const h=Math.floor(seed(k+q*59)*N)
    if(foam[t*N+h]>strength){j=h;strength=foam[t*N+h]}
   }
   const a=tau*(j+seed(k+23)-.5)/N
   return {a,plunge:.24+.88*strength,drift:(seed(k+29)-.5)*.51,
    size:strength>.083?.0007+.0019*seed(k+33):0,rise:.126+.096*seed(k+7)}
  })
  return {phase,list}
 })
 const circle=Array.from({length:6},(_,i)=>[Math.cos(i*tau/6),Math.sin(i*tau/6)])
 function update(t){
  for(let i=0;i<bubbleCount;i++){
   // Keep the old site empty and prime the next one for two frames each.
   // USD interpolates the mesh every other frame; without this hold a tiny
   // bubble would streak across the vessel when a slot is reassigned.
   const {phase,list}=events[i],time=wrap(t-phase+2)
   const age=Math.max(0,wrap(time,period)-2)/fps
   const e=list[Math.floor(time/period)],u=1-Math.exp(-age/.084)
   const depth=e.plunge*.084*u-e.rise*age
   const size=e.size*smooth(depth/.008)*smooth((period-4-age*fps)/2.5)
   const angle=e.a+e.drift*age+.016*Math.sin(i+age*32)*u
   const r=wall-.009-.052*e.plunge*u
   const x=r*Math.cos(angle),y=r*Math.sin(angle)
   const z=base+fluid.sample(t,x,y)-Math.max(.003,depth)
   const k=i*stride
   for(let j=0;j<6;j++)p.setXYZ(k+j,x+size*circle[j][0],y+size*circle[j][1],z)
   p.setXYZ(k+6,x,y,z+size*.87);p.setXYZ(k+7,x,y,z-size*.87)
  }
 }
 return {bubbles,update}
}

export function sprayFX(root,fluid){
 const {lift,foam}=boundary(fluid)
 const film=layer(root,'Lamina_de_impacto',3*(N+1),strips(3),4.5,{
  color:'#86c8dc',metalness:.22,roughness:.067,opacity:.62
 })
 const lace=layer(root,'Espuma_de_cresta',2*(N+1),strips(2),5,{
  color:'#e1faff',metalness:.06,opacity:.87,map:frothMap()
 })
 const uv=[]
 for(let i=0;i<=N;i++)uv.push(12*i/N,0,12*i/N,1)
 lace.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 const {bubbles,update}=air(root,foam,fluid)
 const meshes=[film,lace,bubbles]
 const ribbon=film.geometry.attributes.position,top=lace.geometry.attributes.position
 const mottling=Array.from({length:N},(_,i)=>.47+.53*seed(i+153))
 let last=-1
 function setFrame(frame){
  const t=wrap(frame)
  if(t===last)return
  last=t
  const lo=Math.floor(t),hi=wrap(lo+1),a=t-lo
  for(let j=0;j<=N;j++){
   const i=j%N,[x,y]=dir[i],k=N*lo+i,m=N*hi+i
   const energy=foam[k]+a*(foam[m]-foam[k])
   const noise=mottling[i]
   const crest=(lift[k]+a*(lift[m]-lift[k]))*noise
   const r=wall-.002
   const z=fluid.sample(t,x*r,y*r)
   const h=Math.min(ceiling-z,crest)
   const foot=r-.24*h,lip=r-.39*h
   ribbon.setXYZ(3*j,x*foot,y*foot,base+z-.13*h)
   ribbon.setXYZ(3*j+1,x*r,y*r,base+z+.47*h)
   ribbon.setXYZ(3*j+2,x*lip,y*lip,base+z+h)
   // Follow the moving contact line, then disperse as the wave recedes.
   const width=.017*noise*smooth((energy-.065)/.81)
   const outer=lip-.001-.004*energy*(1-energy)
   const inner=outer-width
   const h0=fluid.sample(t,x*outer,y*outer)
   top.setXYZ(2*j,x*outer,y*outer,base+Math.min(ceiling,h0+.0017+.9*h))
   top.setXYZ(2*j+1,x*inner,y*inner,base+Math.min(ceiling,fluid.sample(t,x*inner,y*inner)+.0017+.9*h*(1-smooth(width/.003))))
  }
  update(t)
  for(const mesh of meshes){
   const g=mesh.geometry
   g.attributes.position.needsUpdate=true
   g.computeVertexNormals();g.computeBoundingSphere()
   if(g.boundingBox)g.computeBoundingBox()
  }
 }
 setFrame(0)
 return {meshes,setFrame}
}
