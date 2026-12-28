// T01–T04, metres, Z up. The top manway is inspired by the sanitary
// LKDC-LP cover, not a dimensioned or pressure-rated manufacturer's part.
// https://www.alfalaval.com/sv/products/fluid-handling/tank-equipment/Tank-covers/lkdc-lp/
import {BoxGeometry,BufferGeometry,CylinderGeometry,Float32BufferAttribute,LatheGeometry,Mesh,
 MeshStandardMaterial,Quaternion,TorusGeometry,TubeGeometry,Vector2,Vector3,CurvePath,
 LineCurve3,QuadraticBezierCurve3} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const pi=Math.PI,tau=2*pi
const sizes=[[1.08,4.35],[1.16,4.65],[1.04,3.84],[1.09,3.89]]
const finish={
 steel:['#bcc9d0',.79,.31],polish:['#e4edf1',.84,.19],zinc:['#7a8a95',.76,.39],
 dark:['#202d36',.34,.4],blue:['#1965a3',.48,.33],red:['#bc2332',.34,.32],
 ivory:['#f2eee0',.09,.52],teal:['#089d9e',.31,.24],amber:['#e9ad35',.32,.37]
}

// Keep the factory's actual T01...04 lettering. Older plants also batched
// the white pressure dial faces into the same mesh.
function tankNumber(o){
 const geo=o.getObjectByName('Geo_white')?.geometry
 if(!geo)return
 const src=geo.attributes.position,p=[],n=[],idx=[]
 for(let i=0;i<geo.index.count;i+=3){
  const z=src.getZ(geo.index.getX(i))
  if(z<2.2||z>2.65)continue
  for(let j=0;j<3;j++){
   const k=geo.index.getX(i+j)
   p.push(src.getX(k),src.getY(k),src.getZ(k));n.push(0,-1,0);idx.push(idx.length)
  }
 }
 if(!idx.length)return
 return new BufferGeometry().setAttribute('position',new Float32BufferAttribute(p,3))
  .setAttribute('normal',new Float32BufferAttribute(n,3)).setIndex(idx)
}

function vessel(o,i,r,h,materials){
 const batches=new Map()
 const add=(m,g)=>{
  g.deleteAttribute('uv')
  if(!batches.has(m))batches.set(m,[])
  batches.get(m).push(g)
 }
 const label=tankNumber(o)
 if(label)add('ivory',label)
 for(const mesh of [...o.children]){
  if(mesh.isMesh&&mesh.name.startsWith('Geo_')){
   mesh.removeFromParent()
   mesh.geometry.dispose()
  }
 }
 const polar=(a,s)=>[Math.cos(a)*s,Math.sin(a)*s]
 function block(m,x,y,z,w,d,l,a=0){
  add(m,new BoxGeometry(w,d,l).rotateZ(a).translate(x,y,z))
 }
 function bar(m,a,b,r,n=10,top=r){
  const start=new Vector3(...a),end=new Vector3(...b)
  const delta=end.clone().sub(start),mid=start.lerp(end,.5)
  const g=new CylinderGeometry(top,r,delta.length(),n)
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),delta.normalize()))
  add(m,g.translate(...mid))
 }
 const drum=(m,x,y,z,R,L,n=20,top=R)=>bar(m,[x,y,z],[x,y,z+L],R,n,top)
 const hoop=(m,x,y,z,R,t,N=24,vert=false)=>{
  const g=new TorusGeometry(R,t,5,N)
  if(vert)g.rotateX(pi/2)
  add(m,g.translate(x,y,z))
 }
 const bolts=(x,y,z,R,count,r=.016,L=.018)=>{
  for(let k=0;k<count;k++){
   const [dx,dy]=polar(k*tau/count,R)
   drum('zinc',x+dx,y+dy,z,r,L,6)
  }
 }
 function pipe(m,pts,R,bend){
  // Tangent elbows replace square cut pipe intersections at each turn.
  const path=new CurvePath(),v=pts.map(p=>new Vector3(...p))
  let prev=v[0]
  for(let j=1;j<v.length-1;j++){
   const corner=v[j],leg=q=>corner.clone().lerp(q,Math.min(.48,bend/q.distanceTo(corner)))
   const entry=leg(v[j-1]),exit=leg(v[j+1])
   path.add(new LineCurve3(prev,entry))
   path.add(new QuadraticBezierCurve3(entry,corner,exit))
   prev=exit
  }
  path.add(new LineCurve3(prev,v.at(-1)))
  for(const segment of path.curves){
   // Use explicit straight stems outside the elbows to keep the bend radius.
   if(segment.isLineCurve3)bar(m,segment.v1,segment.v2,R,12)
   else add(m,new TubeGeometry(segment,6,R,12,false))
  }
 }
 // Closed dished head, straight jacket and lower cone with a flush outlet.
 const rz=[[.045,.52],[.17,.54],[.6*r,.695],[.85*r,.82],[.951*r,.88],[.99*r,.946],
  [r,1.008],[r,h-.06],[r*.995,h+.012],[r*.972,h+.067],[r*.919,h+.122],
  [r*.797,h+.198],[r*.58,h+.269],[r*.33,h+.313],[.03,h+.333]]
 add('steel',new LatheGeometry(rz.map(p=>new Vector2(...p)),64).rotateX(pi/2))
 drum('steel',0,0,h+.317,.031,.016,16)
 for(const z of [1.035,h-.082]){
  drum('polish',0,0,z-.02,r+.011,.04,64)
  hoop('zinc',0,0,z-.025,r+.002,.005,64)
 }
 for(const z of [1.18,1.18+(h-1.42)*.5,h-.24])hoop('polish',0,0,z,r,.006,64)
 for(const [x,y] of [[-.54,-.54],[.54,-.54],[-.54,.54],[.54,.54]]){
  drum('dark',x,y,.03,.146,.018)
  drum('steel',x,y,.048,.145,.022)
  bolts(x,y,.07,.111,4,.015)
  drum('zinc',x,y,.07,.036,.105,12)
  drum('zinc',x,y,.122,.055,.026,6)
  drum('steel',x,y,.163,.077,.59,16,.088)
  drum('polish',x,y,.709,.109,.137,18,.158)
 }
 // Offset geared agitator leaves the process header and lid service area clear.
 const my=.337,Z=h+.31
 for(const [mat,z,R,L] of [
  ['steel',-.076,.216,.102],['polish',.026,.251,.028],['dark',.054,.218,.009],
  ['steel',.063,.249,.029],['zinc',.092,.169,.09],['blue',.182,.189,.162],
  ['dark',.344,.141,.02],['blue',.364,.135,.312],['zinc',.676,.158,.083],
  ['dark',.759,.128,.004]]){
  drum(mat,0,my,Z+z,R,L,28)
 }
 bolts(0,my,Z+.092,.215,10)
 for(let j=0;j<20;j++){
  const a=j*tau/20,[x,y]=polar(a,.145)
  block('blue',x,y+my,Z+.52,.034,.011,.293,a)
 }
 for(let j=-5;j<=5;j++){
  block('zinc',0,my+j*.021,Z+.767,2*Math.sqrt(.128**2-(j*.021)**2),.007,.008)
 }
 block('blue',.19,my,Z+.515,.124,.159,.178)
 block('zinc',.26,my,Z+.515,.016,.158,.174)
 pipe('dark',[[.19,my,Z+.431],[.19,my,Z+.152],[.337,my,Z+.152],[.337,my,Z-.078]],.014,.055)
 drum('zinc',.337,my,Z-.081,.03,.08,8)
 // Service lid on a welded neck with a gasket, hinged bridge and hand nuts.
 const mx=.437,ny=-.315,lid=h+.371
 drum('steel',mx,ny,h+.108,.243,.232,32)
 drum('polish',mx,ny,h+.34,.274,.021,32)
 drum('dark',mx,ny,h+.361,.267,.01,32)
 drum('polish',mx,ny,lid,.274,.024,32,.258)
 drum('steel',mx,ny,lid+.024,.245,.031,32,.201)
 for(let j=0;j<8;j++){
  const a=tau*(j+.5)/8,[dx,dy]=polar(a,.277),x=mx+dx,y=ny+dy
  block('zinc',x,y,lid-.038,.044,.032,.069,a)
  drum('polish',x,y,lid-.009,.009,.067,8)
  block('dark',x,y,lid+.046,.067,.017,.024,a)
 }
 for(const s of [-1,1])block('zinc',mx+s*.272,ny,lid+.012,.05,.077,.125)
 bar('polish',[mx-.272,ny-.054,lid+.07],[mx-.272,ny+.054,lid+.07],.022)
 block('polish',mx,ny,lid+.087,.607,.053,.035)
 drum('zinc',mx,ny,lid+.055,.038,.06,8)
 drum('dark',mx,ny,lid+.105,.015,.072,8)
 hoop('blue',mx,ny,lid+.174,.103,.012)
 for(let j=0;j<3;j++){
  const [dx,dy]=polar(tau*j/3,.098)
  bar('blue',[mx,ny,lid+.173],[mx+dx,ny+dy,lid+.173],.009,6)
 }
 // Supply drop terminates on the centreline of the existing overhead header.
 const feed=i===3?-.57:-.63,fy=i===3?-.06:0
 drum('polish',feed,fy,h+.173,.061,5.23-h-.173,18)
 drum('steel',feed,fy,h+.19,.098,.127)
 drum('polish',feed,fy,h+.317,.126,.025)
 bolts(feed,fy,h+.342,.097,6,.012,.015)
 if(i!==1){
  drum('zinc',feed,fy,h+.498,.078,.115)
  for(const z of [.48,.613])drum('polish',feed,fy,h+z,.098,.018)
  block('blue',feed+.137,fy,h+.552,.197,.038,.033)
 }
 // Mushroom vent with a shroud over slotted intake, plus instrument head.
 const vx=-.226,vy=-.515
 drum('steel',vx,vy,h+.166,.061,.215)
 drum('polish',vx,vy,h+.375,.102,.016)
 drum('dark',vx,vy,h+.391,.091,.095)
 for(let j=0;j<10;j++){
  const [x,y]=polar(tau*j/10,.093)
  drum('steel',vx+x,vy+y,h+.391,.006,.094,6)
 }
 drum('polish',vx,vy,h+.482,.122,.059,22,.036)
 drum('zinc',.664,.286,h+.134,.051,.23,12)
 drum('blue',.664,.286,h+.364,.088,.148)
 drum('ivory',.664,.286,h+.512,.062,.007)
 // Front ID panel with bolted brackets rather than a floating sign.
 block('zinc',0,-r+.013,2.42,.84,.061,.471)
 for(const x of [-.35,.35])block('steel',x,-r+.046,2.42,.057,.137,.31)
 block('red',0,-r-.03,2.42,.826,.024,.456)
 for(const x of [-.383,.383])for(const z of [2.223,2.617])bar('ivory',[x,-r-.04,z],[x,-r-.051,z],.011,6)
 // Two independently plumbed mechanical dials. Each has its own pointer,
 // scale, upper caution arc, front bezel and rear instrument tap.
 for(const [s,z] of [[-1,1.62],[1,1.62]]){
  // T03 has a vertical header support 300 mm right of centre.
  const x=s*.175-(i===2?.127:0),y=-r-.163
  const spindle=(a,b,R,m,n=24)=>bar(m,[x,y+a,z],[x,y+b,z],R,n)
  spindle(.226,.06,.025,'zinc',10);spindle(.147,.106,.045,'polish',6)
  spindle(.077,0,.131,'zinc',28);spindle(0,-.011,.119,'ivory',28)
  hoop('polish',x,y-.009,z,.124,.012,28,true)
  for(let j=0;j<=24;j++){
   const a=pi*(1.25-j/16),cx=Math.cos(a),cz=Math.sin(a),l=j%4?.093:.078
   bar(j<20?'dark':'red',[x+l*cx,y-.014,z+l*cz],[x+.106*cx,y-.014,z+.106*cz],.003,4)
  }
  const a=pi*(.47+i*.045+s*.175)
  bar('red',[x,y-.018,z],[x+.086*Math.cos(a),y-.018,z+.086*Math.sin(a)],.006,5)
  spindle(-.015,-.026,.013,'dark',10)
 }
 // External armoured level column with graduations, sight strip, indicator
 // and two quarter-turn isolation cocks. The level is a static reference.
 const gx=-.61*r,gy=-.79*r-.155,low=1.177,high=h-.32
 for(const z of [low,high]){
  bar('polish',[gx,gy+.23,z],[gx,gy,z],.033)
  drum('zinc',gx,gy,z-.076,.059,.152,12)
  drum('polish',gx,gy,z-.022,.067,.044,16)
  block('blue',gx+.055,gy-.068,z,.135,.029,.026)
 }
 const mid=(low+high)*.5,len=high-low-.15
 block('steel',gx,gy,mid,.142,.061,len)
 block('dark',gx,gy-.035,mid,.104,.012,len)
 block('ivory',gx+.021,gy-.044,mid,.052,.007,len-.008)
 const level=[.63,.8,.42,.71][i]*len
 block('teal',gx-.026,gy-.044,low+.075+level/2,.031,.01,level)
 block('amber',gx-.022,gy-.054,low+.075+level,.054,.013,.024)
 for(let k=0;k<=40;k++)block('dark',gx+.014,gy-.049,low+.092+(len-.034)*k/40,k%5?.016:.035,.005,k%5?.005:.009)
 // Return line from the cone to the upper side inlet, on the aisle side.
 // At 30 degrees the lower branch clears the nearest diagonal support
 // by more than 60 mm, even at the wider end of its tapered leg.
 const dx=Math.cos(pi/6),dy=-.5,offset=r+.168,top=h-.389
 const pt=(d,z)=>[d*dx,d*dy,z]
 pipe('polish',[[0,0,.543],[0,0,.313],pt(offset,.313),pt(offset,top),pt(r-.015,top)],.047,.118)
 const px=dx*offset,py=dy*offset
 for(const z of [.53,top-.247]){
  drum('zinc',px,py,z,.073,.098,16)
  for(const t of [-.02,.098])drum('polish',px,py,z+t,.09,.02)
  bolts(px,py,z+.118,.071,6,.012,.015)
 }
 for(const z of [1.19,top-.54]){
  bar('zinc',pt(r-.03,z),pt(offset,z),.023)
  drum('steel',px,py,z-.027,.061,.054,12)
 }
 const valve=1.55
 drum('steel',px,py,valve-.077,.093,.154)
 bar('zinc',[px,py,valve],[px,py-.183,valve],.023)
 hoop('red',px,py-.18,valve,.116,.013,24,true)
 for(let j=0;j<4;j++){
  const [u,v]=polar(tau*j/4,.115)
  bar('red',[px,py-.18,valve],[px+u,py-.18,valve+v],.009,6)
 }
 // Reuse a single mesh per finish, so all physical details survive USD and CPU rendering.
 for(const [key,parts] of batches){
  const mesh=new Mesh(mergeGeometries(parts),materials[key])
  mesh.name='Geo_'+key;mesh.userData.kind='Mesh';o.add(mesh)
 }
 o.userData.vessel={radius:r,shoulder:h,top:Z+.771,feed:[feed,fy,5.23]}
}

export function detailVessels(root){
 const materials=Object.fromEntries(Object.entries(finish).map(([k,[color,metalness,roughness]])=>
  [k,new MeshStandardMaterial({name:'Deposito_'+k,color,metalness,roughness})]))
 for(let i=0;i<sizes.length;i++){
  const tank=root.getObjectByName('Tanque_T0'+(i+1))
  if(tank&&!tank.userData.vessel)vessel(tank,i,...sizes[i],materials)
 }
}
