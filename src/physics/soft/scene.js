import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// All dimensions are local metres, +Z up. The top of the anvil is Z=0.
// The editor owns the renderer, camera, environment, lights and parent transform.
const tau=2*Math.PI
const gradient=['#336edb','#22ceea','#f7e343','#ff7628','#ee302c'].map(c=>new T.Color(c))
const heat=Array.from({length:256},(_,i)=>{
 const t=i*4/255,k=Math.min(3,Math.floor(t))
 return gradient[k].clone().lerp(gradient[k+1],t-k)
})

// Subtle concentric tool marks in the stamped steel, and a soft occlusion
// footprint at the contact patch. Neither requires a canvas or an asset URL.
function radialTexture(size,shadow=false){
 const data=new Uint8Array(size*size*4)
 for(let i=0;i<size*size;i++){
  const r=Math.hypot((i%size+.5)/size-.5,(Math.floor(i/size)+.5)/size-.5)*2
  const v=shadow?255:Math.round(225+10*Math.sin(860*r)+6*Math.sin(209*r)+5*Math.sin(137.8*i))
  data[4*i]=data[4*i+1]=data[4*i+2]=v
  data[4*i+3]=shadow?Math.round(255*Math.exp(-4.3*r*r)):255
 }
 const t=new T.DataTexture(data,size,size)
 t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
 t.anisotropy=4;t.needsUpdate=true
 return t
}

// Batch the fixed parts of each subassembly by finish, including the scale
// graduations and bolt heads, instead of drawing each fastener separately.
function batch(add){
 const parts=new Map()
 function put(mat,g){
  if(!parts.has(mat))parts.set(mat,[])
  parts.get(mat).push(g)
 }
 function box(mat,x,y,z,w,d,h){put(mat,new T.BoxGeometry(w,d,h).translate(x,y,z))}
 function cylinder(mat,r,lo,hi,x=0,y=0,n=96){
  put(mat,new T.CylinderGeometry(r,r,hi-lo,n).rotateX(Math.PI/2).translate(x,y,(lo+hi)/2))
 }
 function ring(mat,inside,outside,z,x=0,y=0,n=96){
  put(mat,new T.RingGeometry(inside,outside,n).translate(x,y,z))
 }
 function bevel(mat,lower,upper,lo,hi){
  put(mat,new T.CylinderGeometry(upper,lower,hi-lo,96,1,true).rotateX(Math.PI/2).translate(0,0,(lo+hi)/2))
 }
 function finish(){
  const meshes=[]
  for(const [mat,items] of parts){
   const g=mergeGeometries(items)
   for(const p of items)p.dispose()
   meshes.push(add(g,mat))
  }
  parts.clear()
  return meshes
 }
 return {put,box,cylinder,ring,bevel,finish}
}

function bolts(b,m,r,z,count,scale=1){
 for(let i=0;i<count;i++){
  const a=(i+.5)*tau/count,x=r*Math.sin(a),y=r*Math.cos(a)
  b.cylinder(m.dark,.014*scale,z,z+.001,x,y,20)
  b.cylinder(m.steel,.011*scale,z+.001,z+.003,x,y,20)
  b.cylinder(m.dark,.0058*scale,z+.003,z+.0034,x,y,6)
 }
}

// Angled safety tape wrapped around a cylindrical surface.
function chevrons(b,m,r,z,h,count){
 b.cylinder(m.dark,r,z,z+h)
 for(let i=0;i<count;i++){
  const g=new T.PlaneGeometry(1,1,4,1),p=g.attributes.position,n=g.attributes.normal
  for(let j=0;j<p.count;j++){
   const u=p.getX(j),v=p.getY(j),a=(i+u*.48)*tau/count+v*h/r*.8
   const x=Math.sin(a),y=-Math.cos(a)
   p.setXYZ(j,x*(r+.00085),y*(r+.00085),z+(v+.5)*h)
   n.setXYZ(j,x,y,0)
  }
  b.put(m.gold,g)
 }
}

function platen(b,m){
 b.cylinder(m.dark,.342,-.135,-.114)
 b.bevel(m.frame,.354,.38,-.115,-.098)
 b.cylinder(m.frame,.38,-.098,-.066)
 b.cylinder(m.dark,.372,-.066,-.055)
 b.cylinder(m.light,.373,-.062,-.059)
 b.cylinder(m.frame,.38,-.055,-.044)
 chevrons(b,m,.38,-.044,.027,39)
 b.cylinder(m.chrome,.381,-.017,-.011)
 b.bevel(m.steel,.381,.373,-.011,-.003)
 b.ring(m.frame,.292,.373,-.003)
 b.ring(m.chrome,.36,.363,-.0027)
 b.ring(m.dark,.292,.3,-.0026)
 b.ring(m.light,.296,.298,-.0024)
 b.bevel(m.steel,.292,.288,-.003,0)
 b.put(m.turned,new T.CircleGeometry(.288,112))
 for(const r of [.054,.139,.225,.267,.277])b.ring(m.etch,r,r+.0015,.00014)
 for(let i=0;i<48;i++){
  const major=i%6===0
  b.put(major?m.dark:m.etch,new T.PlaneGeometry(major?.0027:.0015,major?.028:.012)
   .translate(0,major?.252:.26,.00018).rotateZ(i*tau/48))
 }
 for(let i=0;i<4;i++)b.put(m.etch,new T.PlaneGeometry(.0017,.103).translate(0,.097,.00014).rotateZ(i*tau/4))
 bolts(b,m,.33,-.003,12)
}

// Seven-segment engraving on the height gauge. Values are millimetres.
const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
const strokes={a:[0,1],b:[.5,.5],c:[.5,-.5],d:[0,-1],e:[-.5,-.5],f:[-.5,.5],g:[0,0]}
function gauge(b,m,top){
 const x=-.438,y=.022
 b.box(m.frame,x+.022,y,-.089,.188,.165,.092)
 b.box(m.steel,x+.002,y,-.039,.137,.127,.01)
 b.box(m.frame,x,y,(top-.015)*.5,.115,.076,top+.055)
 b.box(m.dark,x,y-.039,top*.5,.098,.004,top+.035)
 for(const s of [-1,1]){
  b.box(m.chrome,x+s*.053,y-.039,top*.5,.006,.007,top+.036)
  b.cylinder(m.dark,.008,-.034,-.029,x+s*.05,y-.052,12)
 }
 b.box(m.steel,x,y,top+.026,.12,.08,.012)
 b.box(m.light,x,y-.041,top+.026,.086,.002,.003)
 function mark(mat,dx,z,w,h){
  b.put(mat,new T.PlaneGeometry(w,h).rotateX(Math.PI/2).translate(x+dx,y-.0413,z))
 }
 for(let i=0;i<=Math.round(top*100);i++){
  const z=i*.01,len=i%10===0?.025:i%5===0?.018:.009
  mark(m.cream,.045-len/2,z,len,i%10?.0015:.003)
  if(i%10)continue
  const label=String(i*10)
  for(let j=0;j<label.length;j++){
   const cx=.007-(label.length-j-1)*.014
   for(const id of segments[Number(label[j])]){
    const [dx,dz]=strokes[id]
    mark(m.cream,cx+dx*.009,z+dz*.009,dx?.0024:.009,dx?.008:.0024)
   }
  }
 }
 b.finish()
 // The pointer follows the lowest point of the dropped body.
 b.box(m.frame,x+.063,y,0,.026,.097,.025)
 b.box(m.light,x+.057,y-.05,0,.035,.005,.007)
 return b.finish()
}

function guides(b,m,top){
 for(const x of [-.244,.244]){
  b.cylinder(m.dark,.039,0,.009,x,0,40)
  b.cylinder(m.steel,.031,.009,.047,x,0,40)
  b.cylinder(m.dark,.027,.047,.051,x,0,40)
  b.cylinder(m.chrome,.016,.051,top,x,0,36)
  b.cylinder(m.steel,.026,top,top+.024,x,0,36)
  b.cylinder(m.dark,.011,top+.024,top+.03,x,0,6)
  b.cylinder(m.light,.0262,top+.006,top+.009,x,0,36)
 }
 b.ring(m.dark,.141,.161,.00032)
 b.ring(m.chrome,.162,.166,.00032)
}

function striker(b,m,bench){
 b.cylinder(m.chrome,.17,0,.013)
 b.bevel(m.steel,.17,.179,.013,.022)
 b.cylinder(m.steel,.179,.022,.112)
 chevrons(b,m,.18,.029,.022,22)
 b.cylinder(m.frame,.182,.056,.104)
 b.cylinder(m.chrome,.182,.103,.109)
 b.bevel(m.steel,.179,.172,.112,.12)
 b.put(m.turned,new T.CircleGeometry(.172,80).translate(0,0,.12))
 b.ring(m.etch,.106,.108,.1202)
 bolts(b,m,.139,.12,8,.84)
 if(bench)for(const x of [-.244,.244]){
  b.box(m.frame,x*.8,0,.08,.083,.061,.041)
  b.cylinder(m.frame,.039,.036,.122,x,0,36)
  for(const z of [.029,.122])b.cylinder(m.chrome,.035,z,z+.007,x,0,36)
  b.cylinder(m.light,.0394,.098,.101,x,0,36)
 }
 return b.finish()
}

// Clip two bands once in material coordinates. Their new vertices keep
// barycentric weights on the solver triangles, including at the seam.
// Updating the weights' source positions gives true deformation on both
// the hardware and software viewers, independent of texture support.
function paintBands(rest,indices,ball){
 const nodes=[],faces=[]
 let lo=Infinity,hi=-Infinity
 for(let i=2;i<rest.length;i+=3){lo=Math.min(lo,rest[i]);hi=Math.max(hi,rest[i])}
 const height=i=>rest[i*3+2]-(lo+hi)/2+(ball?.29*rest[i*3]:0)
 function clip(poly,z,sign){
  const out=[]
  for(let j=0;j<poly.length;j++){
   const a=poly[j],b=poly[(j+1)%poly.length]
   const inside=sign*(a[3]-z)>=0
   if(inside)out.push(a)
   if(inside!==(sign*(b[3]-z)>=0)){
    const t=(z-a[3])/(b[3]-a[3])
    out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2]),z])
   }
  }
  return out
 }
 for(let j=0;j<indices.length;j+=3){
  const i=indices[j],k=indices[j+1],l=indices[j+2]
  const tri=[[1,0,0,height(i)],[0,1,0,height(k)],[0,0,1,height(l)]]
  for(const [a,b] of [[-.014,.002],[.009,.014]]){
   const poly=clip(clip(tri,a,1),b,-1)
   if(poly.length<3)continue
   const base=nodes.length
   for(const [u,v,w] of poly)nodes.push([i*3,k*3,l*3,u,v,w])
   for(let p=2;p<poly.length;p++)faces.push(base,base+p-1,base+p)
  }
 }
 const g=new T.BufferGeometry(),pos=new Float32Array(nodes.length*3),normal=new Float32Array(pos.length)
 g.setIndex(faces)
 g.setAttribute('position',dynamic(pos));g.setAttribute('normal',dynamic(normal))
 return {geometry:g,update(p,n){
  for(let i=0;i<nodes.length;i++){
   const [a,b,c,u,v,w]=nodes[i]
   for(let k=0;k<3;k++){
    const j=i*3+k
    normal[j]=u*n[a+k]+v*n[b+k]+w*n[c+k]
    pos[j]=u*p[a+k]+v*p[b+k]+w*p[c+k]+.00018*normal[j]
   }
  }
  g.attributes.normal.needsUpdate=true
  moved(g)
 }}
}
const dynamic=data=>new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage)
function moved(g){
 g.attributes.position.needsUpdate=true
 g.computeBoundingSphere()
 if(g.boundingBox)g.computeBoundingBox()
}

export function createSoftRig(trial,config={}){
 const root=new T.Group()
 root.name='SoftBody';root.userData.part=true
 const materials=new Set(),geometries=new Set(),textures=new Set()
 const printOffset={polygonOffset:true,polygonOffsetFactor:-.45,polygonOffsetUnits:-2}
 function surface(name,color,metalness,roughness,extra={}){
  const mat=new T.MeshStandardMaterial({name,color,metalness,roughness,...extra})
  materials.add(mat)
  return mat
 }
 function add(geometry,material,shadow=true){
  const mesh=new T.Mesh(geometry,material)
  mesh.name=material.name;mesh.userData.softRig=true
  mesh.castShadow=mesh.receiveShadow=shadow
  geometries.add(geometry);materials.add(material)
  root.add(mesh)
  return mesh
 }
 const ball=config.mode!=='bumper',bench=config.bench!==false
 const height=config.height??(ball?.65:.42)
 const top=Math.max(.5,Math.ceil((height+(ball?.24:.36))*10)/10)
 let pointer=[],ram=[],contact
 if(bench||!ball){
  const turns=radialTexture(512)
  textures.add(turns)
  const m={
   dark:surface('Graphite',0x101925,.38,.53),
   frame:surface('Gunmetal',0x354757,.6,.35),
   steel:surface('Steel',0xabbccc,.72,.33),
   turned:surface('Machined',0xb9c9d6,.68,.38,{map:turns,roughnessMap:turns}),
   chrome:surface('Chrome',0xdce7ed,.88,.18),
   etch:surface('Engraving',0x516374,.58,.42,printOffset),
   light:surface('Indicator',0x31c8e9,.15,.3,{emissive:0x18b7e7,emissiveIntensity:1.75}),
   gold:surface('Safety',0xffb400,.12,.42),
   cream:surface('Scale',0xf3f7fa,.01,.46,printOffset)
  }
  const b=batch(add)
  if(bench){
   platen(b,m)
   if(!ball)guides(b,m,top)
   pointer=gauge(b,m,top)
   const map=radialTexture(64,true)
   textures.add(map)
   contact=add(new T.CircleGeometry(1,40),new T.MeshBasicMaterial({name:'Contact',color:0x09131f,
    map,transparent:true,opacity:.18,depthWrite:false}),false)
   contact.position.z=.00045
   contact.raycast=()=>{}
  }
  if(!ball)ram=striker(b,m,bench)
 }
 const solid=surface('Elastomer',0xff580c,.01,.4)
 const painted=surface('Reference bands',0xffedc4,0,.43,printOffset)
 const tint=surface('Strain',0xffffff,0,.57,{vertexColors:true,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})
 const mesh=new T.BufferGeometry(),xyz=new Float32Array(trial.rest.length)
 mesh.setIndex(new T.BufferAttribute(trial.indices,1))
 mesh.setAttribute('position',dynamic(xyz))
 mesh.setAttribute('normal',dynamic(new Float32Array(xyz.length)))
 mesh.setAttribute('color',dynamic(new Float32Array(xyz.length)))
 const body=add(mesh,solid)
 const bands=paintBands(trial.rest,trial.indices,ball)
 const print=add(bands.geometry,painted,false)
 print.receiveShadow=true
 const wire=add(mesh,new T.MeshBasicMaterial({name:'Elements',wireframe:true,color:0x101e2b,
  transparent:true,opacity:.46,depthWrite:false}),false)
 wire.raycast=()=>{}
 let strain=false,disposed=false
 function render(){
  if(disposed)return
  xyz.set(trial.positions)
  mesh.computeVertexNormals()
  moved(mesh)
  const bottom=ball?xyz[2]:trial.read().ramZ
  for(const part of ram)part.position.z=bottom
  for(const part of pointer)part.position.z=bottom
  if(contact){
   const gap=ball?Math.max(0,bottom):0
   contact.scale.setScalar((ball?.145:.254)+Math.min(.11,gap*.42))
   contact.material.opacity=.2/(1+gap*7)
  }
  if(strain){
   const color=mesh.attributes.color,s=trial.strain
   for(let i=0;i<color.count;i++){
    const c=heat[Math.round(T.MathUtils.clamp(s?.[i]||0,0,1)*255)]
    color.setXYZ(i,c.r,c.g,c.b)
   }
   color.needsUpdate=true
  }else bands.update(xyz,mesh.attributes.normal.array)
 }
 function setStrain(enabled){
  strain=!!enabled
  wire.visible=strain;print.visible=!strain
  body.material=strain?tint:solid
  render()
 }
 setStrain(!!config.strain)
 return {root,render,setStrain,dispose(){
  if(disposed)return
  disposed=true
  root.removeFromParent()
  for(const g of geometries)g.dispose()
  for(const m of materials)m.dispose()
  for(const t of textures)t.dispose()
  root.clear()
 }}
}
