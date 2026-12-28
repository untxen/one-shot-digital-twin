import {BoxGeometry,CylinderGeometry,TorusGeometry,TubeGeometry,LatheGeometry,Vector2,Vector3,CurvePath,LineCurve3,QuadraticBezierCurve3,Group,Mesh} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Service assemblies in station coordinates (metres, +Z up). These are
// static machine details. The original belt, nozzles and chucks run below
// the cabinets. Share the plant's finishes and batch once per material.
const stations=[
 ['Sopladora_PET','Reserva_y_distribucion_de_aire'],
 ['Estacion_RINSE','Filtracion_y_soplado'],
 ['Estacion_FILL','Colector_sanitario_y_retorno'],
 ['Estacion_CAP','Orientador_de_tapones'],
 ['Estacion_LABEL','Portabobinas_y_tensores']
]
const tau=Math.PI*2
const vec=p=>new Vector3(...p)

export function detailMachineRoofs(root){
 const owners=stations.map(([name])=>root.getObjectByName(name))
 const materials=new Map()
 root.traverse(o=>{if(o.isMesh&&o.material.name?.startsWith('NOVA_'))materials.set(o.material.name.slice(5),o.material)})
 const batches=new Map()
 function add(k,g,x=0,y=0,z=0){
  if(!batches.has(k))batches.set(k,[])
  batches.get(k).push(g.translate(x,y,z))
 }
 function box(k,x,y,z,w,d,h,angle=0){
  add(k,new BoxGeometry(w,d,h).rotateZ(angle),x,y,z)
 }
 function cylinder(k,x,y,z,r,h,n=12,axis='z',top=r){
  const g=new CylinderGeometry(top,r,h,n)
  if(axis==='z')g.rotateX(tau/4)
  if(axis==='x')g.rotateZ(-tau/4)
  add(k,g,x,y,z)
 }
 function ring(k,x,y,z,r,t){
  add(k,new TorusGeometry(r,t,5,24),x,y,z)
 }
 function route(k,r,points,bend=.038){
  // Trim each neighbouring segment to the tangent points of the bend.
  const p=points.map(vec),path=new CurvePath()
  let prev=p[0]
  for(let i=1;i<p.length-1;i++){
   const a=p[i-1],b=p[i],c=p[i+1]
   const d=Math.min(bend,b.distanceTo(a)*.46,b.distanceTo(c)*.46)
   const u=b.clone().lerp(a,d/b.distanceTo(a)),v=b.clone().lerp(c,d/b.distanceTo(c))
   path.add(new LineCurve3(prev,u))
   path.add(new QuadraticBezierCurve3(u,b,v))
   prev=v
  }
  path.add(new LineCurve3(prev,p.at(-1)))
  add(k,new TubeGeometry(path,points.length*5,r,8,false))
 }
 function foot(x,y,z,w,d){
  box('dark',x,y,z+.004,w,d,.008)
  box('steel',x,y,z+.015,w-.004,d-.004,.014)
  for(const a of [-1,1])for(const b of [-1,1])
   cylinder('zinc',x+a*(w*.5-.018),y+b*(d*.5-.018),z+.027,.009,.01,6)
 }
 function flange(x,y,z,r){
  cylinder('dark',x,y,z,r,.008,18)
  for(const sign of [-1,1])cylinder('polish',x,y,z+sign*.012,r+.004,.016,18)
  for(let i=0;i<6;i++)cylinder('zinc',x+(r-.012)*Math.cos(tau*i/6),y+(r-.012)*Math.sin(tau*i/6),z+.025,.007,.011,6)
 }
 function motor(x,y,z,tone){
  foot(x,y,z,.27,.25)
  cylinder('zinc',x,y,z+.057,.112,.07,18,'z',.088)
  cylinder(tone,x,y,z+.188,.085,.192,18)
  for(let j=0;j<14;j++){
   const a=j*tau/14
   box(tone,x+.091*Math.cos(a),y+.091*Math.sin(a),z+.188,.016,.006,.165,a)
  }
  box('zinc',x,y-.109,z+.185,.113,.067,.117)
  box('dark',x,y-.145,z+.185,.096,.008,.102)
  cylinder('steel',x,y,z+.306,.098,.044,18)
  cylinder('dark',x,y,z+.33,.081,.006,18)
  for(let i=-3;i<=3;i++)box('zinc',x+i*.021,y,z+.335,.008,2*Math.sqrt(.08**2-(i*.021)**2),.006)
  route('dark',.009,[[x+.054,y-.12,z+.18],[x+.154,y-.12,z+.18],[x+.154,y-.12,z]])
  cylinder('steel',x+.154,y-.12,z+.012,.018,.024,6)
 }
 // Pneumatic valve island with coil plugs, manual overrides and individual
 // colour-coded lines returning through the front service panel.
 function island(x,y,z,count,tone){
  const w=count*.082
  foot(x,y,z,w+.095,.158)
  box('zinc',x,y,z+.06,w+.036,.123,.076)
  for(let j=0;j<count;j++){
   const a=x+(j-(count-1)/2)*.082
   box('steel',a,y,z+.118,.076,.114,.044)
   box('dark',a,y+.018,z+.164,.062,.062,.052)
   cylinder(tone,a,y+.018,z+.195,.014,.01,8)
   cylinder('zinc',a,y-.063,z+.118,.017,.028,6,'y')
   route(tone,.009,[[a,y-.077,z+.118],[a,y-.147,z+.118],[a,y-.147,z]],.036)
   cylinder('dark',a,y-.147,z+.01,.015,.02,6)
  }
  route('dark',.012,[[x+w*.5+.018,y,z+.061],[x+w*.5+.084,y,z+.061],[x+w*.5+.084,y,z]])
 }
 function blow(){
  const deck=2.212
  // Horizontal compressed-air receiver on two saddles clear of the hopper.
  for(const x of [-.868,-.512]){
   foot(x,.239,deck,.098,.333)
   box('zinc',x,.239,2.284,.051,.23,.112)
   cylinder('polish',x,.239,2.437,.153,.028,24,'x')
  }
  cylinder('steel',-.69,.239,2.437,.147,.557,24,'x')
  for(const s of [-1,1]){
   cylinder('steel',-.69+s*.305,.239,2.437,s>0?.147:.087,.054,24,'x',s>0?.087:.147)
   cylinder('zinc',-.69+s*.339,.239,2.437,.045,.02,8,'x')
  }
  cylinder('zinc',-.69,.239,2.613,.04,.08,8)
  cylinder('dark',-.69,.239,2.692,.068,.046,20,'y')
  cylinder('white',-.69,.214,2.692,.058,.005,20,'y')
  route('red',.004,[[-.69,.208,2.692],[-.655,.208,2.716]])
  island(-.685,-.257,deck,6,'blue')
  route('steel',.022,[[-.818,.113,2.437],[-.818,-.103,2.437],[-.818,-.103,2.274],[-.818,-.2,2.274]])
  motor(.687,.292,deck,'dark')
  foot(.64,-.226,deck,.441,.322)
  box('zinc',.64,-.226,2.292,.399,.284,.119)
  box('dark',.64,-.226,2.355,.351,.238,.009)
  for(let i=-6;i<=6;i++)box('steel',.64+i*.026,-.226,2.364,.012,.246,.013)
  route('steel',.039,[[.687,.22,2.285],[.687,-.102,2.285]])
 }
 function fluids(fill){
  const tone=fill?'blue':'teal',deck=2.6105
  // The head is centred at (0, .121). Keep its front gauge and the
  // existing supply elbow on the rear centreline unobstructed.
  for(const s of [-1,1]){
   const x=s*.467
   if(!fill&&s===-1){
    motor(x,.325,deck,'teal')
    route('steel',.031,[[x+.069,.325,2.686],[-.309,.325,2.686],[-.309,.121,2.686],[-.233,.121,2.686]])
    continue
   }
   const y=.32
   foot(x,y,deck,.239,.237)
   cylinder('steel',x,y,2.746,.044,.23)
   flange(x,y,2.69,.074)
   cylinder('polish',x,y,2.869,.074,.213,18)
   cylinder('zinc',x,y,2.882,.078,.075,18)
   flange(x,y,2.987,.099)
   cylinder(tone,x,y,3.073,.063,.133,16)
   cylinder('dark',x,y,3.151,.066,.028,16)
   cylinder('steel',x,y,3.179,.035,.029)
   cylinder(tone,x,y,3.205,.027,.023)
   for(const a of [-1,1])cylinder('steel',x+a*.061,y,3.075,.006,.136,6)
   route('polish',.031,[[x,y-.057,2.863],[x,.121,2.863],[s*.23,.121,2.863]],.074)
   cylinder('zinc',s*.311,.121,2.863,.047,.03,14,'x')
   route('dark',.009,[[x,y+.058,3.086],[x,.498,3.086],[x,.498,deck]],.054)
   cylinder('zinc',x,.498,deck+.018,.025,.036,6)
  }
  // Three independently routed pilot hoses for the three product ports.
  island(0,-.344,deck,3,tone)
  for(const s of [-1,1]){
   const x=s*.391
   foot(x,-.307,deck,.157,.181)
   cylinder('zinc',x,-.307,2.702,.042,.144,16)
   cylinder('polish',x,-.307,2.802,.056,.075,16)
   ring(tone,x,-.307,2.799,.056,.004)
   cylinder('dark',x,-.307,2.863,.043,.049)
   for(const a of [-1,1])cylinder('zinc',x+a*.042,-.307,2.935,.006,.135,8)
   cylinder('steel',x,-.307,2.947,.024,.143,14)
   flange(x,-.307,3.014,.055)
   cylinder(tone,x,-.307,3.083,.046,.097)
   route('polish',.021,[[x,-.27,2.814],[x,-.105,2.814],[s*.128,-.059,2.814]],.062)
   route('dark',.008,[[x,-.35,3.07],[x,-.46,3.07],[x,-.46,deck]])
   cylinder('zinc',x,-.46,deck+.012,.015,.025,6)
  }
  flange(0,.121,2.934,.19)
 }
 function cap(){
  // Bowl feeder with a spiral track and a run of plugs to the existing
  // cap chute. The open centre remains visible from overhead.
  const x=.433,y=-.106,z=2.6105
  for(const t of [-1,1]){
   foot(x,t*.238,z,.286,.106)
   box('zinc',x,t*.238,2.703,.226,.069,.145)
  }
  box('steel',x,0,2.792,.249,.55,.038)
  cylinder('dark',x,y,2.861,.162,.102,24)
  cylinder('zinc',x,y,2.936,.226,.061,30,'z',.261)
  cylinder('polish',x,y,2.969,.26,.012,32)
  // The straight outlet needs an actual opening in the upper lip. Lathe
  // angles run clockwise from +Y, whereas the torus starts on +X.
  const wall=[[.253,2.974],[.266,3.121],[.271,3.17],[.263,3.17],[.258,3.121],[.245,2.974],[.253,2.974]]
  const gapStart=.662,gapEnd=1.325,gap=gapEnd-gapStart
  const rim=(points,start,length,n)=>add('steel',new LatheGeometry(points.map(p=>new Vector2(...p)),n,start,length).rotateX(tau/4),x,y,0)
  rim(wall,gapEnd,tau-gap,36)
  rim([wall[0],wall[1],wall[4],wall[5],wall[6]],gapStart,gap,5)
  add('polish',new TorusGeometry(.268,.009,5,36,tau-gap).rotateZ(tau/4-gapStart),x,y,3.17)
  cylinder('zinc',x,y,3.004,.112,.06,18,'z',.04)
  const turn=f=>[x+.211*Math.cos(f*tau),y+.211*Math.sin(f*tau),2.983+.147*f]
  for(let i=0;i<40;i++){
   const a=(i+.5)*tau/40,[u,v,h]=turn((i+.5)/40)
   box('zinc',u,v,h,.077,.035,.009,a)
   if(i%2===0)cylinder('red',u,v,h+.019,.024,.029,12)
  }
  const feedY=.42
  box('steel',x+.211,(y+feedY)/2,3.13,.073,feedY-y,.014)
  for(const sign of [-1,1])box('zinc',x+.211+sign*.032,(y+feedY)/2,3.151,.009,feedY-y,.04)
  for(let i=1;i<9;i++)cylinder('red',x+.211,y+i*.057,3.151,.024,.028)
  cylinder('brushed',x+.211,feedY,2.873,.042,.526)
  cylinder('dark',x+.211,feedY,3.115,.046,.045)
  cylinder('steel',x+.211,feedY,2.608,.055,.061)
  island(-.297,-.28,z,4,'red')
 }
 function label(){
  // Roll stock, rewind spindle and offset guide rollers. Contact points
  // on the reels define the actual strip, including printed register bars.
  const z=2.6105
  function reel(x,y,r,colour){
   foot(x,y,z,.18,.16)
   cylinder('zinc',x,y,2.727,.05,.193)
   cylinder('polish',x,y,2.838,r+.013,.026,28)
   cylinder(colour,x,y,2.943,r,.184,32)
   cylinder('white',x,y,3.038,r,.007,32)
   for(let j=0;j<3;j++)ring('zinc',x,y,3.042,r-.012-j*.013,.0013)
   cylinder('zinc',x,y,3.053,.052,.025,16)
   cylinder('dark',x,y,3.084,.034,.042,12)
   cylinder('polish',x,y,3.111,.014,.013,6)
  }
  reel(-.338,-.249,.191,'red')
  reel(.346,-.294,.112,'white')
  for(const [x,y] of [[-.092,-.467],[.164,-.467],[-.312,.272],[-.528,.272]]){
   cylinder('steel',x,y,2.839,.025,.457)
   for(const h of [2.645,2.858,3.03])cylinder('dark',x,y,h,.032,.029)
   cylinder('zinc',x,y,3.073,.018,.015,6)
  }
  function web(a,b,k){
   const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy),angle=Math.atan2(dy,dx)
   box(k,(a[0]+b[0])/2,(a[1]+b[1])/2,2.943,length,.003,.164,angle)
   for(let i=.02;i<length;i+=.085){
    box('white',a[0]+dx/length*i,a[1]+dy/length*i,2.944,.011,.004,.153,angle)
    box('dark',a[0]+dx/length*i,a[1]+dy/length*i,2.883,.021,.005,.009,angle)
   }
  }
  web([-.374,-.437],[-.098,-.495],'red')
  web([-.098,-.495],[.173,-.495],'red')
  web([.173,-.495],[.399,-.393],'white')
  box('zinc',-.414,.272,3.022,.298,.103,.037)
  box('dark',-.414,.272,2.807,.158,.09,.393)
  route('dark',.012,[[-.414,.31,2.932],[-.414,.471,2.932],[-.414,.471,z]])
 }
 const result=[]
 for(const [i,owner] of owners.entries()){
  if(!owner)continue
  const name=stations[i][1]
  let roof=owner.getObjectByName(name)
  if(!roof){
   roof=new Group()
   roof.name=name
   roof.userData.kind='Xform'
   if(i===0)blow()
   else if(i<3)fluids(i===2)
   else if(i===3)cap()
   else label()
   for(const [key,parts] of batches){
    const material=materials.get(key)
    if(!material)throw Error('Acabado de estación desconocido '+key)
    const mesh=new Mesh(mergeGeometries(parts),material)
    // Geo_ also opts these batches into mapFactory's satin steel and
    // powder-coat material library before the USD export is assembled.
    mesh.name='Geo_'+key
    mesh.userData.kind='Mesh'
    roof.add(mesh)
   }
   owner.add(roof)
   batches.clear()
  }
  result.push(roof)
 }
 return result
}
