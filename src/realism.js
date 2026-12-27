// Static fittings share one material batch per family. Their emissive surfaces
// use the plant's existing materials, without adding real-time lights or shadows.
export function installHallFittings({frame,cell,own,box,fitted}){
 const lights=cell('SimReady_Luminarias',0,0,0,frame)
 const alarms=cell('SimReady_Alarmas',0,0,0,frame)
 for(let i=0;i<13;i++){
  const x=-14.5+i*2.42
  own(frame)
  box('dark',x,8,7.73,.135,4.1,.16)
  own(lights)
  // The upper mounting plates meet the underside of the beam at 7.65 m.
  fitted('benchlight',x,6.45,7.14,.095,1.54,.51)
 }
 own(alarms)
 // Back face flush with the inner face of the west columns, facing +X.
 for(const y of [-4.79,4.75])fitted('alarm',-14.355+.178/2,y,2.52,.178,.139,.139)
 own(frame)
}

export function installSamplingTable({fitted,shadow}){
 // Keep the existing collider and weighing surface. The steel top supports
 // the original scale and QA samples at exactly 0.94 m.
 fitted('sstable',0,0,0,1.788,.776,.94)
 for(const a of [-1,1])for(const b of [-1,1])shadow(a*.87,b*.362,0,.24,.21)
}

// Coordinates in metres relative to the A03 bench. The original upper
// surface is at 939.8 mm and its return shelf is at 214.3 mm after fitting.
export function inspectionBench({desk,cell,own,fitted,box,soft,cyl,pipe,lettering,hmi}){
 const top=.94, shelf=.2143
 const part=name=>own(cell(name,0,0,0,desk))
 const screw=(x,y,z)=>cyl('polish',x,y,z,.004,.002,'y',8)
 const strip=(x,y,z,w,h,kind='brushed')=>box(kind,x,y,z,w,.002,h)
 function cable(points,r=.0037){
  for(let i=1;i<points.length;i++)pipe('rubber',points[i-1],points[i],r,8)
 }

 // The rolled front edge of the worktop carries a bolted ID plate. The
 // angle brackets at the back locate the crate without crossing the legs.
 own(desk)
 for(const x of [-.708,-.273]){
  box('zinc',x,.237,top+.018,.093,.01,.036)
  box('steel',x,.256,top+.003,.093,.028,.006)
  for(const a of [-1,1])cyl('polish',x+a*.032,.256,top+.007,.005,.002,'z',6)
 }
 box('tire',-.49,-.389,.875,.434,.009,.092)
 strip(-.49,-.395,.875,.421,.081)
 strip(-.627,-.3965,.875,.11,.08,'lacquer')
 lettering('QA',-.626,-.398,.875,.076,.044)
 lettering('MUESTREO   /   07',-.44,-.397,.875,.228,.027,'tire')
 for(const x of [-.693,-.287])for(const z of [.848,.902])screw(x,-.397,z)
 // Spares rest directly on the original lower shelf, with a folded lip.
 box('zinc',0,-.331,shelf+.016,1.659,.008,.032)
 for(let i=0;i<2;i++){
  const x=i?.385:-.385
  fitted('redcrate',x,0,shelf,.60514,.40514,.25244,i?'blue':'red')
  strip(x,-.2036,.379,.162,.061,'label')
  lettering(i?'RETORNO':'ENVASES',x,-.205,.379,.13,.025,'ink')
 }

 // Washable platform with four levelling feet, an isolated load cell,
 // a removable polished pan and a separate readout on the front apron.
 const sx=.33,sy=-.077
 part('Balanza_QA_07')
 for(const x of [sx-.143,sx+.143])for(const y of [sy-.122,sy+.122]){
  cyl('tire',x,y,top+.006,.021,.012,'z',12)
  cyl('polish',x,y,top+.016,.011,.008,'z',10)
 }
 soft('rubber',sx,sy,top+.023,.358,.316,.012,.005)
 soft('steel',sx,sy,top+.05,.36,.318,.053,.009)
 soft('dark',sx,sy-.16,top+.05,.315,.01,.049,.004)
 strip(sx-.044,sy-.166,top+.05,.171,.037,'glass')
 lettering('1.630',sx-.065,sy-.1675,top+.05,.101,.027,'mint')
 lettering('KG',sx+.014,sy-.1675,top+.046,.027,.014,'white')
 for(let i=0;i<2;i++)fitted('pushbutton',sx+.071+i*.042,sy-.1695,top+.035,.029,.011,.029,c=>c==='mint'?i?'teal':'white':c)
 for(const a of [-1,1])screw(sx+a*.144,sy-.166,top+.05)
 cyl('zinc',sx,sy,top+.083,.066,.013,'z',24)
 cyl('polish',sx,sy,top+.096,.134,.015,'z',48)
 cyl('brushed',sx,sy,top+.104,.129,.001,'z',48)
 const pan=top+.1045
 // Two nylon stops index the test bottle at the centre of the pan.
 for(const a of [-1,1]){
  const x=sx+a*.047
  cyl('rubber',x,sy+.05,pan+.012,.01,.024,'z',16)
  cyl('steel',x,sy+.05,pan+.0245,.005,.001,'z',6)
 }

 // The display is offset from the weighed sample. Power and serial leads
 // loop under the terminal, then enter the back of the scale in glands.
 part('Terminal_de_inspeccion')
 const tx=.565,ty=.18,tz=1.525
 soft('brushed',tx,.302,top+.008,.181,.122,.016,.005)
 for(const x of [tx-.073,tx+.073])for(const y of [.262,.342])
  cyl('polish',x,y,top+.018,.006,.004,'z',6)
 cyl('zinc',tx,.302,top+.027,.038,.022,'z',28)
 cyl('polish',tx,.302,1.244,.022,.532,'z',28)
 cyl('rubber',tx,.302,1.407,.026,.027)
 cyl('rubber',tx,.302,1.089,.026,.017)
 cyl('zinc',tx,.302,1.509,.031,.087)
 cyl('polish',tx,.274,1.51,.021,.063,'y')
 box('dark',tx,.256,1.51,.127,.014,.101)
 hmi(tx,ty,tz,.428,'qa')
 for(let i=0;i<2;i++){
  const x=tx-.101+i*.025,y=.183+i*.014,dx=.017*i
  cyl('rubber',x,y,1.288,.008,.029,'z',10)
  cyl('zinc',x,y,1.299,.011,.009,'z',6)
  const plug=.425+i*.035
  cable([[x,y,1.278],[x,y,1.24],[x+.009,y+.009,1.208],[x+.032,.239,1.169],
   [.524+dx,.274,1.131],[.547+dx,.274,1.097],[.547+dx,.274,1.049],
   [.536+dx,.255,1.017],[plug+.024,.209,.986],[plug+.005,.172,.975],
   [plug,.139,.976],[plug,.092,.987]])
  cyl('tire',plug,.092,.987,.008,.023,'y',10)
  cyl('polish',plug,.084,.987,.01,.006,'y',6)
 }

 // Four machined stainless reference weights in individual foam sockets.
 // Cylinder volume and head proportions track the nominal mass.
 part('Patrones_de_masa')
 soft('charcoal',.703,-.107,top+.015,.208,.259,.03,.008)
 box('tire',.703,-.107,top+.031,.195,.246,.005)
 for(const [x,y,grams] of [[.658,-.051,1000],[.75,-.051,500],[.658,-.16,200],[.75,-.16,100]]){
  const r=.025*Math.cbrt(grams/1000),z=top+.034
  cyl('rubber',x,y,z,r+.005,.001,'z',24)
  cyl('brushed',x,y,z+1.15*r,r,2.3*r,'z',28)
  cyl('polish',x,y,z+2.42*r,r,.24*r,'z',28,.49)
  cyl('steel',x,y,z+2.64*r,r*.49,.2*r,'z',24)
  cyl('polish',x,y,z+2.88*r,r*.69,.28*r,'z',24)
  lettering(grams===1000?'1 KG':String(grams)+' G',x,y,z+3.02*r+.0004,r*1.03,r*.28,'ink','floor')
 }
 strip(.703,-.237,.956,.139,.022,'label')
 lettering('CAL  /  07',.703,-.2385,.956,.093,.012,'ink')

 // Returnable A01 crate with a removable separator. The twelve wells match
 // the 115 mm PET sleeve and two samples are already out for inspection.
 part('SimReady_Caja_retornable')
 const cx=-.49,cy=.021
 fitted('redcrate',cx,cy,top,.60514,.40514,.25244)
 box('wine',cx,cy,top+.012,.552,.37,.012)
 for(const a of [-1,1])box('wine',cx,cy+a*.063,top+.099,.549,.003,.162)
 for(const a of [-1,0,1])for(const b of [-1,0,1])
  box('wine',cx+a*.134,cy+b*.126,top+.099,.003,.122,.162)
 box('wine',cx,cy-.198,top+.133,.211,.011,.124)
 strip(cx,cy-.2045,top+.133,.201,.115,'label')
 lettering('LOTE   07',cx,cy-.206,top+.157,.144,.029,'ink')
 let edge=cx-.079
 for(const n of [2,1,1,3,1,1,2,2,1,1,1,3,2,1,2,3,1,1,1,2,3,1,1]){
  const w=n*.0026
  strip(edge+w/2,cy-.206,top+.111,w,.033,'ink')
  edge+=w+.0028
 }

 part('SimReady_Muestras')
 function sample(x,y,z,show=false){
  fitted('bottle',x,y,z,.1138,.1142,.3003,c=>c==='soda'?'glass':c)
  if(!show)return
  // The sleeve follows the PET shoulder and is clear of the original cap.
  cyl('scarlet',x,y,z+.089,.058,.069,'z',36)
  for(const a of [-1,1])cyl('label',x,y,z+.089+a*.031,.0583,.002,'z',36)
  lettering('NOVA',x,y-.0585,z+.091,.068,.018,'label')
  lettering('07',x,y-.0585,z+.071,.018,.009,'white')
 }
 for(let i=0;i<4;i++)for(let j=-1;j<=1;j++){
  if(j===-1&&i>=2)continue
  sample(cx+(i-1.5)*.134,cy+j*.126,top+.018)
 }
 sample(sx,sy,pan,true)
 cyl('tire',-.012,-.093,top+.002,.075,.004,'z',32)
 sample(-.012,-.093,top+.004,true)
 own(desk)
}
