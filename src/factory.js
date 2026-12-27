import * as T from 'three'
import {unzlibSync,strFromU8} from 'fflate'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {group} from './robot.js'
import {makeRobot} from './kinematics.js'
import {lamp,studio} from './lighting.js'
const V=T.Vector3,Q=T.Quaternion,M=T.Matrix4,pi=Math.PI,zup=new V(0,0,1)
const frames=480
const mats={
 concrete:['#9ca8af',.09,.55],joint:['#626e75',.2,.7],wall:['#d4d7d2',.08,.72],panel:['#526877',.38,.42],
 floor:['#4b696d',.18,.54],lane:['#3d4c56',.12,.62],walk:['#367f79',.08,.5],wood:['#bb8556',.06,.75],
 steel:['#a6b5c3',.78,.31],polish:['#d4e0ea',.83,.21],zinc:['#687c89',.66,.35],dark:['#293846',.51,.35],tire:['#151c25',.04,.7],
 white:['#edf0e9',.23,.29],red:['#d3202e',.3,.28],wine:['#8e1423',.29,.35],orange:['#f68717',.25,.33],yellow:['#ffbd12',.22,.33],
 blue:['#1666ab',.26,.32],teal:['#038c99',.24,.31],glass:['#244552',.36,.1],paper:['#bc874f',.02,.84],tape:['#dca95e',.02,.34],
 kraft:['#a57040',.01,.91],flute:['#634529',.04,.83],label:['#e9e6d9',.01,.66],ink:['#282422',.03,.8],scarlet:['#c72029',.03,.74],
 soda:['#351919',.15,.12],clear:['#6dabb6',.31,.12],window:['#b5daf2',.12,.2,.43],lamp:['#fff5dc',.2,.24,2.4],
 mint:['#25ff9d',.04,.24,1.3],cyan:['#42e4ff',.1,.22,1.2],stop:['#ff3339',.12,.35,.85],led:['#ffc051',.1,.25,.85],
 grate:['#2a3841',.39,.7],charcoal:['#3b454d',.08,.67],stripe:['#ecddab',0,.55],rubber:['#1b2431',.12,.64]
}
export const views=[
 ['Vista general',[16,-33,22],[0,.1,1.7],40],
 ['Llenado',[-.7,-6.8,3.8],[-4.8,.2,1.65],49],
 ['Embalaje',[6,-5.7,3.2],[1.45,.25,1.4],47],
 ['Robots',[6.47,-.91,3.08],[8.99,1.09,1.14],48],
 ['CNC',[-.8,2.1,2.3],[-3.2,6.1,1.65],56],
 ['Depósitos',[-6.3,-4.8,5.3],[-11.3,3.3,2.5],47],
 ['Logística',[1.9,-9.6,2.4],[-3.3,-5.7,.85],54],
 ['Almacén',[9.5,-1.7,3.8],[11.3,6,2],55],
 ['Impacto · MiR 100',[-.91,-10.07,1.75],[.98,-6.83,.49],47]
]
export function factoryCamera(view,id=0,slide=0){
 const c=view.camera,[,eye,aim,fov]=views[id]||views[0]
 if(!c.isPerspectiveCamera)return
 const dir=new V(...eye).sub(new V(...aim))
 if(!id)dir.multiplyScalar(Math.max(1,1.46/(c.aspect||1)))
 if(id===3||id===8)dir.multiplyScalar(Math.max(1,.86/(c.aspect||1)))
 dir.applyAxisAngle(zup,slide*.17).multiplyScalar(1-.055*slide)
 view.orbit.target.fromArray(aim);c.position.copy(view.orbit.target).add(dir)
 c.near=.04;c.far=350;c.fov=fov;c.zoom=1;c.updateProjectionMatrix();view.orbit.update();view.invalidate()
}
export async function factory(){
 const res=await fetch('./plant.bin?v=1.0.0')
 if(!res.ok)throw Error('Falta el paquete de la planta.')
 return buildPlant(new Uint8Array(await res.arrayBuffer()))
}
// A single instanced decal layer in the viewport. No fake shadow planes enter
// the exported USD stage, body bounds, scene graph, picking or ray tracer.
export function factoryShadows(view){
 if(view.software)return null
 const dim=64,texels=new Uint8Array(dim*dim*4)
 for(let y=0;y<dim;y++)for(let x=0;x<dim;x++){
  const u=(x+.5)*2/dim-1,v=(y+.5)*2/dim-1
  const r=Math.pow(u**4+v**4,.25),falloff=Math.max(0,1-r)
  texels.set([9,13,19,Math.round(152*falloff*falloff*(3-2*falloff))],(y*dim+x)*4)
 }
 const texture=new T.DataTexture(texels,dim,dim)
 texture.magFilter=texture.minFilter=T.LinearFilter;texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true
 const mat=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.85,depthWrite:false,toneMapped:false})
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,512)
 mesh.name='Contact shadows';mesh.frustumCulled=false;mesh.renderOrder=1;mesh.count=0
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 view.scene.add(mesh)
 const m=new M(),center=new V(),scale=new V(),rot=new Q()
 function update(){
  mesh.visible=view.shade!=='wire'&&view.doc.lighting.shadows
  if(!mesh.visible)return
  let count=0
  view.root.traverseVisible(o=>{
   const points=o.userData.contactShadows
   if(!points)return
   o.updateWorldMatrix(true,false)
   const e=o.matrixWorld.elements
   rot.setFromAxisAngle(zup,Math.atan2(e[1],e[0]))
   for(const [x,y,z,w,d] of points){
    if(count===mesh.instanceMatrix.count)break
    center.set(x,y,z).applyMatrix4(o.matrixWorld)
    const height=o.userData.body?.mode==='dynamic' ? .18 : 0
    const close=T.MathUtils.clamp(1-(center.z-height)*1.9,0,1)
    if(!close)continue
    center.z=Math.abs(center.y+5.94)<2.06?.026:(center.x<-8.95&&center.y>.48?.045:.011)
    scale.set(w*Math.hypot(e[0],e[1],e[2])*close,d*Math.hypot(e[4],e[5],e[6])*close,1)
    mesh.setMatrixAt(count++,m.compose(center,rot,scale))
   }
  })
  mesh.count=count;mesh.instanceMatrix.needsUpdate=true
 }
 function dispose(){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();mat.dispose();texture.dispose()}
 update()
 return {update,dispose}
}
export function buildPlant(data){
 const library=JSON.parse(strFromU8(unzlibSync(data)))
 const root=group(''),world=group('World',root),batches=new Map(),templates=new Map(),paint={}
 for(const [name,[color,metalness,roughness,glow]] of Object.entries(mats)){
  const m=paint[name]=new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide})
  if(glow){m.emissive.set(color);m.emissiveIntensity=glow}
  m.name='NOVA_'+name
 }
 const cell=(n,x=0,y=0,z=0,p=world,a=0)=>{const o=group(n,p,[x,y,z]);o.rotation.z=a;o.userData.part=true;return o}
 const cache=(key,f)=>{if(!templates.has(key))templates.set(key,f());return templates.get(key)}
 let owner
 function shadow(x,y,z,w,d){
  owner.userData.contactShadows??=[]
  owner.userData.contactShadows.push([x,y,z,w,d])
 }
 function put(g,k,x=0,y=0,z=0,w=1,d=1,h=1,rx=0,ry=0,rz=0){
  if(!batches.has(owner))batches.set(owner,new Map())
  const batch=batches.get(owner)
  if(!batch.has(k))batch.set(k,{p:[],n:[],i:[]})
  const a=batch.get(k),start=a.p.length/3,m=new M().compose(new V(x,y,z),rx instanceof Q?rx:new Q().setFromEuler(new T.Euler(rx,ry,rz,'ZYX')),new V(w,d,h))
  const N=new T.Matrix3().getNormalMatrix(m),{position:p,normal:n}=g.attributes,v=new V()
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i).applyMatrix4(m);a.p.push(v.x,v.y,v.z)
   v.fromBufferAttribute(n,i).applyNormalMatrix(N);a.n.push(v.x,v.y,v.z)
  }
  if(g.index)for(const i of g.index.array)a.i.push(start+i)
  else for(let i=0;i<p.count;i++)a.i.push(start+i)
 }
 const block=new T.BoxGeometry()
 const box=(k,x,y,z,w,d,h,a=0)=>put(block,k,x,y,z,w,d,h,0,0,a)
 const soft=(k,x,y,z,w,d,h,r=.05)=>put(cache([w,d,h,r].join(),()=>new RoundedBoxGeometry(w,d,h,1,r)),k,x,y,z)
 const cyl=(k,x,y,z,r,h,axis='z',sides=20,rat=1)=>put(cache('c'+sides+':'+rat,()=>new T.CylinderGeometry(rat,1,1,sides)),k,x,y,z,r,h,r,axis==='z'?pi/2:0,0,axis==='x'?-pi/2:0)
 function pipe(k,a,b,r,n=10){
  const u=new V(...a),v=new V(...b),dir=v.clone().sub(u),l=dir.length()
  if(!l)return
  u.lerp(v,.5)
  put(cache('tube'+n,()=>new T.CylinderGeometry(1,1,1,n)),k,u.x,u.y,u.z,r,l,r,new Q().setFromUnitVectors(new V(0,1,0),dir.normalize()))
 }
 function ring(k,x,y,z,r,t){
  put(cache('ring'+r+','+t,()=>new T.TorusGeometry(r,t,6,36)),k,x,y,z)
 }
 function lettering(text,x,y,z,width,height,k='white',side='front'){
  const font=library.letters
  const g=cache('letters'+text,()=>{
   const path=new T.ShapePath(),shapes=[]
   let x=0
   for(const c of text){
    const [advance,loops]=font[c]||font[' ']
    if(loops.length){
     const path=new T.ShapePath()
     for(const pts of loops){
      path.moveTo(x+pts[0][0],pts[0][1])
      for(const p of pts.slice(1))path.lineTo(x+p[0],p[1])
      path.currentPath.closePath()
     }
     shapes.push(...path.toShapes(false))
    }
    x+=advance+48
   }
   const a=new T.ShapeGeometry(shapes);a.computeBoundingBox();const s=a.boundingBox.getSize(new V())
   return a.center().scale(1/s.x,1/s.y,1)
  })
  put(g,k,x,y,z,width,height,1,side==='floor'?0:pi/2,0,side==='left'?pi/2:0)
 }
 function source(key,name,x,y,z,angle=0,scale=1,parent=world){
  const before=owner,o=owner=cell(name,x,y,z,parent,angle),item=library[key]
  o.userData.provenance={url:item.meta.url,license:item.meta.license,author:'NVIDIA'}
  parts(key,item,0,0,0,null,scale)
  const footprint={fork:[2.3,4.2],jack:[1.14,2.24],cone:[.31,.31],crate:[.93,.72],safety:[.28,.28]}[key]
  if(footprint)shadow(0,0,0,footprint[0]*scale,footprint[1]*scale)
  if(parent===store||parent===logistics)collider(o,'fixed',20)
  owner=before;return o
 }
 function collider(o,mode,mass,shape='box',half,offset){
  o.userData.body={mode,mass,shape,friction:.57,bounce:.09,half,offset}
 }
 function parts(key,item,x=0,y=0,z=0,tint=null,scale=1){
  const [w,d,h]=Array.isArray(scale)?scale:[scale,scale,scale]
  item.result.forEach(({vertices,triangles,color},i)=>{
   const g=cache(key+'/'+i,()=>{
    const a=new T.BufferGeometry()
    a.setAttribute('position',new T.Float32BufferAttribute(vertices.map(v=>v*.00001),3));a.setIndex(triangles);a.computeVertexNormals();return a
   })
   put(g,typeof tint==='function'?tint(color,i):tint||color,x,y,z,w,d,h)
  })
 }
 // The meshes in plant.bin are centred on the horizontal plane with z-min=0.
 function fitted(key,x,y,z,w,d,h,tint){
  const item=library[key]
  if(!item)return false
  const dims=item.size
  owner.userData.provenance??={url:item.meta.url,license:item.meta.license,author:'NVIDIA'}
  parts(key,item,x,y,z,tint,[w/dims[0],d/dims[1],h/dims[2]])
  return true
 }
 function finish(){
  for(const [o,parts] of batches)for(const [k,a] of parts){
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(a.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));g.setIndex(a.i)
   const m=paint[k];if(!m)throw Error('Acabado desconocido '+k)
   const mesh=new T.Mesh(g,m);mesh.name='Geo_'+k;mesh.userData.kind='Mesh';o.add(mesh)
  }
  batches.clear()
 }
 function animate(o,steps){
  o.userData.keys=steps.map(([frame,x,y,z,a=0])=>({frame,p:[x,y,z],q:new Q().setFromAxisAngle(zup,a).toArray(),s:o.scale.toArray()}))
  const key=o.userData.keys[0];o.position.fromArray(key.p);o.quaternion.fromArray(key.q)
 }
 function rotate(o,turns){
  const n=Math.abs(turns)*12
  animate(o,Array.from({length:n+1},(_,i)=>[frames*i/n,...o.position.toArray(),i/n*turns*pi*2]))
 }
 function beacon(x,y,z){
  cyl('dark',x,y,z+.09,.035,.18,'z',8)
  for(const [i,k] of ['mint','led','wine'].entries()){cyl(k,x,y,z+.22+i*.082,.057,.073,'z',12);cyl('dark',x,y,z+.26+i*.082,.058,.01,'z',12)}
 }
 function hmi(x,y,z,w=.56){
  box('dark',x,y,z,w,.16,.51);box('glass',x,y-.085,z+.043,w*.84,.025,.28)
  box('cyan',x,y-.102,z+.13,w*.7,.018,.026)
  for(let i=0;i<5;i++)box(i%3===0?'mint':'blue',x+(i-2)*w*.12,y-.102,z-.01,.034,.018,.03+.065*(i%3))
  for(let i=0;i<4;i++)cyl(['red','mint','white','yellow'][i],x+(i-1.5)*w*.19,y-.11,z-.172,.032,.04,'y',10)
 }
 let lineNo=0
 function fence(x,y,length,side=false,height=1.7){
  const parent=owner,line=cell('Resguardo_'+(++lineNo),x,y,0,parent,side?pi/2:0)
  const count=Math.ceil(length/2.2),pitch=length/count,half=pitch/2
  for(let i=0;i<count;i++){
   const gate=count>1&&i===0&&height>=1.55
   owner=cell((gate?'Puerta_':'Panel_')+(i+1),pitch*(i+.5),0,0,line)
   // The SimReady guard includes a right-hand post, clamps and a welded mesh.
   // Matching the post pitch avoids doubled uprights between adjacent panels.
   const real=fitted('guard',.025*pitch/1.85,0,0,1.89915*pitch/1.85,.14886,height)
   if(!real){
    for(let t=-half+.06;t<half;t+=.053)box('grate',t,0,height*.55,.005,.005,height*.89)
    for(let z=.19;z<height;z+=.095)box('grate',0,-.004,z,pitch,.005,.005)
   }
   for(const a of [-1,1]){
    if((a<0&&i===0)||(a>0&&!real)){
     box('yellow',a*half,0,height*.5,.056,.055,height)
     box('grate',a*half,0,height,.06,.06,.015)
     box('yellow',a*half,0,.009,.152,.151,.018)
     for(const u of [-1,1])for(const v of [-1,1])cyl('zinc',a*half+u*.049,v*.049,.022,.012,.014,'z',6)
    }
    if(!i||a>0)shadow(a*half,0,0,.44,.44)
   }
   shadow(0,0,0,pitch*1.31,.27)
   // Only the narrow barrier has volume. The interior of each work cell is free.
   collider(owner,'fixed',28,'box',[half,.034,height*.5],[0,0,height*.5])
   if(!gate)continue
   for(const a of [-1,1]){
    box('yellow',a*(half-.054),0,height*.54,.043,.049,height*.91)
    box('yellow',0,0,a>0?height-.039:.165,pitch-.086,.05,.055)
   }
   for(const h of [.305,height-.269]){
    box('grate',-half+.03,-.034,h,.116,.029,.087)
    cyl('zinc',-half+.018,-.057,h,.018,.115,'z',10)
   }
   box('yellow',half-.142,0,.97,.181,.069,.256)
   box('rubber',half-.112,-.05,.97,.092,.057,.168)
   for(const a of [-1,1])box('grate',half-.18,-.057,.97+a*.093,.112,.127,.026)
   cyl('steel',half-.216,-.113,.97,.017,.19,'z',10)
   box('mint',half-.11,-.081,1.025,.056,.008,.016)
   // Warning plaque visible from either side of the door.
   const h=height-.345
   box('label',0,0,h,.35,.048,.29)
   for(const s of [-1,1]){
    cyl('ink',0,s*.026,h+.014,.138,.006,'y',3)
    cyl('yellow',0,s*.03,h+.014,.116,.004,'y',3)
    box('ink',0,s*.034,h+.034,.017,.006,.062)
    cyl('ink',0,s*.034,h-.018,.012,.006,'y',10)
    box('scarlet',0,s*.026,h-.109,.336,.006,.043)
   }
  }
  owner=parent
 }
 function bollard(x,y){
  shadow(x,y,0,.54,.54)
  cyl('dark',x,y,.04,.16,.08,'z',10)
  cyl('yellow',x,y,.49,.092,.89,'z',12)
  for(const h of [.62,.81])cyl('tire',x,y,h,.094,.084,'z',12)
 }
 const graphic=new T.PlaneGeometry(1,1)
 const sticker=(k,x,y,z,w,h,angle=0)=>put(graphic,k,x,y,z,w,h,1,pi/2,0,angle)
 let cartonNo=0
 function carton(x,y,z,w=.57,d=.39,h=.32,brand=false,hero=false){
  const serial=++cartonNo
  const tone=serial%5===1?'kraft':'paper'
  fitted('parcel',x,y,z,w,d,h,c=>c==='paper'?tone:c)
  // Flat graphics remain separate editable material groups on the USD mesh.
  const front=y-d*.5-.0016,code=x+w*.242,mid=z+h*.526
  sticker('label',code,front,mid,.294*w,.375*h)
  sticker('ink',code-.03*w,front-.0008,mid+h*.116,.196*w,.022*h)
  sticker('ink',code-.071*w,front-.0008,mid+h*.064,.114*w,.011*h)
  const bars=hero?23:12
  for(let i=0;i<bars;i++){
   const gap=.244*w/bars
   sticker('ink',code+(i-(bars-1)*.5)*gap,front-.0008,mid-.055*h,gap*(.28+((serial*5+i*13)%7)*.07),.134*h)
  }
  if(brand){
   sticker('scarlet',x-w*.198,front,z+.591*h,w*.4,h*.238)
   lettering('NOVA',x-w*.198,front-.0013,z+.592*h,w*.33,h*.126,'label')
   sticker('scarlet',x,front,z+.173*h,w*.957,h*.068)
  }
  if(!hero)return
  // Tape overlap, flap seam and side marks for parcels seen at arm's length.
  put(graphic,'flute',x,y,z+h+.0008,w*.975,.0019,1)
  for(const s of [-1,1]){
   put(graphic,'flute',x+s*w*.481,y,z+h+.001,.0016,d*.932,1)
   const side=x+s*(w*.5+.002)
   sticker('ink',side,y+d*.242,z+.585*h,.196*d,.018*h,pi/2)
   for(const a of [-1,1]){
    const u=y+(.242+a*.048)*d
    sticker('ink',side,u,z+.68*h,.013*d,.157*h,pi/2)
    for(const dir of [-1,1])pipe('ink',[side,u,z+.76*h],[side,u+dir*.035*d,z+.727*h],h*.006,4)
   }
   sticker('flute',side,y-d*.256,z+.267*h,.18*d,.027*h,pi/2)
   sticker('flute',side,y-d*.256,z+.214*h,.18*d,.01*h,pi/2)
  }
  lettering('07 / '+(100+serial),x-w*.238,front-.001,z+.36*h,w*.27,h*.069,'ink')
  if(!brand)lettering('NOVA',x-w*.197,front,z+.59*h,w*.34,h*.133,'ink')
  put(graphic,'label',x-w*.222,y-d*.242,z+h+.001,w*.238,d*.214,1,0,0,.045)
  for(let n=0;n<11;n++)put(graphic,'ink',x+w*(-.3+n*.015),y-d*.245,z+h+.002,w*(n%3===0?.008:.004),d*.106,1,0,0,.045)
 }
 const building=cell('01_Nave_industrial'),logistics=cell('02_Logistica'),bottling=cell('03_Embotellado'),packing=cell('04_Envasado'),robots=cell('05_Robotica'),shop=cell('06_Taller_CNC'),store=cell('07_Almacen'),plant=cell('08_Procesos'),illum=cell('09_Iluminacion')
 owner=cell('Pavimento',0,0,0,building)
 box('dark',0,0,-.245,30.4,20.4,.42);box('concrete',0,0,-.055,30,20,.11)
 for(let i=-14;i<15;i+=2)box('joint',i,0,.001,.012,20,.002)
 for(let i=-8;i<10;i+=2)box('joint',0,i,.001,30,.012,.002)
 box('lane',0,-5.94,.004,29.9,3.98,.006)
 box('walk',0,-8.93,.004,29.9,1.1,.006)
 for(const y of [-9.52,-8.33,-7.85,-4.04])box(y< -8?'white':'yellow',0,y,.01,29.9,.072,.012)
 for(let x=-14.4;x<=14.4;x+=1.3)box('stripe',x,-5.94,.009,.68,.054,.009)
 for(let x of [-10.05,9.3])for(let i=0;i<11;i++)box('white',x,-7.64+i*.34,.014,1.36,.16,.012)
 for(let x of [-13,-5,4,12.2])for(let i of [-1,1]){
  const y=-5.94+i*.92
  box('yellow',x,y,.016,.78,.087,.014)
  for(const j of [-1,1])box('yellow',x+.325*i,y+j*.123,.016,.43,.09,.014,-i*j*.68)
 }
 for(let x of [-5,3.7])lettering('AMR',x,-7.39,.023,1.27,.41,'white','floor')
 for(let x of [-10,0,10])lettering('NOVA   /   07',x,-8.92,.025,2.55,.37,'white','floor')
 // The two open façades keep the entire process accessible to the camera.
 owner=cell('Estructura_acero',0,0,0,building)
 box('wall',0,10.05,3.9,30.3,.23,7.8);box('wall',-15.06,0,3.9,.24,20.3,7.8)
 for(let i=0;i<118;i++)box('white',-14.85+i*.253,9.91,4.7,.029,.035,6.18)
 for(let i=0;i<74;i++)box('white',-14.91,-9.86+i*.27,4.7,.045,.02,6.18)
 for(const [h,m,k] of [[.8,1.6,'panel'],[1.66,.12,'red'],[4.8,.1,'zinc'],[7.73,.27,'dark']]){
  box(k,0,9.84,h,30,.13,m);box(k,-14.83,0,h,.14,20,m)
 }
 for(let i=0;i<=6;i++){
  const x=-14.7+i*4.9
  box('dark',x,9.56,3.93,.26,.4,7.86)
  for(const a of [-1,1])box('zinc',x,9.56+a*.2,3.9,.39,.052,7.8)
  box('yellow',x,9.42,.58,.41,.42,1.15)
  if(i<6){
   box('panel',x+2.45,9.69,6.24,4.4,.11,1.91)
   for(let j=0;j<5;j++)for(let r=0;r<2;r++)box('window',x+.75+j*.85,9.606,5.84+r*.83,.797,.064,.78)
  }
 }
 for(let i=0;i<5;i++){
  const y=-9.56+4.77*i
  box('dark',-14.56,y,3.92,.41,.25,7.86)
  if(i<4)for(let j=0;j<5;j++)for(let r=0;r<2;r++)box('window',-14.715,y+.66+j*.86,5.68+r*.94,.072,.8,.86)
 }
 for(const y of [6.8,9.1]){
  for(const z of [7.05,7.78])box('zinc',0,y,z,29.9,.145,.12)
  for(let i=0;i<32;i++)pipe('zinc',[-14.8+i*.925,y,7.1+i%2*.62],[-14.8+(i+1)*.925,y,7.1+(1-i%2)*.62],.043,6)
 }
 for(let x=-14.5;x<15;x+=2.42){
  box('dark',x,8,7.73,.135,4.1,.16)
  for(const y of [5.92,6.95])pipe('dark',[x,y,7.66],[x,y,7.25],.018)
  box('white',x,6.45,7.22,.26,1.54,.085)
  box('lamp',x,6.45,7.16,.19,1.41,.03)
 }
 for(let i=0;i<3;i++){
  const y=8.91-i*.32
  cyl(['red','steel','blue'][i],0,y,5.03,.095,29.4,'x',14)
  for(let x=-14;x<15;x+=2)cyl('dark',x,y,5.03,.108,.095,'x',12)
 }
 for(let j=0;j<2;j++){
  const x=1.72+j*4.38
  box('dark',x,9.58,2.28,4.05,.28,4.56)
  box('steel',x,9.4,2.12,3.65,.14,4.24)
  for(let i=0;i<25;i++)box('zinc',x,9.32,.1+i*.167,3.58,.03,.021)
  for(let i=-1;i<=1;i++)box('glass',x+i*.99,9.29,1.82,.76,.045,.33)
  box('red',x,9.19,4.49,3.79,.16,.52)
  lettering('DOCK 0'+(j+1),x,9.098,4.49,1.88,.245)
  for(let s of [-1,1])bollard(x+s*1.95,8.82)
 }
 box('red',-6.92,8.65,5.68,8.15,.32,1.9)
 box('wine',-6.92,8.485,4.87,8.13,.05,.22)
 lettering('NOVA COLA',-6.92,8.454,5.77,6.99,1.03)
 lettering('BOTTLING    /    LINE 07',-6.91,8.435,5.05,4.65,.19,'white')
 for(const y of [-7,-2.36,2.32,7.04]){
  box('red',-14.65,y,3.63,.18,2.9,.9)
  lettering('LINE 07',-14.55,y,3.63,2.31,.47,'white','left')
 }
// Stainless preparation tanks with manways, jacket rings, gauges and supply headers.
 owner=cell('Bateria_de_mezcla',0,0,0,plant)
 box('floor',-11.7,4.41,.016,5.55,7.88,.027)
 for(const x of [-14.45,-8.97])box('yellow',x,4.4,.039,.07,7.84,.022)
 for(const [i,[x,y,r,H]] of [[-13.2,6.45,1.08,4.35],[-10.48,6.45,1.16,4.65],[-13.2,3.38,1.04,3.84],[-10.54,3.44,1.09,3.89]].entries()){
  owner=cell('Tanque_T0'+(i+1),x,y,0,plant)
  shadow(0,0,-.04,3.8,3.8)
  for(const a of [-1,1])for(const b of [-1,1]){
   shadow(a*.54,b*.54,-.04,.7,.7)
   cyl('steel',a*.54,b*.54,.47,.081,.87)
   cyl('dark',a*.54,b*.54,.072,.155,.084)
  }
  cyl('zinc',0,0,.7,r*.48,.6,'z',36,2.06)
  cyl('steel',0,0,H/2+.5,r,H-1,'z',48)
  cyl('polish',0,0,H+.125,r,.25,'z',48,.62)
  cyl('steel',0,0,H+.29,r*.62,.102,'z',40)
  for(let z of [1.01,1.1,H*.58,H-.07,H])ring('polish',0,0,z,r,.034)
  cyl('zinc',0,0,H+.39,.34,.1);cyl('steel',0,0,H+.5,.25,.17)
  cyl('blue',0,0,H+.69,.21,.26)
  box('red',0,-r-.012,2.42,.85,.042,.48);lettering('T0'+(i+1),0,-r-.044,2.42,.53,.27)
  for(let j=0;j<2;j++){
   const vy=-r*.73,ux=r*.78+j*.15
   cyl('polish',ux,vy,2.07,.057,3.51)
   for(let z of [1.19,2.96]){cyl('zinc',ux,vy,z,.087,.094);box(j?'red':'blue',ux,vy-.12,z,.13,.24,.055)}
  }
  for(const z of [1.52,3.16]){cyl('dark',-.31,-r,z,.15,.13,'y');cyl('white',-.31,-r-.073,z,.127,.03,'y');pipe('dark',[-.31,-r-.097,z],[-.25,-r-.097,z+.075],.009,6)}
  cyl('steel',-.63,0,5.23-(5.23-H)/2,.063,5.23-H)
 }
 owner=cell('Colector_de_proceso',0,0,0,plant)
 for(const [i,k] of ['steel','blue','red'].entries()){
  const y=1.47+.235*i,z=4.46+i*.075
  cyl(k,-8.74,y,z,.073,9.37,'x',14)
  cyl(k,-4.06,y,(z+1)/2,.073,z-1)
  for(let x=-13;x< -4;x+=1.17)cyl('zinc',x,y,z,.095,.082,'x',12)
 }
 for(let y of [6.45,3.38])cyl('steel',-12.47,y,5.23,.09,3.06,'x')
 for(let x of [-13.83,-11.11])cyl('steel',x,4.05,5.23,.083,4.85,'y')
 for(let x of [-12.9,-9.6,-5.1]){box('dark',x,2.12,2.74,.092,.13,5.45);box('dark',x,1.74,4.31,.1,1.18,.1)}
 fence(-14.2,1.05,5.34,false,1.12)
 function belt(name,x,y,length,width,z,parent,rollers=false){
  owner=cell(name,x,y,z,parent)
  shadow(0,0,-z,length*1.33,width*2.7)
  const feedLift=rollers?1.31:0
  collider(owner,'fixed',100,'box',[(length-feedLift)/2,width/2,.128],[feedLift/2,0,-.128])
  const r=width/2
  if(rollers&&library.conveyor){
   // Roller surface at 769 mm on the source frame, with independent photoeyes.
   const count=Math.round(length/2),step=length/count
   for(let i=0;i<count;i++){
    const u=-length/2+step*(i+.5)
    fitted('conveyor',u,0,-z,step,width*1.14581/.894,z*1.16633/.769)
    for(let s of [-1,1]){
     box('steel',u,s*(r+.048),.136,step,.038,.049)
     box('tire',u,s*(r+.052),.169,step,.046,.023)
     box('grate',u+step*.422,s*(r+.038),.21,.087,.11,.271)
     box(i%2===0?'mint':'cyan',u+step*.422,s*(r+.094),.283,.048,.009,.021)
     shadow(u,s*r,-z,step*1.72,.44)
    }
    box('label',u,-r-.134,-.198,.287,.014,.095)
    lettering('CV-0'+(i+1),u,-r-.143,-.198,.225,.045,'ink')
    cyl('red',u-.45,-r-.144,-.149,.045,.093,'y',12)
    cyl('yellow',u-.45,-r-.12,-.149,.075,.026,'y',12)
   }
   return
  }
  box('tire',0,0,-.055,length,width,.11)
  for(const s of [-1,1]){
   box('steel',0,s*r,-.137,length,.085,.275)
   box('dark',0,s*r,-.189,length+.02,.109,.032)
   for(const a of [.115,.245])box('polish',0,s*(r-.033),a,length,.035,.038)
  }
  for(let x=-length/2+.38;x<length/2;x+=1.22){
   for(const s of [-1,1]){
    shadow(x,s*r,-z,.58,.54)
    box('zinc',x,s*r,.032,.05,.052,.5)
    box('dark',x,s*r,-z*.555,.1,.105,z*.85)
    cyl('tire',x,s*r,.038-z,.105,.07,'z',8)
    box('steel',x,s*r,-.104,.13,.116,.17)
    box('dark',x,s*r,-.104,.05,.13,.04)
    for(const a of [-1,1])cyl('polish',x+a*.048,s*(r+.061),-.114,.012,.013,'y',6)
   }
   box('zinc',x,0,.25-z,.078,width,.072)
  }
  for(const i of [-1,1]){
   cyl('blue',i*(length/2-.23),-r-.19,-.224,.145,.32,'y',12)
   cyl('zinc',i*(length/2-.23),-r-.36,-.224,.104,.04,'y',12)
  }
 }
 belt('Cinta_envases',-4.72,0,17.92,.76,1.02,bottling)
 belt('Cinta_paquetes',8.51,0,9.22,1.02,1.025,packing,true)
 function bottle(x,y,z,filled=true,marked=true,cap=true){
  const k=filled?'soda':'clear'
  cyl(k,x,y,z+.155,.086,.306,'z',10)
  cyl(k,x,y,z+.342,.086,.073,'z',10,.45)
  cyl(k,x,y,z+.399,.038,.057,'z',10)
  if(marked){
   cyl('red',x,y,z+.192,.088,.129,'z',10)
   box('white',x,y-.085,z+.196,.082,.01,.024,-.1)
  }
  if(cap)cyl('red',x,y,z+.44,.045,.045,'z',10)
 }
 function sections(x,len,amount,fn,prefix,parent){
  const step=len/amount
  for(let i=0;i<amount;i++){
   const o=owner=cell(prefix+(i+1),0,0,0,parent)
   fn(i)
   const start=x+step*i
   const samples=[]
   for(let n=0;n<8;n++){samples.push([60*n,start,0,0],[60*n+59.995,start+step,0,0])}
   samples.push([frames,start,0,0]);animate(o,samples)
  }
 }
 const bottles=cell('Flujo_Botellas',0,0,0,bottling)
 for(const [id,x,l,count] of [[1,-13.6,6.48,6],[2,-7.12,5.4,5],[3,-1.72,3.24,3],[4,1.52,2.16,2]])sections(x,l,count,()=>{
  for(let j=0;j<5;j++)for(const y of [-.114,.114])bottle(j*.216,y,1.026,id>=3,id===4,id>=3)
 },'Lote_'+id+'_',bottles)
 for(const [idx,x,title] of [[1,-7.03,'RINSE'],[2,-2.36,'FILL']]){
  const y=.5
  const head=cell('Carrusel_0'+idx, x,y,0,bottling)
  owner=head
  collider(head,'fixed',620,'box',[1.58,1.465,.45],[0,0,.51])
  shadow(0,0,0,5.4,5.2)
  soft('white',0,0,.51,3.16,2.93,.89,.081)
  box('red',0,-1.48,.65,3,.035,.18)
  for(const u of [-1.23,-.47,.34,1.17]){
   box('zinc',u,-1.48,.42,.015,.04,.62);box('dark',u+.126,-1.515,.421,.15,.045,.035)
  }
  for(let a of [-1,1])for(let b of [-1,1]){
   box('steel',a*1.46,b*1.32,1.57,.097,.097,3.05)
   box('tire',a*1.46,b*1.32,.048,.22,.22,.095)
  }
  cyl('zinc',0,0,1.59,.48,1.14,'z',28)
  cyl('steel',0,0,2.64,1.41,.296,'z',42)
  for(let z of [2.41,2.86])ring('polish',0,0,z,1.33,.038)
  soft('white',0,0,3.07,3.1,2.88,.42,.064)
  box('wine',0,-1.45,3.07,3.045,.04,.29)
  lettering('0'+idx+'  /  '+title,0,-1.48,3.075,1.79,.187)
  cyl('zinc',0,0,3.43,.54,.34)
  cyl('blue',0,0,3.75,.26,.45)
  for(let j=0;j<8;j++)box('steel',0,0,3.72,.561,.025,.32,j*pi/8)
  for(let i=-1;i<=1;i++)box('lamp',i*.99,-1.21,2.834,.79,.064,.036)
  beacon(-1.35,-1.22,3.27)
  hmi(1.23,-1.5,1.5)
  box('steel',1.23,-1.5,1.12,.08,.08,.86)
  const carousel=owner=cell('Rotor_0'+idx,0,0,0,head)
  cyl('steel',0,0,1,.95,.084,'z',36)
  cyl('polish',0,0,2.235,1.04,.158,'z',36)
  for(let i=0;i<18;i++){
   const a=i/18*pi*2,u=1.074*Math.cos(a),v=1.074*Math.sin(a)
   const k=idx===1?'teal':'red'
   cyl('steel',u,v,1.024,.117,.058,'z',10)
   bottle(u,v,1.055,idx===2,false,false)
   cyl('zinc',u,v,1.916,.061,.752,'z',10)
   cyl(k,u,v,1.707,.088,.255,'z',10)
   cyl('polish',u,v,1.514,.046,.117,'z',10)
   pipe('steel',[u,v,2.294],[u*.43,v*.43,2.49],.036,8)
  }
  rotate(carousel,idx===1?2:-2)
 }
 for(const [n,x,w,txt] of [[3,1.1,2.06,'LABEL'],[4,4.35,2.19,'PACK']]){
  owner=cell('Maquina_'+txt,x,0,0,packing)
  shadow(0,0,0,w*1.73,3.1)
  soft('steel',0,0,.54,w,1.66,.86,.036)
  for(const s of [-1,1]){
   for(const a of [-1,1])box('white',s*w*.42,a*.728,1.65,.24,.155,1.44)
   box('white',s*w*.42,0,2.214,.24,1.61,.312)
   box('red',s*w*.42,-.836,1.545,.177,.085,1.67)
   cyl('steel',s*.412,.497,1.623,.205,1.123)
   cyl('red',s*.412,.497,1.456,.213,.28)
   box('dark',s*.44,-.837,.54,.78,.045,.548)
   for(let j=-2;j<3;j++)box('zinc',s*.44,-.873,.53+j*.065,.56,.035,.02)
  }
  box('glass',0,.688,1.634,w-.32,.087,1.24)
  if(n===4){
   box('panel',0,-.674,1.342,w-.45,.046,.739)
   box('glass',0,-.706,1.365,w-.549,.025,.59)
   for(const s of [-1,1])box('steel',s*.081,-.756,1.375,.027,.049,.334)
  }
  box('lamp',0,-.69,2.113,w*.59,.067,.042)
  soft('white',0,0,2.43,w+.064,1.77,.57,.055)
  box('red',0,-.901,2.47,w,.038,.31);lettering('0'+n+' / '+txt,0,-.925,2.477,w*.69,.165)
  for(let i=0;i<3;i++)box('panel',0,-.3+i*.3,2.74,w*.71,.194,.064)
  hmi(.76,-.915,1.75,.44);beacon(-.72,-.55,2.71)
 }
 owner=cell('Control_calidad',-4.72,0,0,bottling)
 for(const y of [-.59,.59])box('dark',0,y,1.63,.092,.09,1.38)
 box('dark',0,0,2.32,.25,1.33,.1);box('cyan',0,0,2.24,.15,.91,.05)
 box('blue',0,0,2.476,.26,.35,.22);hmi(0,-.655,1.85,.44)

 // Inspection station with actual SimReady glassware and a returnable crate.
 const desk=owner=cell('Muestreo_de_calidad',-4.82,-2.36,0,bottling)
 shadow(0,0,0,2.98,1.42)
 collider(desk,'fixed',75,'box',[.894,.388,.47],[0,0,.47])
 for(const a of [-1,1])for(const b of [-1,1]){
  cyl('steel',a*.798,b*.303,.445,.038,.87)
  cyl('tire',a*.798,b*.303,.044,.063,.078,'z',10)
  shadow(a*.798,b*.303,0,.27,.25)
 }
 box('steel',0,0,.264,1.634,.622,.045)
 soft('steel',0,0,.909,1.794,.784,.062,.025)
 box('panel',0,-.404,.824,1.718,.042,.149)
 lettering('QA   /   07',0,-.428,.823,.56,.078)
 box('rubber',.527,-.043,.961,.442,.398,.042)
 box('steel',.527,-.043,.997,.349,.32,.034)
 cyl('polish',.527,-.043,1.028,.137,.03)
 box('dark',.527,.195,1.243,.047,.049,.52)
 hmi(.527,.154,1.567,.416)
 owner=cell('SimReady_Caja_retornable',-.448,-.02,.941,desk)
 fitted('redcrate',0,0,0,.60514,.40514,.25244)
 box('label',0,-.206,.122,.281,.005,.105)
 lettering('NOVA',0,-.21,.121,.212,.059,'scarlet')
 owner=cell('SimReady_Muestras',0,0,0,desk)
 function sample(x,y,z){
  fitted('bottle',x,y,z,.114,.115,.423)
  cyl('scarlet',x,y,z+.103,.058,.094,'z',16)
  lettering('NOVA',x,y-.059,z+.105,.074,.022,'label')
 }
 for(let i=0;i<4;i++)for(let j of [-1,1])sample(-.448+(i-1.5)*.136,-.02+j*.072,.963)
 sample(.527,-.043,1.044);sample(.036,-.205,.941);sample(.047,.004,.941)

// Machining and maintenance for replacement tooling and rotary change parts.
 for(const [i,x] of [-6.5,-2.62].entries()){
  const cnc=cell('Centro_CNC_'+(i+1),x,6.78,0,shop)
  owner=cnc
  shadow(0,0,0,6.19,4.8)
  collider(cnc,'fixed',2150,'box',[1.79,1.385,1.64],[0,0,1.64])
  soft('dark',0,0,.24,3.54,2.77,.42,.068)
  soft('white',0,0,1.71,3.58,2.74,2.78,.086)
  soft('blue',0,0,3.11,3.59,2.78,.32,.052)
  box('panel',0,-1.398,1.62,3.48,.055,2.52)
  box('glass',-.325,-1.44,1.8,2.34,.04,1.62)
  for(const a of [-1,1]){
   box('white',-.32+a*.991,-1.5,1.79,.356,.16,2.32)
   box('dark',-.32+a*.88,-1.62,1.6,.049,.091,.65)
   box('white',-.32+a*.594,-1.52,2.65,.83,.18,.46)
   box('white',-.32+a*.594,-1.51,.851,.83,.15,.517)
   box('glass',-.32+a*.54,-1.588,1.78,.623,.037,1.266)
   box('cyan',-.32+a*.54,-1.615,2.283,.54,.021,.022)
  }
  box('dark',1.25,-1.533,1.6,.75,.22,2.5)
  hmi(1.25,-1.71,2.02,.64)
  for(let a=0;a<6;a++)for(let b=0;b<5;b++)box(a<4?'steel':'zinc',1.022+.086*a,-1.651,1.26+b*.086,.067,.024,.064)
  cyl('yellow',1.23,-1.688,1.051,.105,.115,'y')
  cyl('red',1.23,-1.772,1.051,.068,.071,'y')
  for(let j=0;j<7;j++)box('zinc',1.24,-1.663,.58+j*.044,.4,.024,.02)
  box('steel',-.32,-1.64,1.17,.57,.23,.139)
  cyl('polish',-.32,-1.692,1.32,.17,.1,'z',14)
  box('lamp',-.32,-1.648,2.45,.47,.044,.036)
  soft('zinc',-.4,.31,3.45,1.23,1.48,.53,.07)
  for(let j=0;j<6;j++)box('grate',-.4,.064+j*.122,3.72,.89,.053,.034)
  beacon(1.38,-1.03,3.3)
  lettering('CNC  /  0'+(i+1),-.434,-1.413,3.108,1.52,.184)
  owner=cell('Husillo_'+(i+1),0,0,0,cnc)
  cyl('steel',-.32,-1.66,2.119,.136,.48);cyl('zinc',-.32,-1.66,1.82,.096,.15);cyl('polish',-.32,-1.66,1.631,.044,.231)
  animate(owner,Array.from({length:17},(_,j)=>[j*30,0,0,j%2?-.154:.044]))
 }
 owner=cell('Banco_mantenimiento',-5.01,3.775,0,shop)
 shadow(0,0,0,4.3,1.56)
 box('zinc',0,0,.95,3.15,.84,.105);box('dark',0,0,.28,2.98,.61,.09)
 for(let x of [-1.4,1.4])for(let s of [-1,1])box('blue',x,s*.31,.47,.062,.075,.94)
 for(let i=0;i<5;i++){cyl('steel',-.43+.255*i,-.063,1.075,.115,.14,'z',14);cyl('tire',-.43+.255*i,-.063,1.148,.06,.008,'z',14)}
 source('crate','SimReady_Caja_CNC',-1,0,1.005,0,1,owner)
 owner=cell('Torno_de_frenos',-2.28,3.49,0,shop,pi)
 fitted('lathe',0,0,0,1.286,1.598,1.50)
 collider(owner,'fixed',270)
 shadow(0,0,0,2.1,2.29)
 for(const x of [-7.8,-1.3])source('safety','SimReady_Extintor_'+(x<-2?'A':'B'),x,4.81,.004,0,1.74,shop)
 for(let x of [-8.52,-.65]){owner=shop;box('yellow',x,5.51,.02,.079,6.21,.02)}
 // Pick-and-place stations. Each FANUC has six UsdPhysics revolute joints.
 function arm(name,x,y,r,side,phase,transfer=null){
  const outer=cell(name,x,y,.245,robots,r)
  owner=outer
  shadow(0,0,-.245,2.71,2.71)
  box('dark',0,0,-.116,1.55,1.55,.24)
  box('yellow',0,0,-.018,1.49,1.49,.051)
  for(const i of [-1,1])for(const j of [-1,1])cyl('steel',.58*i,.58*j,.043,.063,.078,'z',6)
  const asset=library.fanuc,links={}
  outer.name=name+'_FANUC_M710iC_50E'
  outer.userData.articulation=true
  outer.userData.provenance={...asset.meta,author:'NVIDIA'}
  for(const [id,part] of Object.entries(asset.links)){
   const o=owner=links[id]=cell(id,...part.p,outer)
   o.quaternion.fromArray(part.q)
   collider(o,id==='robot_base'?'fixed':'kinematic',part.mass,'hull')
   parts('fanuc/'+id,part)
  }
  owner=links.J6_link
  // Vacuum pad assembly on the original flange, +X from J6.
  cyl('steel',.22,0,0,.052,.10,'x')
  box('dark',.282,0,0,.032,.31,.234)
  for(const a of [-1,1])for(const b of [-1,1]){
   cyl('steel',.323,.12*a,.087*b,.016,.06,'x',12)
   cyl('rubber',.366,.12*a,.087*b,.04,.034,'x',12,.48)
  }
  group('TCP',owner,[.383,0,0])
  const joints=cell('Articulaciones',0,0,0,outer)
  for(const j of asset.joints){
   const o=group(name+'_'+j.name,joints)
   o.userData.joint={...j,a:links[j.a].uuid,b:links[j.b].uuid}
   o.userData.kind='PhysicsRevoluteJoint'
  }
  const local=new Map();outer.traverse(o=>local.set(o.uuid,o))
  const rig=makeRobot({root:outer,axis:'Z',unit:1},local)
  for(const edge of rig.axes)edge.b.userData.keys=[]
  const pose=(t,az,shoulder,elbow)=>[t,az,shoulder,elbow,90,90+elbow-shoulder,-az]
  const keys=[pose(0,0,34,52),pose(.12,0,34,52),pose(.27,0,29,60),pose(.54,side,29,60),pose(.66,side,45,43),pose(.76,side,32,54),pose(.96,0,34,52),pose(1,0,34,52)]
  const tips=[]
  for(let f=0;f<=frames;f+=2){
   const t=((f+phase)%160)/160
   let i=1;while(t>keys[i][0])i++
   const a=keys[i-1],b=keys[i],u=(t-a[0])/(b[0]-a[0]),mix=u*u*(3-2*u)
   const values=transfer?stackPose(f,transfer,x,y,r):a.slice(1).map((v,j)=>v+(b[j+1]-v)*mix)
   for(let j=0;j<6;j++)rig.axes[j].value=values[j]
   const tcp=rig.forward()
   if(transfer)tips.push([f,...tcp.toArray()])
   for(const e of rig.axes){
    const o=e.b
    o.userData.keys.push({frame:f,p:o.position.toArray(),q:o.quaternion.toArray(),s:[1,1,1]})
   }
  }
  rig.stop()
  for(const e of rig.axes){
   const k=e.b.userData.keys[0]
   e.b.position.fromArray(k.p);e.b.quaternion.fromArray(k.q)
  }
  if(transfer)cartonFlow(name,tips,transfer)
 }
 // Invert the M-710iC/50E shoulder and elbow triangle for a vertical vacuum
 // tool. The actual TCP from the USD joint frames drives the attached load.
 const deck=1.029,caseH=.319,release=84
 function stackPose(frame,config,x,y,r){
  const [start,X,Y]=config,t=(frame+160-start)%160,level=(Math.floor((frame-start)/160)+3)%3
  const radial=Math.sqrt((X-x)**2+(Y-y)**2-.16**2)
  const az=(Math.atan2(Y-y,X-x)-Math.atan2(.16,radial)-r)*180/pi
  const at=(time,a,radius,z)=>[time,a,radius,z]
  const drop=.147+(level+1)*.321
  const keys=[
   at(0,0,1.62,deck+caseH),at(4,0,1.62,deck+caseH),at(18,0,1.62,1.57),
   at(28,0,1.28,1.914),at(52,az,1.28,1.914),at(62,az,radial,1.566),
   at(release,az,radial,drop),at(90,az,radial,drop),at(112,az,radial,1.566),
   at(122,az,1.28,1.914),at(140,0,1.28,1.914),at(150,0,1.62,1.57),at(160,0,1.62,deck+caseH)]
  let i=1;while(t>keys[i][0])i++
  const a=keys[i-1],b=keys[i],u=(t-a[0])/(b[0]-a[0]),mix=u*u*(3-2*u)
  const [yaw,range,height]=a.slice(1).map((v,j)=>v+(b[j+1]-v)*mix)
  const upper=.87,lower=Math.hypot(1.016,.17),U=range-.15,W=height-(.245+.565-.383)
  const angle=Math.acos(T.MathUtils.clamp((U*U+W*W-upper**2-lower**2)/(2*upper*lower),-1,1))
  const j2=90-(Math.atan2(W,U)+Math.atan2(lower*Math.sin(angle),upper+lower*Math.cos(angle)))*180/pi
  const j3=90-(angle+Math.atan2(.17,1.016))*180/pi
  return [yaw,j2,j3,90,90+j3-j2,-yaw]
 }
 function cartonFlow(name,tips,[start]){
  const speed=.065,feedStart=4.25,pickX=tips[start/2][1],carry=cell('Envases_'+name,0,0,0,packing)
  for(let i=0;i<4;i++){
   const pickup=start+160*i,feed=pickup-(pickX-feedStart)/speed
   const o=owner=cell('Paquete_'+name+'_'+(i+1),0,0,0,carry)
   carton(0,0,-caseH,.548,.357,caseH,true,true)
   collider(o,'kinematic',7,'box',[.274,.1785,caseH/2],[0,0,-caseH/2])
   const magazineX=feedStart+(i-2)*.566,magazineY=start ? .187 : -.187
   const keys=[]
   for(const [f,...tcp] of tips){
    if(f<feed-18)keys.push([f,magazineX,magazineY,.529])
    else if(f<feed-10){
     const t=(feed-f-10)/8
     keys.push([f,T.MathUtils.lerp(feedStart,magazineX,t),magazineY*t,.529])
    }
    else if(f<feed)keys.push([f,feedStart,0,T.MathUtils.lerp(.529,deck+caseH,(f-feed+10)/10)])
    else if(f<pickup)keys.push([f,pickX-(pickup-f)*speed,0,deck+caseH])
    else if(f<=pickup+release)keys.push([f,...tcp])
    else keys.push([f,...tips[(pickup+release)/2].slice(1)])
   }
   animate(o,keys)
  }
 }
 arm('R01_Carga',2.93,1.95,-pi/2,82,0)
 arm('R02_Paletizado',8.4,1.62,-pi/2,0,0,[60,10.036,1.57])
 arm('R03_Descarga',11.92,-1.62,pi/2,0,0,[0,10.21,-1.58])
 arm('R04_Retorno',-10.31,-2.8,pi,-75,70)
 owner=cell('Celda_seguridad',0,0,0,robots)
 fence(6.34,1.05,2.91,true);fence(6.34,3.96,6.74);fence(13.08,.94,3.02,true)
 fence(10.27,-3.64,3.43);fence(13.7,-3.64,2.77,true)
 fence(-13.96,-3.814,4.86);fence(-9.1,-3.814,2.52,true)
 for(const x of [6.34,13.1,-9.1]){
  const y=x<0?-1.27:1.04
  box('dark',x,y,1.03,.168,.168,2.06);beacon(x,y,2.047)
  box('yellow',x,y-.089,1.4,.344,.037,.293);box('tire',x,y-.11,1.415,.057,.024,.153)
 }
 owner=cell('Armarios_PLC',0,0,0,packing)
 for(const [i,x] of [5.51,-8.51,.48].entries()){
  const y=i===0?2.978:i===1?-2.25:2.73
  shadow(x,y,0,2.18,1.3)
  box('dark',x,y,.097,1.16,.65,.196);soft('white',x,y,1.064,1.14,.616,1.83,.036)
  box('zinc',x,y-.311,1.066,.018,.024,1.82)
  for(let a of [-1,1]){
   box('dark',x+a*.093,y-.342,1.142,.035,.056,.235)
   for(let n=0;n<6;n++)box('panel',x+a*.28,y-.317,.415+n*.048,.253,.023,.02)
  }
  box('yellow',x-.27,y-.32,1.613,.26,.025,.17)
  hmi(x+.25,y-.39,1.615,.469);beacon(x+.387,y,1.98)
  const before=owner
  owner=cell('Pulsadores_0'+(i+1),x-.312,y-.422,.986,before)
  fitted('panel',0,0,0,.252,.204,.457)
  owner=before
 }
 // Pallet racking with staggered full, partly filled and empty bays.
 owner=cell('Estanterias',10.98,7.44,0,store)
 shadow(0,0,0,9.78,3.14)
 const racks=owner
 for(let i=0;i<3;i++){
  const x=-2.18+i*2.18
  fitted('rack',x,0,0,2.176,1.61,4.5)
  for(const z of [1.796,3.895]){
   box('zinc',x,0,z+.013,2.018,1.464,.026)
   box('label',x,-.756,z-.109,.72,.013,.124)
   lettering('R0'+(i+1)+' / 0'+(z>3?3:2),x,-.767,z-.109,.579,.067,'ink')
  }
 }
 for(let i=0;i<=3;i++){
  const x=-3.27+i*2.18
  box('yellow',x,-.815,.278,.219,.146,.543)
  for(let j=0;j<2;j++)box('tire',x,-.896,.208+.185*j,.217,.015,.08)
 }
 collider(racks,'fixed',1300,'box',[3.31,.805,2.475],[0,0,2.475])
 owner=cell('Cargas_del_rack',0,0,0,racks)
 for(let j=0;j<3;j++)for(let i=0;i<3;i++){
  if(i===2&&j===1)continue
  const x=-2.18+i*2.18,z=[.005,1.822,3.921][j]
  for(const a of [-1,1]){
   const u=x+.49*a
   box('wood',u,0,z+.111,.88,1.34,.038)
   for(let k=-1;k<=1;k++)box('wood',u+k*.39,0,z+.046,.086,1.336,.092)
   const layers=j===1?4:(i+j)%3===1?2:3
   for(let t=0;t<layers;t++)for(let b=0;b<2;b++)carton(u,(b-.5)*.597,z+.13+.39*t,.819,.556,.388,(i+j*2)%3===0)
  }
 }
 function loadedPallet(name,x,y,z,n,p=store,brand=true,slot=0){
  const previous=owner,a=owner=cell(name,x,y,z,p)
  shadow(0,0,0,2.18,1.57)
  const pallet=source('pallet','SimReady_Pale',0,0,0,pi/2,1,a)
  if(slot)collider(pallet,'fixed',12)
  for(let i of [-1,1])for(let j of [-1,1]){
   if(i===slot&&j===slot)continue
   if(slot){
    owner=cell('Columna_'+(i+1+j*.5+.5),i*.286,j*.188,.144,a)
    collider(owner,'fixed',n*7)
   }
   for(let k=0;k<n;k++)carton(slot?0:i*.286,slot?0:j*.188,(slot?0:.144)+k*.321,.548,.357,.319,brand)
  }
  if(!slot)collider(a,'fixed',60)
  owner=previous;return a
 }
 loadedPallet('Carga_R02',10.322,1.758,.005,3,store,true,-1)
 loadedPallet('Carga_R03',9.924,-1.768,.005,3,store,true,1)
 loadedPallet('Expedicion_1',4.68,6.18,.005,4)
 loadedPallet('Expedicion_2',6.25,6.18,.005,3)
 loadedPallet('Expedicion_3',6.16,4.92,.005,4,store,false)
 loadedPallet('Vacios_01',-12.4,-2.81,.005,2,store,false)
 for(let i=0;i<3;i++)source('crate','SimReady_Caja_'+i,-10.73+i*.69,-.968,.025,0,1.05,store)
 source('fork','SimReady_Carretilla',2.32,6.285,.01,-.33,1.23,logistics)
 source('jack','SimReady_Transpaleta',13.28,3.91,.013,.21,1.13,logistics)
 for(let i=0;i<4;i++)source('cone','SimReady_Cono_'+i,[-8.26,5.76,13.63,9.98][i],[-3.4,4.12,-3.44,-3.42][i],.008,0,2.21,logistics)
 for(let i=0;i<3;i++){
  const bot=owner=cell('MiR_100_0'+(i+1),0,0,0,logistics)
  shadow(0,0,0,1.7,1.05)
  bot.userData.provenance={...library.mir.meta,author:'Martin Guenther (DFKI GmbH) and contributors'}
  collider(bot,'kinematic',67,'box',[.448,.293,.177],[0,0,.177])
  // Geometry, offsets and wheel sizes from DFKI mir_description, in metres.
  parts('mir',library.mir)
  for(const a of [-1,1]){
   cyl('tire',-.037646,a*.222604,.0625,.0625,.032,'y')
   for(const x of [.3037,-.3078]){
    shadow(x-.038,.203*a,0,.26,.18)
    parts('caster',library.caster,x,.203*a,.1565,'zinc')
    cyl('tire',x-.0382,.203*a,.0625,.0625,.032,'y')
   }
   cyl('tire',a*.392,a*.2358,.178,.044,.114)
   cyl('cyan',a*.392,a*.2358,.196,.045,.009)
   box('blue',0,a*.291,.258,.682,.008,.075)
   box('mint',0,a*.296,.258,.526,.005,.009)
  }
  if(i<2){
   const cargo=owner=cell('Carga_MiR',0,0,.355,bot)
   box('rubber',0,0,.011,.758,.523,.022)
   for(let j=0;j<2;j++)carton(0,0,.023+j*.281,.63,.422,.273,i===0,true)
   collider(cargo,'kinematic',14)
  }
  const y=i===1?-5.04:-6.832,x=i===0?-12:i===1?11:-1,u=i===1?-21:10.24
  animate(bot,i===2?[[0,x,y,0],[40,1.17,y,0],[42,1.218,y,0],[111,1.218,y,0],[167,x,y,0],[480,x,y,0]]:
   [[0,x,y,0],[212,x+u,y,0],[242,x+u,y,0],[452,x,y,0],[480,x,y,0]])
 }
 for(let i=0;i<4;i++){
  const name='Luz_nave_'+(i+1),o=cell(name,(i%2?1:-1)*7,i<2?-2:5,7.2,illum)
  o.userData={kind:'RectLight',light:{...lamp('area'),width:7.5,height:3.64,intensity:i<2?1.73:1.95,temperature:5500,kelvin:true,shadow:true}}
 }
 // Six independent loads across the approaching MiR's trajectory.
 for(let level=0;level<3;level++)for(let row=0;row<2;row++){
  const o=owner=cell('Bulto_'+(1+level*2+row),1.08+row*.17+level*-.039,-7.12+row*.556+(row-.5)*level*.106,.187+level*.373,logistics)
  shadow(0,0,0,.72,.72)
  carton(0,0,-.182,.33,.352,.364,(row+level)%2===0,true)
  collider(o,'dynamic',level===0?5:1.75,'box',[.165,.176,.185],[0,0,.003])
  o.userData.body.bounce=.19;o.userData.body.friction=level?.16:.36
 }
 const l=studio('studio');Object.assign(l,{key:2.06,fill:.75,rim:1.83,environment:.58,ev:-.28,background:'#253644'})
 finish()
 return {root,axis:'Z',unit:1,start:0,end:frames,fps:24,gravity:9.81,ground:true,factory:true,name:'Nova_Cola_Linea_07.usda',lighting:l,selected:null}
}

