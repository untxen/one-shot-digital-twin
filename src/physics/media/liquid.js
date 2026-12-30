// Position-based pressure relaxation with a compact quadratic density kernel.
// Lengths are normalized by the interparticle spacing d. Reference density is
// the sum of the three neighbor shells on a cubic lattice at that spacing.
const H=1.88,w=r=>Math.max(0,1-r/H)
const rest=6*w(1)**2+12*w(Math.SQRT2)**2+8*w(Math.sqrt(3))**2
const key=(x,y,z)=>x+65536*y+4294967296*z

export function liquid(capacity,d){
 const bins=new Map(),next=new Int32Array(capacity)
 const pairs=capacity*28,left=new Uint16Array(pairs),right=new Uint16Array(pairs)
 const h=H*d,range=h*h
 let n=0
 function neighbors(points){
  bins.clear();n=0
  for(let i=0;i<points.length;i++){
   const p=points[i],a=p.pos,x=Math.floor(a.x/h),y=Math.floor(a.y/h),z=Math.floor(a.z/h)
   // Bound work even if a very narrow nozzle spawns many overlapping parcels.
   let found=0
   search:for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(let t=-1;t<=1;t++){
    for(let j=bins.get(key(x+u,y+v,z+t));j>=0;j=next[j]){
     if(a.distanceToSquared(points[j].pos)>=range)continue
     if(n>=pairs||++found>48)break search
     left[n]=i;right[n++]=j
    }
   }
   const k=key(x,y,z)
   next[i]=bins.get(k)??-1;bins.set(k,i)
  }
 }
 function relax(points){
  for(const p of points){p.density=0;p.delta.set(0,0,0)}
  for(let k=0;k<n;k++){
   const a=points[left[k]],b=points[right[k]]
   const f=w(a.pos.distanceTo(b.pos)/d)
   a.density+=f*f;b.density+=f*f
  }
  for(const p of points)p.pressure=Math.max(0,p.density/rest-1)*.063
  for(let k=0;k<n;k++){
   const a=points[left[k]],b=points[right[k]]
   const x=a.pos.x-b.pos.x,y=a.pos.y-b.pos.y,z=a.pos.z-b.pos.z
   const r=Math.sqrt(x*x+y*y+z*z)/d
   if(r<1e-8||r>=H)continue
   // Symmetric pressure, a short-range repulsion and weak surface cohesion.
   const push=(a.pressure+b.pressure)*w(r)+.35*Math.max(0,.92-r)-.004*w(r)*Math.max(0,r-1)
   const f=push/r
   a.delta.x+=x*f;a.delta.y+=y*f;a.delta.z+=z*f
   b.delta.x-=x*f;b.delta.y-=y*f;b.delta.z-=z*f
  }
  for(const p of points)p.pos.add(p.delta.clampLength(0,.14*d))
 }
 function viscosity(points){
  for(const p of points)p.delta.set(0,0,0)
  for(let k=0;k<n;k++){
   const a=points[left[k]],b=points[right[k]]
   const f=.04*w(a.pos.distanceTo(b.pos)/d)**2
   const x=(a.vel.x-b.vel.x)*f,y=(a.vel.y-b.vel.y)*f,z=(a.vel.z-b.vel.z)*f
   a.delta.x-=x;a.delta.y-=y;a.delta.z-=z
   b.delta.x+=x;b.delta.y+=y;b.delta.z+=z
  }
  for(const p of points)p.vel.add(p.delta)
 }
 return {neighbors,relax,viscosity}
}
