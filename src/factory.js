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
 blue:['#1666ab',.26,.32],teal:['#038c99',.24,.31],glass:['#244552',.36,.1],paper:['#cb995d',.05,.72],tape:['#e8c28c',.06,.55],
 soda:['#351919',.15,.12],clear:['#6dabb6',.31,.12],window:['#b5daf2',.12,.2,.43],lamp:['#fff5dc',.2,.24,2.4],
 mint:['#25ff9d',.04,.24,1.3],cyan:['#42e4ff',.1,.22,1.2],stop:['#ff3339',.12,.35,.85],led:['#ffc051',.1,.25,.85],
 grate:['#2a3841',.39,.7],charcoal:['#3b454d',.08,.67],stripe:['#ecddab',0,.55],rubber:['#1b2431',.12,.64]
}
export const views=[
 ['Vista general',[16,-33,22],[0,.1,1.7],40],
 ['Llenado',[-.7,-6.8,3.8],[-4.8,.2,1.65],49],
 ['Embalaje',[6,-5.7,3.2],[1.45,.25,1.4],47],
 ['Robots',[5.27,-4.59,3.98],[8.95,1.27,1.35],51],
 ['CNC',[-.8,2.1,2.3],[-3.2,6.1,1.65],56],
 ['Depósitos',[-6.3,-4.8,5.3],[-11.3,3.3,2.5],47],
 ['Logística',[1.9,-9.6,2.4],[-3.3,-5.7,.85],54],
 ['Almacén',[9.5,-1.7,3.8],[11.3,6,2],55],
 ['Impacto · MiR 100',[-.92,-9.82,1.38],[1.14,-6.83,.48],47]
]
export function factoryCamera(view,id=0,slide=0){
 const c=view.camera,[,eye,aim,fov]=views[id]||views[0]
 if(!c.isPerspectiveCamera)return
 const dir=new V(...eye).sub(new V(...aim))
 if(!id)dir.multiplyScalar(Math.max(1,1.46/(c.aspect||1)))
 dir.applyAxisAngle(zup,slide*.17).multiplyScalar(1-.055*slide)
 view.orbit.target.fromArray(aim);c.position.copy(view.orbit.target).add(dir)
 c.near=.04;c.far=350;c.fov=fov;c.zoom=1;c.updateProjectionMatrix();view.orbit.update();view.invalidate()
}
export async function factory(){
 const res=await fetch('./plant.bin')
 if(!res.ok)throw Error('Falta el paquete de la planta.')
 return buildPlant(new Uint8Array(await res.arrayBuffer()))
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
  if(parent===store||parent===logistics)collider(o,'fixed',20)
  owner=before;return o
 }
 function collider(o,mode,mass,shape='box',half,offset){
  o.userData.body={mode,mass,shape,friction:.57,bounce:.09,half,offset}
 }
 function parts(key,item,x=0,y=0,z=0,tint=null,scale=1){
  item.result.forEach(({vertices,triangles,color},i)=>{
   const g=cache(key+'/'+i,()=>{
    const a=new T.BufferGeometry()
    a.setAttribute('position',new T.Float32BufferAttribute(vertices.map(v=>v*.00001),3));a.setIndex(triangles);a.computeVertexNormals();return a
   })
   put(g,tint||color,x,y,z,scale,scale,scale)
  })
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
 function fence(x,y,length,side=false,height=1.38){
  const step=Math.ceil(length/1.35)
  for(let i=0;i<=step;i++){
   const t=i*length/step,a=x+(side?0:t),b=y+(side?t:0)
   box('yellow',a,b,height/2,.065,.065,height);box('dark',a,b,.055,.16,.16,.11)
  }
  for(const h of [.26,height-.1])box('yellow',x+(side?0:length/2),y+(side?length/2:0),h,side?.045:length,side?length:.045,.055)
  for(let t=.12;t<length;t+=.17)box('dark',x+(side?0:t),y+(side?t:0),height/2+.065,.011,.011,height-.35)
  for(let z=.42;z<height-.15;z+=.18)box('dark',x+(side?0:length/2),y+(side?length/2:0),z,side?.012:length,side?length:.012,.012)
 }
 function bollard(x,y){
  cyl('dark',x,y,.04,.16,.08,'z',10)
  cyl('yellow',x,y,.49,.092,.89,'z',12)
  for(const h of [.62,.81])cyl('tire',x,y,h,.094,.084,'z',12)
 }
 function carton(x,y,z,w=.57,d=.39,h=.32,brand=false){
  box(brand?'red':'paper',x,y,z+h/2,w,d,h)
  box(brand?'wine':'tape',x,y,z+h+.003,w,.056,.008)
  box(brand?'white':'stripe',x+.19*w,y-d*.5-.004,z+h*.54,.28*w,.009,h*.38)
  for(let i=0;i<4;i++)box(brand?'red':'dark',x+w*(.1+.05*i),y-d*.5-.011,z+h*.51,.011,.009,h*.19)
  if(brand)box('white',x-w*.25,y-d*.5-.006,z+h*.6,w*.27,.01,.04)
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
  for(const a of [-1,1])for(const b of [-1,1]){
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
  collider(owner,'fixed',100,'box',[length/2,width/2,.128],[0,0,-.128])
  const r=width/2
  box('tire',0,0,-.055,length,width,.11)
  if(rollers)for(let i=-length/2+.088;i<length/2;i+=.145)cyl('steel',i,0,-.046,.06,width,'y',8)
  for(const s of [-1,1]){
   box('steel',0,s*r,-.137,length,.085,.275)
   box('dark',0,s*r,-.189,length+.02,.109,.032)
   for(const a of [.115,.245])box('polish',0,s*(r-.033),a,length,.035,.038)
  }
  for(let x=-length/2+.38;x<length/2;x+=1.22){
   for(const s of [-1,1]){
    box('zinc',x,s*r,.032,.05,.052,.5)
    box('dark',x,s*r,-z*.555,.1,.105,z*.85)
    cyl('tire',x,s*r,.038-z,.105,.07,'z',8)
    box('steel',x,s*r,-.104,.13,.116,.17)
    box('dark',x,s*r,-.104,.05,.13,.04)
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
  soft('steel',0,0,.54,w,1.66,.86,.036)
  for(const s of [-1,1]){
   box('white',s*w*.42,0,1.65,.24,1.61,1.44)
   box('red',s*w*.42,-.836,1.545,.177,.085,1.67)
   cyl('steel',s*.412,.39,1.623,.218,1.123)
   cyl('red',s*.412,.39,1.456,.227,.28)
   box('dark',s*.44,-.837,.54,.78,.045,.548)
   for(let j=-2;j<3;j++)box('zinc',s*.44,-.873,.53+j*.065,.56,.035,.02)
  }
  box('glass',0,.688,1.634,w-.32,.087,1.24)
  box('lamp',0,-.69,2.113,w*.59,.067,.042)
  soft('white',0,0,2.43,w+.064,1.77,.57,.055)
  box('red',0,-.901,2.47,w,.038,.31);lettering('0'+n+' / '+txt,0,-.925,2.477,w*.69,.165)
  for(let i=0;i<3;i++)box('panel',0,-.3+i*.3,2.74,w*.71,.194,.064)
  hmi(.76,-.915,1.75,.44);beacon(-.72,-.55,2.71)
 }
 sections(5.32,6.48,6,()=>{
  carton(.38,0,1.043,.76,.53,.43,true)
  for(const t of [-.19,.19])for(let j=0;j<3;j++)cyl('red',.16+j*.22,t,1.52,.045,.089,'z',8)
 },'Paquete_',packing)
 owner=cell('Control_calidad',-4.72,0,0,bottling)
 for(const y of [-.59,.59])box('dark',0,y,1.63,.092,.09,1.38)
 box('dark',0,0,2.32,.25,1.33,.1);box('cyan',0,0,2.24,.15,.91,.05)
 box('blue',0,0,2.476,.26,.35,.22);hmi(0,-.655,1.85,.44)

// Machining and maintenance for replacement tooling and rotary change parts.
 for(const [i,x] of [-6.5,-2.62].entries()){
  const cnc=cell('Centro_CNC_'+(i+1),x,6.78,0,shop)
  owner=cnc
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
 box('zinc',0,0,.95,3.15,.84,.105);box('dark',0,0,.28,2.98,.61,.09)
 for(let x of [-1.4,1.4])for(let s of [-1,1])box('blue',x,s*.31,.47,.062,.075,.94)
 for(let i=0;i<5;i++){cyl('steel',-.43+.255*i,-.063,1.075,.115,.14,'z',14);cyl('tire',-.43+.255*i,-.063,1.148,.06,.008,'z',14)}
 source('crate','SimReady_Caja_CNC',-1,0,1.005,0,1,owner)
 for(const x of [-7.8,-1.3])source('safety','SimReady_Extintor_'+(x<-2?'A':'B'),x,4.81,.004,0,1.74,shop)
 for(let x of [-8.52,-.65]){owner=shop;box('yellow',x,5.51,.02,.079,6.21,.02)}
 // Pick-and-place stations. Each robot has its own five UsdPhysics revolute joints.
 function arm(name,x,y,r,side,phase){
  const outer=cell(name,x,y,.245,robots,r)
  owner=outer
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
  const pose=(t,az,shoulder,elbow)=>[t,az,shoulder,elbow,90,90+elbow-shoulder,az]
  const keys=[pose(0,0,51,48),pose(.12,0,51,48),pose(.27,0,36,51),pose(.54,side,36,51),pose(.66,side,50,48),pose(.76,side,32,49),pose(.96,0,36,51),pose(1,0,51,48)]
  for(let f=0;f<=frames;f+=4){
   const t=((f+phase)%160)/160
   let i=1;while(t>keys[i][0])i++
   const a=keys[i-1],b=keys[i],u=(t-a[0])/(b[0]-a[0]),mix=u*u*(3-2*u)
   for(let j=0;j<6;j++)rig.axes[j].value=a[j+1]+(b[j+1]-a[j+1])*mix
   rig.forward()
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
 }
 arm('R01_Carga',2.93,1.95,-pi/2,64,0)
 arm('R02_Paletizado',8.4,1.99,-pi/2,76,44)
 arm('R03_Descarga',11.52,-1.99,pi/2,69,106)
 arm('R04_Retorno',-10.31,-2.8,pi,50,70)
 owner=cell('Celda_seguridad',0,0,0,robots)
 fence(6.34,1.05,2.91,true,1.57);fence(6.34,3.96,6.74,false,1.57);fence(13.08,.94,3.02,true,1.57)
 fence(10.27,-3.64,3.43,false,1.23);fence(13.7,-3.64,2.77,true,1.23)
 fence(-13.96,-3.814,4.86,false,1.15);fence(-9.1,-3.814,2.52,true,1.15)
 for(const x of [6.34,13.1,-9.1]){
  const y=x<0?-1.27:1.04
  box('dark',x,y,1.03,.168,.168,2.06);beacon(x,y,2.047)
  box('yellow',x,y-.089,1.4,.344,.037,.293);box('tire',x,y-.11,1.415,.057,.024,.153)
 }
 owner=cell('Armarios_PLC',0,0,0,packing)
 for(const [i,x] of [5.51,-8.51,.48].entries()){
  const y=i===0?2.978:i===1?-2.25:2.73
  box('dark',x,y,.097,1.16,.65,.196);soft('white',x,y,1.064,1.14,.616,1.83,.036)
  box('zinc',x,y-.311,1.066,.018,.024,1.82)
  for(let a of [-1,1]){
   box('dark',x+a*.093,y-.342,1.142,.035,.056,.235)
   for(let n=0;n<6;n++)box('panel',x+a*.28,y-.317,.415+n*.048,.253,.023,.02)
  }
  box('yellow',x-.27,y-.32,1.613,.26,.025,.17)
  hmi(x+.25,y-.39,1.615,.469);beacon(x+.387,y,1.98)
 }
 // Pallet racking with staggered full, partly filled and empty bays.
 owner=cell('Estanterias',10.98,7.44,0,store)
 for(let i=0;i<=3;i++){
  const x=-3.27+i*2.18
  for(let y of [-.79,.79]){
   box('blue',x,y,2.55,.113,.132,5.1);box('yellow',x,y,.33,.213,.21,.65)
   for(let z=.78;z<5.02;z+=.415)box('dark',x,y-.069,z,.047,.015,.07)
  }
  for(let j=0;j<5;j++)pipe('zinc',[x,j%2?-.79:.79,j+.08],[x,j%2?.79:-.79,j+1.07],.039,6)
 }
 for(let z of [.19,1.775,3.36,4.947]){
  box('zinc',0,0,z,6.59,1.61,.086)
  for(let y of [-.81,.81])box('orange',0,y,z,6.7,.1,.132)
 }
 for(let j=0;j<3;j++)for(let i=0;i<3;i++){
  if(i===2&&j===1)continue
  const x=-2.18+i*2.18,z=.257+j*1.585
  for(const a of [-1,1]){
   box('wood',x+.49*a,0,z+.063,.88,1.4,.125)
   for(let t=0;t<((i+j)%3===1?2:3);t++)for(let b=0;b<2;b++)carton(x+.49*a,(b-.5)*.597,z+.13+.398*t,.819,.556,.388,(i+j*2)%3===0)
  }
  box('white',x,-.87,z-.061,.58,.02,.108)
 }
 function loadedPallet(name,x,y,z,n,p=store,brand=true){
  const previous=owner,a=owner=cell(name,x,y,z,p)
  source('pallet','SimReady_Pale',0,0,0,pi/2,1,a)
  for(let k=0;k<n;k++)for(let i of [-1,1])for(let j of [-1,1])carton(i*.286,j*.188,.148+k*.333,.548,.357,.319,brand)
  collider(a,'fixed',60)
  owner=previous;return a
 }
 loadedPallet('Carga_R02',10.58,1.79,.005,3)
 loadedPallet('Carga_R03',9.36,-1.69,.005,3)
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
  bot.userData.provenance={...library.mir.meta,author:'Martin Guenther (DFKI GmbH) and contributors'}
  collider(bot,'kinematic',67,'box',[.448,.293,.177],[0,0,.177])
  // Geometry, offsets and wheel sizes from DFKI mir_description, in metres.
  parts('mir',library.mir)
  for(const a of [-1,1]){
   cyl('tire',-.037646,a*.222604,.0625,.0625,.032,'y')
   for(const x of [.3037,-.3078]){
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
   for(let j=0;j<2;j++)carton(0,0,.023+j*.281,.63,.422,.273,i===0)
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
  carton(0,0,-.182,.33,.352,.364,(row+level)%2===0)
  collider(o,'dynamic',level===0?5:1.75,'box',[.165,.176,.185],[0,0,.003])
  o.userData.body.bounce=.19;o.userData.body.friction=level?.16:.36
 }
 const l=studio('studio');Object.assign(l,{key:2.06,fill:.75,rim:1.83,environment:.58,ev:-.28,background:'#253644'})
 finish()
 return {root,axis:'Z',unit:1,start:0,end:frames,fps:24,gravity:9.81,ground:true,factory:true,name:'Nova_Cola_Linea_07.usda',lighting:l,selected:null}
}

