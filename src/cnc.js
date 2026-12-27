// Three-axis vertical mill. All transforms are metres in a Z-up machine frame.
// The same path feeds the DRO, cutter, sliding table and exported material keys.
const half=.15, thick=.056, depth=.0055, radius=.012, span=.17, cutY=-.45, exchangeY=-1.14
const lanes=[-.048,0,.048],end=1200,top=1.128,held=1.10
export const cncView=['CNC · Célula',[-4.67,2.38,2.19],[-6.50,5.13,1.35],55]
export const cncDetail=['CNC · Fresado',[-6.215,5.845,1.425],[-6.50,6.33,1.135],41]
const passes=[],path=[[0,-span,lanes[0],.16],[16,-span,lanes[0],.048]]
for(const [i,y] of lanes.entries()){
 const t=30+i*153
 if(i)path.push([t-22,-span,lanes[i-1],.043],[t-10,-span,y,.043])
 path.push([t,-span,y,-depth],[t+58,span,y,-depth],[t+66,span,y,-depth*2],[t+124,-span,y,-depth*2])
 passes.push({start:t,sign:1,y},{start:t+66,sign:-1,y})
}
path.push([478,-span,lanes[2],.153],[499,.43,lanes[2],.632],[505,.43,lanes[2],.632],
 [539,.43,cutY-exchangeY,.632],[1124,.43,cutY-exchangeY,.632],
 [1164,.43,lanes[0],.632],[1183,-span,lanes[0],.632],[end,-span,lanes[0],.16])
const lerp=(a,b,t)=>a+(b-a)*t
const fraction=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)))
const smooth=t=>t*t*(3-2*t)
const cycle=(t,a,b,c,d)=>smooth(fraction(t,a,b))-smooth(fraction(t,c,d))
const door=t=>cycle(t,540,590,1080,1120)
const jaws=t=>cycle(t,590,618,1012,1038)
const previous=t=>t<675,next=t=>t>=1005
function tool(t){
 const i=path.findIndex(k=>k[0]>=t)
 if(i<1)return path[0].slice(1)
 const a=path[i-1],b=path[i],u=fraction(t,a[0],b[0])
 return [1,2,3].map(j=>lerp(a[j],b[j],u))
}
const engaged=(p,t)=>t>=p.start&&t<=p.start+58
const round=x=>Math.round(x*1000)
const position=(t,a,b,c,d)=>t<a?'Cerrada':t<b?'Abriendo':t<c?'Abierta':t<d?'Cerrando':'Cerrada'
export function cncStatus(f){
 const t=Math.max(0,Math.min(end,f)),[x,y,z]=tool(t)
 const pass=passes.findIndex(p=>engaged(p,t))+1,cutting=!!pass&&Math.abs(x)<half+radius
 const phase=t<30?'Aproximación':t<=460?pass?'Fresado · canal '+Math.ceil(pass/2):'Reposicionamiento':
  t<505?'Retirada del husillo':t<540?'Mesa a intercambio':t<590?'Apertura del resguardo':
  t<618?'Liberando mordaza':t<675?'Recogida del cobot':t<850?'Retirada de la pieza':
  t<1005?'Alimentación de aluminio':t<1038?'Sujeción del bruto':t<1080?'Retirada del cobot':
  t<1120?'Cierre del resguardo':t<1164?'Retorno de mesa':'Arranque del ciclo'
 return {
  phase,x:round(x),y:round(y),z:Math.round(z*1e4)/10,pass,cutting,
  rpm:Math.round(12000*cycle(t,0,20,464,496)),feed:pass?Math.round(2*span*1000*24*60/58):0,
  door:position(t,540,590,1080,1120),clamp:position(t,590,618,1012,1038),
  loaded:!previous(t)&&!next(t)?'Sin pieza':next(t)||t<30?'Bruto':t<460?'En proceso':'Mecanizada'
 }
}

// This same part is carried by the cobot and is reused in its finished-parts tray.
export function drawBillet({box},finished=true){
 if(!finished){box('aluminum',0,0,0,half*2,.16,thick);return}
 box('aluminum',0,0,-depth,half*2,.16,thick-depth*2)
 let edge=-.08
 for(const y of lanes){
  box('aluminum',0,(edge+y-radius)/2,.028-depth,.30,y-radius-edge,depth*2)
  // Narrow, burnished tracks are exposed by the second pass of each slot.
  box('polish',0,y,.01705,.29998,.02398,.0001)
  edge=y+radius
 }
 box('aluminum',0,(edge+.08)/2,.028-depth,.30,.08-edge,depth*2)
}

export function buildCNC({shop,cell,own,box,soft,cyl,pipe,ring,lettering,animate,collider,hmi,shadow}){
 const root=cell('Centro_CNC_01',-6.50,6.78,0,shop)
 const part=(name,x=0,y=0,z=0,parent=root)=>{
  const o=cell(name,x,y,z,parent);own(o);return o
 }
 const steps=(from,to,n=2)=>Array.from({length:Math.floor((to-from)/n)+1},(_,i)=>from+i*n)
 const keys=(o,times,coords)=>{
  const data=Array.from(new Set([0,...times,end])).sort((a,b)=>a-b).map(t=>[t,...coords(t)])
  animate(o,data.map(a=>a.slice(0,5)))
  data.forEach((v,i)=>{if(v[5])o.userData.keys[i].s=v[5]})
  o.scale.fromArray(o.userData.keys[0].s)
 }
 const bolt=(x,y,z,r=.011)=>cyl('polish',x,y,z,r,.008,'y',6)
 const housing=part('Bancada_fundicion')
 shadow(0,0,.001,5.9,4.52)
 collider(housing,'fixed',2120,'box',[1.77,1.36,.41],[0,0,.41])
 soft('dark',0,0,.255,3.54,2.72,.42,.058)
 box('panel',0,0,.62,3.50,2.69,.325)
 box('zinc',0,0,.792,3.5,2.7,.025)
 box('white',0,-1.34,.62,3.51,.077,.42)
 for(let i=0;i<8;i++){
  box('grate',-1.22,-1.383,.513+.033*i,.55,.013,.013)
  box('grate',1.22,-1.383,.513+.033*i,.55,.013,.013)
 }
 for(const a of [-1,1]){
  for(const b of [-1,1]){
   cyl('steel',1.53*a,1.17*b,.057,.105,.114,'z',8)
   box('dark',1.3*a,-1.36,.265+.08*b,.43,.021,.012)
  }
  box('dark',.42*a,-1.384,.62,.034,.023,.34)
 }
 const back=part('Cerramiento_posterior',0,1.302,1.945)
 collider(back,'fixed',90,'box',[1.78,.07,1.13],[0,0,0])
 box('wall',0,0,0,3.56,.14,2.26)
 box('panel',0,-.078,-.196,2.41,.03,1.71)
 const shell=part('Capota_y_filtracion')
 soft('blue',0,0,3.072,3.59,2.77,.324,.049)
 soft('zinc',.15,.42,3.435,1.08,1.02,.405,.055)
 for(let i=0;i<9;i++)box('grate',.15,.076+.086*i,3.644,.85,.047,.015)
 box('white',0,-1.345,2.78,3.52,.092,.259)
 box('blue',0,-1.411,2.618,3.55,.09,.121)
 box('dark',0,-1.398,.842,3.5,.063,.055)
 box('polish',0,-1.426,.856,3.47,.043,.012)
 lettering('CNC  /  01',-.74,-1.395,3.065,1.13,.14)
 lettering('VMC  3X',1.08,-1.395,3.065,.81,.123)
 for(const sign of [-1,1]){
  const wall=part(sign<0?'Chapa_izquierda':'Chapa_derecha',1.70*sign,0,1.865)
  collider(wall,'fixed',92,'box',[.09,1.36,1.06],[0,0,0])
  box('white',0,0,0,.18,2.72,2.12)
  box('panel',.093*sign,.44,-.027,.023,1.19,1.39)
  for(let n=0;n<9;n++)box('grate',.108*sign,.44,-.58+n*.043,.022,.812,.016)
  box('lamp',-.124*sign,-.74,.619,.049,.793,.048)
  const jamb=part(sign<0?'Jamba_izquierda':'Jamba_derecha',1.303*sign,-1.309,1.743)
  collider(jamb,'fixed',34,'box',[.472,.053,.91],[0,0,0])
  box('white',0,0,0,.948,.112,1.82)
  box('dark',-.467*sign,-.06,0,.035,.021,1.77)
  box('blue',0,-.061,-.745,.93,.018,.075)
  if(sign===-1){
   box('dark',0,-.06,.388,.63,.03,.392)
   for(let n=0;n<6;n++)box('charcoal',0,-.08,.24+.054*n,.565,.025,.018)
   box('yellow',0,-.068,-.305,.294,.034,.171)
   box('dark',0,-.089,-.281,.026,.009,.071)
   box('dark',0,-.089,-.344,.026,.009,.023)
  }
  for(const a of [-1,1])for(const b of [-1,1])bolt(.415*a,-.061,.819*b)
  const d=part(sign<0?'Puerta_izquierda':'Puerta_derecha')
  const doorPath=[...steps(540,590),...steps(1080,1120)]
  keys(d,doorPath,t=>[sign*(.413+.824*door(t)),-1.414,1.707])
  collider(d,'kinematic',28,'box',[.413,.042,.839],[0,0,0])
  box('white',0,0,.757,.826,.081,.166)
  box('white',0,0,-.769,.826,.081,.144)
  for(const s of [-1,1]){
   const wide=s===sign
   box('white',wide?s*.372:s*.401,0,-.012,wide?.082:.024,.08,1.373)
   box('rubber',wide?s*.323:s*.381,0,-.012,.016,.066,1.374)
   box('rubber',0,0,s*.679-.012,.692,.062,.015)
  }
  box('cncGlass',-.029*sign,0,-.012,.692,.009,1.344)
  for(const s of [-1,1])box('dark',sign*.366,-.072,s*.24,.036,.087,.031)
  cyl('steel',sign*.366,-.121,0,.018,.535)
  cyl('rubber',sign*.366,-.121,0,.019,.337)
  for(let n=0;n<8;n++)box(n%2?'tire':'yellow',sign*(.02+n*.044),-.045,.75,.044,.009,.049)
 }
 const panel=part('Pupitre_operador',1.365,-1.667,1.647)
 box('zinc',.355,.159,0,.053,.34,.805)
 box('zinc',.295,0,0,.145,.093,.805)
 soft('dark',0,0,0,.565,.189,.857,.024)
 hmi(0,-.094,.12,.527)
 for(let i=0;i<4;i++)for(let j=0;j<8;j++){
  box(j===0?'blue':i===3&&j===7?'mint':'panel',-.211+.06*j,-.107,-.195-.047*i,.05,.025,.035)
 }
 cyl('yellow',.176,-.116,-.378,.037,.046,'y')
 cyl('red',.176,-.142,-.378,.031,.04,'y')
 for(const s of [-1,1])box('dark',.24*s,-.106,-.376,.011,.036,.038)
 const lights=part('Estado_de_maquina',1.409,-.736,3.24)
 cyl('tire',0,0,.105,.032,.21)
 for(const [i,color] of ['teal','orange','wine'].entries()){
  cyl('dark',0,0,.219+i*.093,.057,.021)
  cyl(color,0,0,.265+i*.093,.055,.073)
 }
 const status=part('Piloto_ciclo',0,0,.265,lights)
 cyl('mint',0,0,0,.057,.071)
 keys(status,[525,526,1120,1121],f=>[0,0,.265,0,(f>525&&f<=1120)?[.5,.5,.5]:[1,1,1]])
 const transit=part('Piloto_intercambio',0,0,.358,lights)
 cyl('led',0,0,0,.057,.071)
 keys(transit,[525,526,1120,1121],f=>[0,0,.358,0,(f>525&&f<=1120)?[1,1,1]:[.5,.5,.5]])

 // Y slide carries a small T-slot table and a self-centering vise.
 const rail=part('Guias_longitudinales')
 for(const s of [-1,1]){
  box('dark',s*.238,-.507,.819,.095,1.60,.028)
  box('polish',s*.238,-.507,.842,.068,1.6,.02)
  box('grate',s*.56,-.52,.812,.324,1.49,.018)
  for(let j=0;j<15;j++)box('zinc',s*.56,-1.20+.095*j,.822,.305,.029,.012)
 }
 cyl('steel',0,-.502,.836,.024,1.632,'y')
 const table=part('Eje_Y_Mesa')
 keys(table,path.map(k=>k[0]),f=>[0,cutY-tool(f)[1],.912])
 collider(table,'kinematic',136,'box',[.353,.19,.042],[0,0,-.042])
 box('panel',0,0,-.043,.704,.377,.078)
 box('zinc',0,0,-.008,.704,.38,.012)
 for(let i=0;i<7;i++)box('steel',0,(i-3)*.054,-.001,.704,.048,.002)
 for(const s of [-1,1]){
  box('dark',s*.238,0,-.067,.111,.284,.029)
  for(const v of [-1,1]){
   box('zinc',s*.244,v*.105,.014,.078,.051,.026)
   cyl('dark',s*.244,v*.105,.036,.018,.022,'z',6)
   cyl('steel',s*.244,v*.105,.048,.01,.004,'z',6)
  }
 }
 soft('blue',0,0,.053,.461,.366,.106,.008)
 box('panel',0,0,.124,.423,.35,.036)
 box('steel',0,0,.151,.30,.13,.018)
 for(let n=0;n<6;n++)box('yellow',-.172+.066*n,-.185,.052,.026,.007,.038)
 for(const s of [-1,1]){
  const jaw=part(s<0?'Mordaza_anterior':'Mordaza_posterior',0,0,0,table)
  keys(jaw,[...steps(590,618),...steps(1012,1038)],t=>[0,s*(.102+.045*jaws(t)),.161])
  box('dark',0,0,0,.354,.044,.04)
  box('polish',0,-s*.018,0,.35,.008,.042)
  for(const x of [-.132,-.057,.057,.132]){
   cyl('tire',x,s*.023,0,.009,.004,'y',10)
   cyl('steel',x,s*.025,0,.006,.003,'y',6)
  }
 }
 const work=part('Aluminio_300x160x56',0,0,held-.912,table)
 drawBillet({box})
 keys(work,[674.999,675,1004.999,1005],t=>[0,0,held-.912,0,previous(t)||next(t)?[1,1,1]:[.0001,.0001,.0001]])
 // Each cut removes a 5.5 mm layer by reducing the remaining stock from the feed side.
 for(const [i,p] of passes.entries()){
  const layer=part('Pasada_'+(i+1),0,0,0,work)
  box('aluminum',0,0,0,half*2,radius*2,depth)
  const touch=p.start+58*(span-half-radius)/(span*2)
  const clear=touch+58*half/span
  keys(layer,[touch,clear-.0001,clear,900,901],t=>{
   const done=t>900?0:fraction(t,touch,clear)
   return [p.sign*half*done,p.y,.028-depth*(.5+(i%2)),0,[Math.max(.0001,1-done),1,done===1?.0001:1]]
  })
 }

 // Overhead X carriage on a stationary column. The spindle nose is the Z origin.
 const column=part('Columna_y_puente')
 for(const s of [-1,1]){
  box('panel',.91*s,.50,1.827,.356,.716,2.02)
  box('zinc',.91*s,.125,1.827,.306,.046,1.995)
 }
 box('dark',0,.314,2.223,2.209,.537,.853)
 for(const h of [1.907,2.529]){
  box('steel',0,.029,h,2.05,.068,.071)
  for(let i=-9;i<=9;i++)bolt(i*.106,-.009,h,.009)
 }
 for(let i=0;i<19;i++)box(i%2?'zinc':'panel',-.771+.086*i,.036,2.219,.086,.055,.376)
 box('lamp',0,-1.106,2.847,1.56,.071,.047)
 const bridge=part('Eje_X_Carro')
 keys(bridge,path.map(k=>k[0]),t=>[tool(t)[0],cutY,0])
 box('blue',0,.337,2.194,.47,.213,1.223)
 for(const s of [-1,1]){
  box('steel',.169*s,.217,2.135,.069,.061,1.30)
  for(let i=0;i<9;i++)bolt(.169*s,.185,1.607+i*.123,.008)
 }
 const spindle=part('Eje_Z_Cabezal',0,0,0,bridge)
 keys(spindle,path.map(k=>k[0]),t=>[0,0,top+tool(t)[2]])
 collider(spindle,'kinematic',91,'box',[.192,.19,.315],[0,0,.571])
 soft('white',0,0,.573,.39,.39,.61,.038)
 box('blue',0,-.197,.403,.345,.013,.087)
 lettering('VMC',0,-.207,.405,.184,.044)
 for(let n=0;n<6;n++)box('grate',0,-.20,.62+n*.027,.225,.011,.009)
 cyl('zinc',0,0,.248,.127,.072)
 cyl('dark',0,0,.204,.111,.038)
 cyl('steel',0,0,.169,.079,.052)
 ring('polish',0,0,.151,.078,.005)
 for(let n=0;n<8;n++){
  const a=Math.PI*n/4
  cyl('charcoal',.096*Math.cos(a),.096*Math.sin(a),.179,.008,.018,'z',6)
 }
 for(const s of [-1,1]){
  for(let i=0;i<8;i++){
   const u=i/8,v=(i+1)/8
   pipe(i===7?'orange':i%2?'blue':'panel',[s*(.122-.07*u*u),-.032,.272-.206*u],[s*(.122-.07*v*v),-.032,.272-.206*v],.009,8)
  }
 }
 // Nominal RPM is shown on the DRO. The visible flute rotation is strobed for 24 fps.
 const cutter=part('Fresa_24_mm',0,0,0,spindle)
 cyl('polish',0,0,.122,.058,.042,'z',24,1.13)
 cyl('dark',0,0,.083,.045,.036,'z',24,1.22)
 cyl('zinc',0,0,.061,.031,.018,'z',12,.90)
 cyl('polish',0,0,.032,.011,.043)
 cyl('steel',0,0,.01,.012,.02)
 for(let n=0;n<3;n++){
  const a=2*Math.PI*n/3
  for(let i=0;i<5;i++){
   const b=a+i*.19,c=b+.19
   pipe('dark',[.011*Math.cos(b),.011*Math.sin(b),.002+.006*i],[.011*Math.cos(c),.011*Math.sin(c),.008+.006*i],.00195,6)
  }
  cyl('tire',.044*Math.cos(a),.044*Math.sin(a),.084,.005,.016,'z',6)
 }
 const rpmTime=t=>t<20?t*t/40:t<464?t-10:t<496?454+(t-464)*(1-(t-464)/64):470
 keys(cutter,steps(0,496),t=>[0,0,0,-2*Math.PI*rpmTime(t)*33/470])

 // Short, staggered aluminium curls leave the cutter and fall into the swarf tray.
 for(let n=0;n<6;n++){
  const chip=part('Viruta_'+(n+1)),times=[],spanFrames=10
  for(let i=0;i<5;i++){
   const at=a=>[.0031*Math.cos(a),.0031*Math.sin(a),.0014*a]
   pipe('polish',at(i*1.35),at((i+1)*1.35),.00135,5)
  }
  const a=n*2.39
  const flights=[]
  for(const p of passes)for(let f=p.start+4+n;f<p.start+53;f+=12){
   flights.push(f);times.push(f-.01,...steps(f,f+spanFrames,1),f+spanFrames+.01)
  }
  keys(chip,times,t=>{
   const f=flights.find(k=>t>=k&&t<=k+spanFrames)
   if(f==null)return [0,cutY,.808,0,[.001,.001,.001]]
   const dt=(t-f)/24
   return [tool(f)[0]+Math.cos(a)*(.012+.85*dt),cutY+Math.sin(a)*(.012+.88*dt),top+.006+1.32*dt-4.905*dt*dt,a+dt*26]
  })
 }
 return {root,start:0,at:cncStatus}
}
