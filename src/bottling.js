import {CylinderGeometry,LatheGeometry,Mesh,PlaneGeometry,Vector2} from 'three'
import {waterBottle} from './water.js'

// Three-neck, linear indexing line. Every station is a whole number of advances
// away from the previous one. There is no rotating disk through this conveyor.
const end=1200,fps=24,period=75,travel=29,hold=45,n=16,deck=1.02
const pitch=.328,stroke=3*pitch,origin=-12.3,ports=[-pitch,0,pitch]
const coord=i=>origin+i*stroke
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
const small=.00001,scale=.66
const capTop=deck+.455*scale
export const fillView=['Llenado',[-2.25,-4.65,2.52],[-3.444,0,1.58],45]
export const fillDetail=['Agua · Dosificación',[-3.36,-1.02,1.294],[-3.444,0,1.228],34]
export const supplyView=['Sopladora PET',[-9.2,-4.38,2.94],[-12.02,0,1.47],46]

function timing(frame){
 const f=Math.max(0,Math.min(end,frame))
 const step=Math.min(n-1,Math.floor(f/period)),t=f-step*period
 const u=clamp((t-hold)/travel)
 // Metered flow with two-frame opening and closing ramps. The volume is
 // obtained by integrating the valve profile, not by rescaling the jet height.
 const w=clamp((t-3)/40)*40
 const jet=clamp(w/2)*clamp((40-w)/2)
 const dose=(w<2?w*w/4:w<=38?w-1:38-(40-w)**2/4)/38
 return {step,t,u,jet,dose}
}
export function lineStatus(frame){
 const {step,t,u,jet,dose}=timing(frame)
 const phase=t<3?'Posicionamiento':t<43?'Dosificación':t<45?'Cierre de válvulas':t<74?'Avance de cinta':'Transferencia'
 return {phase,fill:dose,jet,heads:3,cycle:step+1,bottles:(step+Number(t>=43))*3,speed:6*u*(1-u)*stroke*fps/travel}
}
export function bottlePose(group,lane,frame){
 const {step,u,jet,dose}=timing(frame),at=group+step
 const progress=Math.max(0,Math.min(n,at+smooth(u)))
 return {x:coord(progress)+ports[lane],y:0,yaw:0,fill:at===9?dose:+(at>9),jet:at===9?jet:0}
}

// One cohort already on the line and one entering the enclosed blower. Their
// positions are monotonic even for fractional sampling in external USD tools.
function batches({cell,own,bottling,cyl,animate,paint}){
 const axis=cell('Envases_en_transito',0,0,0,bottling)
 const cap=new LatheGeometry([[.04,-.006],[.043,-.006],[.043,0],[.045,.002],[.045,.024],[.041,.028],[.0001,.028]].map(p=>new Vector2(...p)),16).rotateX(Math.PI/2)
 const wrap=new CylinderGeometry(.0875,.0875,.103,20,1,true).rotateX(Math.PI/2)
 const ribbon=new PlaneGeometry(.064,.016).rotateX(Math.PI/2).translate(0,-.088,0)
 function attach(node,name,geometry,color){
  const o=new Mesh(geometry,paint[color]);o.name=name;o.userData.kind='Mesh';node.add(o);return o
 }
 const keys=(o,times,pose)=>{
  const frames=[...new Set([0,...times.filter(f=>f>0&&f<end),end])].sort((a,b)=>a-b)
  const data=frames.map(f=>[f,...pose(f)])
  animate(o,data.map(([f,x,z])=>[f,x,0,z]))
  o.userData.keys.forEach((k,i)=>{k.s=data[i][3]})
  o.scale.fromArray(o.userData.keys[0].s)
 }
 for(let i=1-n;i<n;i++){
  const tray=cell('Trio_'+String(n+i).padStart(2,'0'),0,0,0,axis)
  const enter=-i*period,leave=(n-i)*period
  const samples=[enter-1,enter,leave-1,leave]
  for(let f=Math.max(0,enter);f<Math.min(end,leave);f+=period){
   for(let t=hold;t<hold+travel;t+=2)samples.push(f+t)
   samples.push(f+hold+travel)
  }
  keys(tray,samples,f=>{
   const size=f<enter||f>=leave?small:1
   return [bottlePose(i,1,f).x,deck,[size,size,size]]
  })
  const capTime=(11-i)*period,labelTime=(13-i)*period
  own(tray)
  for(let j=0;j<3;j++){
   const bottle=cell('PET_'+(j+1),ports[j],0,0,tray)
   bottle.scale.setScalar(scale)
   waterBottle(bottle,f=>bottlePose(i,j,f),{end,fps,nozzle:.485,scale})
   // The neck ring stays on the PET during every processing step.
   cyl('clear',ports[j],0,.397*scale,.044*scale,.006*scale,'z',16)
   if(capTime<end){
    const lid=attach(bottle,'Tapon',cap,'red')
    keys(lid,Array.from({length:25},(_,t)=>t+capTime),f=>{
     const t=f-capTime
     const size=small+(1-small)*smooth((t-3)/4)
     const top=.455+.118*(1-smooth((t-7)/17))
     return [0,top-.028*size,[size,size,size]]
    })
   }
   if(labelTime<end){
    // Open sleeves have no horizontal discs inside the PET when collapsed.
    const label=attach(bottle,'Etiqueta',wrap,'scarlet')
    attach(label,'Banda',ribbon,'white')
    keys(label,[3,4,8,12,16,20,24,28,32,36].map(t=>t+labelTime),f=>{
     const size=small+(1-small)*smooth((f-labelTime-4)/32)
     const radial=f-labelTime<4?small:1
     return [0,.135+size*.0515,[radial,radial,size]]
    })
   }
  }
 }
}

export function buildBottling(api){
 const {bottling,packing,cell,own,cyl,box,soft,pipe,ring,lettering,animate,collider,hmi,beacon,shadow}=api
 function part(name,x=0,y=0,z=0,parent=bottling){
  const o=cell(name,x,y,z,parent);own(o);return o
 }
 const left=coord(0)-.46,right=coord(n)+.46
 const rail=part('Cinta_envases_indexada',(left+right)/2)
 const len=right-left
 shadow(0,0,0,len*1.12,.88)
 collider(rail,'fixed',187,'box',[len/2,.207,.077],[0,0,deck-.077])
 box('tire',0,0,deck-.043,len,.326,.086)
 for(const s of [-1,1]){
  box('steel',0,s*.188,deck-.085,len,.058,.17)
  box('dark',0,s*.219,deck-.113,len,.02,.032)
  box('polish',0,s*.091,deck+.047,len,.012,.014)
  for(let u=-len/2+.18;u<len/2;u+=.52){
   box('zinc',u,s*.182,deck+.027,.026,.032,.058)
   box('tire',u,s*.137,deck+.047,.028,.096,.018)
  }
 }
 for(const x of [-10.7,-9.6,-8.56,-6.29,-5.58,-4.64,1.97,2.59]){
  part('Apoyo_cinta',x)
  for(const s of [-1,1]){
   cyl('dark',0,s*.18,.446,.048,.8)
   cyl('rubber',0,s*.18,.032,.079,.063)
  }
  box('steel',0,0,.265,.074,.42,.072)
 }

 // PET preforms are supplied from the robot cell to a transparent hopper.
 // The mould enclosure screens only the creation of the incoming batches.
 const blower=part('Sopladora_PET',origin)
 shadow(0,0,0,3.54,2.52)
 collider(blower,'fixed',820,'box',[1.1,.659,.398],[0,0,.442])
 soft('dark',0,0,.201,2.12,1.23,.29,.03)
 box('white',0,0,.57,2.22,1.3,.56)
 for(const s of [-1,1]){
  box('steel',0,s*.591,1.381,2.21,.117,1.072)
  box('dark',-.32,s*.657,1.391,1.36,.033,.914)
  for(const dx of [-.646,0]){
   box('panel',dx,s*.685,1.391,.599,.043,.831)
   box('dark',dx+.207,s*.715,1.391,.048,.055,.251)
  }
  box('glass',.644,s*.655,1.405,.44,.037,.624)
  box('zinc',.973,s*.613,1.39,.074,.15,1.07)
  box('steel',.98,s*.403,1.383,.195,.437,1.061)
 }
 box('white',-1.08,0,1.377,.075,1.11,1.088)
 box('white',.98,0,1.762,.195,.472,.318)
 box('white',.98,0,.865,.195,.529,.042)
 soft('white',0,0,2.046,2.253,1.341,.332,.048)
 box('red',0,-.68,2.047,2.141,.036,.237)
 lettering('00 / BLOW',0,-.704,2.047,1.253,.134)
 for(let i=0;i<5;i++)box('panel',.687,-.662,.431+i*.057,.557,.024,.021)
 hmi(-.86,-.76,1.39,.343);beacon(.95,-.55,2.21)
 cyl('zinc',0,0,2.242,.149,.061)
 cyl('cncGlass',0,0,2.44,.152,.34,'z',30,2.16)
 cyl('cncGlass',0,0,2.771,.329,.32,'z',30)
 ring('polish',0,0,2.61,.327,.015)
 cyl('steel',0,0,2.948,.347,.046,'z',28)
 cyl('polish',0,-.503,2.4,.09,.634,'y')
 cyl('zinc',0,-.792,2.4,.115,.056,'y')
 for(let j=0;j<3;j++){
  const count=7+j*3
  for(let k=0;k<count;k++){
   const theta=(k+j*.41)*2*Math.PI/count,r=.115+.053*j
   const x=r*Math.cos(theta),y=r*Math.sin(theta),z=2.488+j*.122
   cyl('clear',x,y,z,.027,.107,'z',8)
   cyl('blue',x,y,z+.055,.032,.015,'z',8)
  }
 }

 // Side panels leave a continuous open tunnel around the belt and its guides.
 // Drive shafts and manifolds are located above the tallest capped bottle.
 for(const [index,s,title,tone] of [[1,5,'RINSE','teal'],[2,9,'FILL','blue'],[3,11,'CAP','red'],[4,13,'LABEL','red']]){
  const hood=part('Estacion_'+title,coord(s),0,0,index<3?bottling:packing)
  shadow(0,0,0,2.77,2.17)
  collider(hood,'fixed',370,'box',[.848,.636,.392],[0,0,.448])
  soft('dark',0,0,.14,1.614,1.19,.166,.024)
  soft('white',0,0,.505,1.704,1.285,.663,.031)
  box(tone,0,-.653,.651,1.656,.036,.088)
  box('panel',0,.583,1.567,1.598,.068,1.468)
  box('grate',0,.542,1.415,1.417,.014,.865)
  for(const a of [-1,1]){
   for(const b of [-1,1]){
    cyl('tire',a*.696,b*.49,.043,.083,.086,'z',8)
    box('steel',a*.793,b*.589,1.539,.081,.083,1.422)
   }
   box('dark',a*.408,-.647,.399,.717,.038,.325)
   for(let j=0;j<4;j++)box('zinc',a*.408,-.674,.31+j*.058,.492,.031,.023)
   box('steel',a*.79,0,2.131,.103,1.167,.184)
   box('dark',a*.788,-.64,1.774,.084,.022,.59)
   box('orange',a*.788,-.658,1.976,.051,.016,.029)
   cyl('polish',a*.671,.338,1.475,.036,1.287,'z',12)
  }
  box('steel',0,-.581,.888,1.637,.117,.103)
  box('lamp',0,-.492,2.195,1.283,.09,.05)
  soft('white',0,0,2.401,1.786,1.369,.355,.042)
  box(tone,0,-.701,2.405,1.707,.038,.267)
  lettering('0'+index+' / '+title,0,-.724,2.405,1.014,.141)
  for(const s of [-1,1])box('panel',0,.335*s,2.589,1.49,.403,.043)
  hmi(.712,-.715,1.397,.308)
  box('dark',.712,-.65,1.022,.052,.082,.296)
  beacon(-.718,-.501,2.569)
  box('steel',0,.188,2.068,1.369,.431,.091)
  if(index<3){
   // Air rinse and water are separate circuits, both fed from the rear.
   cyl('steel',0,.121,2.751,.245,.313,'z',28)
   for(const z of [2.632,2.857])ring('polish',0,.121,z,.247,.015)
   cyl('zinc',0,.121,2.942,.165,.082,'z',20)
   cyl(tone,0,.121,3.027,.101,.091,'z',18)
   cyl('steel',0,.326,2.83,.046,.428,'y')
   pipe('steel',[0,.534,2.83],[0,1.27,2.83],.047)
   pipe('steel',[0,1.27,2.83],[0,1.27,3.94],.047)
   for(let k=0;k<3;k++)cyl('zinc',0,1.271,3.04+k*.407,.066,.059)
   cyl('polish',0,.269,1.932,.069,1.131,'x',16)
   for(const a of ports){
    cyl('zinc',a,0,1.892,.057,.425,'z',16)
    cyl(tone,a,0,1.793,.073,.189,'z',16)
    const nozzle=deck+.485*scale
    cyl('polish',a,0,1.55,.029,.31,'z',16)
    cyl('dark',a,0,1.682,.053,.04,'z',16)
    cyl(tone,a,0,1.528,.045,.086,'z',16)
    cyl('zinc',a,0,nozzle+.035,.032,.064,'z',16)
    cyl('tire',a,0,nozzle+.0015,.019,.003,'z',16)
    pipe('polish',[a,0,1.934],[a,.266,1.934],.034)
    for(const z of [1.71,1.873])ring('steel',a,0,z,.074,.006)
    box('dark',a,.228,1.391,.109,.071,.165)
    box('mint',a,.189,1.416,.056,.009,.023)
   }
   if(index===1){
    // A catch tray below the air knives, not a second belt.
    box('zinc',0,.335,1.008,1.32,.219,.059)
    for(const x of ports)cyl('teal',x,.336,1.062,.076,.059,'z',12)
   }
  }else if(index===3){
   for(const a of ports){
    cyl('steel',a,0,1.956,.081,.474,'z',16)
    cyl('red',a,0,1.81,.089,.247,'z',18)
    pipe('steel',[a,.411,2.173],[a,.044,1.717],.046)
   }
   const spindle=part('Cabezales_taponado',0,0,0,hood)
   for(const a of ports){
    cyl('polish',a,0,capTop+.29,.043,.409,'z',16)
    cyl('tire',a,0,capTop+.024,.036,.048,'z',16)
    cyl('zinc',a,0,capTop+.072,.049,.048,'z',16)
   }
   const schedule=[]
   for(let j=0;j<n;j++){
    for(let t=0;t<45;t++)schedule.push([j*period+t,0,0,.118*scale*(1-smooth((t-7)/17)+smooth((t-27)/15))])
   }
   animate(spindle,[...schedule,[end,0,0,.118*scale]])
  }else{
   for(const a of ports){
    cyl('steel',a,.214,1.543,.026,1.03)
    cyl('red',a,.214,1.143,.148,.068,'z',20)
    for(const z of [1.101,1.185])cyl('zinc',a,.214,z,.151,.014,'z',20)
   }
  }
 }
 part('Circuito_enjuague_y_agua')
 pipe('steel',[coord(5),1.27,3.94],[coord(9),1.27,3.94],.05)
 pipe('steel',[-4.06,1.27,3.94],[-4.06,1.47,3.94],.05)
 for(const x of [coord(5),coord(9),-4.06]){
  for(const sign of [-1,1])cyl('polish',x+.054*sign,1.27,3.94,.063,.029,'x',12)
 }
 part('Control_calidad',-4.966)
 for(const y of [-.365,.365])box('dark',0,y,1.604,.081,.077,1.38)
 box('dark',0,0,2.249,.199,.802,.089);box('cyan',0,0,2.193,.153,.456,.022)
 box('blue',0,0,2.411,.247,.318,.24);hmi(0,-.447,1.729,.326)

 // The group disappears only inside the opaque first chamber. A partition
 // separates the PET indexing track from the independent carton outfeed.
 const packingLine=part('Empaquetadora_PACK',4.025,0,0,packing)
 shadow(0,0,0,3.75,2.78)
 for(const side of [-1,1]){
  const y=side*.838
  for(const x of [-1.233,1.233]){
   cyl('tire',x,y,.046,.077,.092,'z',12)
   box('steel',x,y,1.125,.088,.092,2.077)
  }
  if(side<0){
   box('white',0,y,1.135,2.408,.06,2.052)
   box('panel',0,y-.056,1.531,2.321,.069,1.072)
   box('glass',-.608,y-.097,1.561,.932,.028,.831)
   box('glass',.592,y-.097,1.561,.954,.028,.831)
   for(const a of [-1,1]){
    box('polish',a*.073,y-.126,1.561,.027,.063,.338)
    for(let j=0;j<4;j++)box('dark',a*.523,y-.057,.31+j*.061,.776,.057,.027)
   }
  }else{
   box('white',0,y,.618,2.408,.06,1.027)
   box('panel',0,y,1.788,2.408,.06,.736)
   box('steel',-.682,y,1.276,1.04,.061,.288)
   box('steel',.991,y,1.276,.426,.061,.288)
  }
 }
 for(const s of [-1,1]){
  box('white',-1.228,s*.519,1.134,.08,.546,2.055)
  box('white',1.224,s*.721,1.134,.08,.136,2.055)
 }
 box('white',-1.228,0,1.856,.08,.506,.612)
 box('white',-1.228,0,.439,.08,.506,.693)
 box('white',1.224,0,1.836,.08,1.409,.649)
 box('panel',-.112,0,1.491,.014,1.561,1.345)
 soft('white',0,0,2.389,2.609,1.853,.489,.048)
 box('red',0,-.944,2.394,2.536,.047,.287)
 lettering('05 / PACK',0,-.971,2.394,1.389,.171)
 for(let i=0;i<3;i++)box('panel',0,-.426+i*.426,2.657,2.176,.282,.052)
 hmi(.877,-1.041,1.628,.412);beacon(-1.063,-.533,2.628)
 batches(api)
 return {at:lineStatus}
}
