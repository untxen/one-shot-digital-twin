// All of these parts are fixed. They go into the current machine's material
// batches, including the elbows and polycarbonate sheets. Dimensions in metres.
import {LatheGeometry,PlaneGeometry,QuadraticBezierCurve3,TubeGeometry,Vector2,Vector3} from 'three'

export function lineHardware({box,soft,cyl,pipe,put}){
 const sheet=new PlaneGeometry()
 const quarter=Math.PI/2
 function elbow(k,a,corner,b,r){
  const path=new QuadraticBezierCurve3(...[a,corner,b].map(p=>new Vector3(...p)))
  put(new TubeGeometry(path,6,r,10,false),k)
 }
 function bolt(x,y,z,axis='y',r=.009){
  cyl('polish',x,y,z,r,.008,axis,6)
 }
 function foot(x,y){
  cyl('tire',x,y,.011,.078,.022,'z',12)
  cyl('brushed',x,y,.036,.076,.028,'z',12,.5)
  cyl('polish',x,y,.087,.016,.076,'z',8)
  cyl('zinc',x,y,.105,.032,.019,'z',6)
  box('steel',x,y,.126,.136,.128,.024)
 }
 function hinge(x,y,z){
  box('zinc',x,y,z,.064,.012,.077)
  cyl('polish',x,y-.009,z,.011,.083,'z',8)
  for(const a of [-1,1])box('dark',x,y-.018,z+a*.016,.013,.005,.004)
 }
 function handle(x,y,z,length){
  for(const a of [-1,1])box('zinc',x,y-.021,z+a*length/2,.029,.045,.029)
  cyl('dark',x,y-.043,z,.014,length+.02,'z',8)
 }
 function latch(x,y,z){
  cyl('dark',x,y,z,.023,.009,'y',10)
  cyl('polish',x,y-.006,z,.016,.007,'y',10)
  box('dark',x,y-.01,z,.003,.003,.02)
 }
 // The head of the levelling screw stops at the recessed plinth. Separate
 // door leaves have a dark gasket, a folded return, two hinges and a cam lock.
 function cabinet(w,d,tone,count=2){
  const y=-d/2,step=(w-.096)/count
  for(const x of [-1,1])for(const a of [-1,1])foot(x*(w/2-.157),a*(d/2-.135))
  box('dark',0,0,.159,w-.078,d-.072,.043)
  soft('white',0,0,.497,w,d,.638,.024)
  box('zinc',0,0,.819,w+.014,d+.014,.008)
  box('brushed',0,0,.831,w+.019,d+.019,.016)
  box('tire',0,y-.003,.477,w-.081,.009,.544)
  for(let i=0;i<count;i++){
   const x=(i+.5-count/2)*step,s=i<count/2?-1:1
   box('brushed',x,y-.011,.477,step-.012,.014,.521)
   box('polish',x,y-.019,.228,step-.04,.004,.006)
   for(const z of [.303,.63])hinge(x+s*(step/2-.01),y-.024,z)
   latch(x-s*(step/2-.083),y-.023,.563)
   // Recessed finger pull with a metal upper lip.
   box('dark',x,y-.02,.553,.156,.005,.036)
   box('steel',x,y-.025,.568,.164,.009,.009)
   box(tone,x,y-.02,.7,step-.024,.005,.024)
   box('zinc',x,d/2+.001,.492,step-.009,.005,.492)
   box('steel',x,d/2+.006,.492,step-.023,.006,.476)
  }
  for(const a of [-1,1]){
   box('panel',a*(w/2+.002),0,.484,.005,d-.158,.502)
   box('brushed',a*(w/2+.007),0,.484,.008,d-.172,.49)
   for(const b of [-1,1])for(const z of [.27,.695])bolt(a*(w/2+.014),b*(d/2-.124),z,'x')
  }
 }
 // The backplates meet the HMI housings at y + 70 mm. The panel arm on
 // the filler attaches to the sill so the optical curtain stays unobstructed.
 function consoleMount(){
  box('brushed',.712,-.606,1.121,.056,.052,.372)
  box('dark',.712,-.606,1.022,.063,.059,.127)
  box('steel',.712,-.606,.951,.095,.073,.023)
  cyl('zinc',.707,-.606,1.316,.034,.045,'z',10)
  box('brushed',.696,-.631,1.397,.082,.028,.169)
 }
 function station(tone){
  cabinet(1.704,1.285,tone)
  // Stainless wash-down bulkhead, removable rear covers and cable channels.
  box('zinc',0,.583,1.529,1.598,.068,1.38)
  box('brushed',0,.541,1.521,1.468,.016,1.344)
  for(const s of [-1,1]){
   box('dark',s*.376,.619,1.535,.738,.008,1.291)
   box('brushed',s*.376,.632,1.535,.724,.018,1.274)
   box('steel',s*.542,.519,1.471,.064,.028,1.252)
   box('zinc',s*.542,.502,1.469,.032,.007,1.208)
   for(const z of [1.046,1.856])bolt(s*.542,.494,z)
   for(const b of [-1,1]){
    box('brushed',s*.793,b*.581,1.534,.081,.067,1.39)
    box('zinc',s*.836,b*.589,1.534,.006,.018,1.375)
    box('polish',s*.838,b*.589,1.533,.006,.006,1.372)
    // Narrow side lights fill the spaces either side of the through-tunnel.
    // The entrance retains 494 mm width and 491 mm above the conveyor deck.
    box('steel',s*.791,b*.26,1.193,.041,.026,.642)
    box('brushed',s*.791,b*.397,.863,.053,.302,.048)
    put(sheet,'cncGlass',s*.791,b*.41,1.199,.274,.624,1,quarter,0,quarter)
   }
   box('brushed',s*.791,0,1.524,.043,1.098,.026)
   put(sheet,'cncGlass',s*.791,0,1.788,1.098,.502,1,quarter,0,quarter)
   box('steel',s*.79,0,2.131,.103,1.167,.184)
   box('zinc',s*.843,0,2.133,.008,.98,.097)
   for(const b of [-1,1])bolt(s*.85,b*.456,2.133,'x')
   // Vertical light curtains guard the open front. Keep the centre clear
   // even in solid view, where the renderer substitutes opaque materials.
   box('dark',s*.779,-.627,1.588,.06,.025,1.215)
   box('yellow',s*.795,-.642,1.588,.021,.006,1.141)
   box('glass',s*.745,-.627,1.589,.008,.022,1.142)
   box('mint',s*.768,-.642,2.134,.016,.006,.023)
   for(const z of [.998,2.181])bolt(s*.779,-.641,z)
   cyl('polish',s*.671,.338,1.472,.036,1.266,'z',12)
   for(const z of [.86,2.084])cyl('zinc',s*.671,.338,z,.058,.042,'z',10)
   box('brushed',s*.673,.338,2.118,.145,.143,.044)
   box('zinc',s*.783,-.589,.891,.113,.108,.103)
   box('zinc',s*.786,-.588,2.196,.113,.108,.059)
  }
  box('steel',0,-.581,.888,1.637,.117,.103)
  box('zinc',0,-.642,.877,1.437,.009,.023)
  for(const s of [-1,1])for(const x of [.198,.593])bolt(s*x,-.649,.877)
  box('zinc',0,-.494,2.212,1.37,.103,.038)
  box('lamp',0,-.494,2.183,1.283,.09,.024)
  consoleMount()
  // Recessed lid seam and captive fasteners on the two roof hatches.
  for(const a of [-1,1]){
   box('dark',0,a*.334,2.584,1.302,.434,.012)
   box('brushed',0,a*.334,2.6,1.283,.413,.021)
   for(const b of [-1,1])for(const c of [-1,1])bolt(b*.6,a*.334+c*.161,2.614,'z')
  }
  // Retro-reflective entry and exit sensors with clamp-on brackets. Lens
  // faces stop at y = 110 mm. The widest bottle has a 58 mm radius.
  for(const a of [-1,1]){
   const x=.583*a
   box('zinc',x,.287,1.164,.036,.122,.028)
   box('brushed',x,.337,1.164,.1,.047,.078)
   box('steel',x,.22,1.21,.081,.019,.124)
   box('dark',x,.18,1.217,.063,.062,.088)
   cyl('steel',x,.139,1.207,.019,.021,'y',10)
   cyl('glass',x,.12,1.207,.015,.018,'y',10)
   box('mint',x,.147,1.246,.023,.005,.009)
   pipe('dark',[x,.18,1.173],[x,.18,1.13],.006,6)
   pipe('dark',[x,.18,1.13],[x,.34,1.108],.006,6)
   pipe('dark',[x,.34,1.108],[a*.644,.34,1.108],.006,6)
  }
 }
 function blower(){
  cabinet(2.22,1.3,'red',3)
  for(const s of [-1,1]){
   // The inspection door is a genuine opening. There is no opaque back
   // plate behind the polycarbonate on either side of the mould cavity.
   box('steel',-.364,s*.591,1.361,1.482,.117,1.044)
   box('dark',-.321,s*.657,1.391,1.366,.022,.921)
   for(const x of [-.646,0]){
    box('brushed',x,s*.677,1.391,.627,.018,.885)
    box('zinc',x,s*.688,1.773,.523,.004,.011)
    if(s<0){
     for(const z of [1.044,1.708])hinge(x-.306,-.692,z)
     handle(x+.241,-.686,1.376,.224)
     latch(x+.237,-.69,1.596)
    }
   }
   for(const [z,h] of [[.956,.234],[1.796,.168]])box('brushed',.658,s*.591,z,.565,.117,h)
   for(const x of [.393,.924])box('steel',x,s*.591,1.393,.034,.117,.639)
   for(const z of [1.076,1.709])box('dark',.658,s*.651,z,.553,.026,.028)
   for(const x of [.405,.911])box('dark',x,s*.651,1.392,.026,.026,.606)
   put(sheet,'cncGlass',.658,s*.651,1.392,.481,.608,1,quarter)
   box('zinc',.973,s*.613,1.359,.074,.15,1.04)
   box('steel',.98,s*.426,1.359,.195,.36,1.04)
   // Tie bars and closing tools sit outside the guide rails.
   for(const z of [1.135,1.638]){
    cyl('polish',.572,s*.354,z,.024,.219,'y',10)
    cyl('zinc',.572,s*.459,z,.053,.084,'y',10)
   }
   box('brushed',.57,s*.274,1.386,.204,.059,.558)
   box('panel',.573,s*.319,1.376,.113,.034,.277)
   box('lamp',.663,s*.445,1.852,.361,.064,.059)
  }
  box('steel',-.86,-.688,1.39,.197,.004,.244)
  box('brushed',-1.08,0,1.36,.075,1.11,1.041)
  box('white',.98,0,1.736,.195,.472,.288)
  // Hopper lid clamps, compression collar and inlet flange screws.
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4,x=Math.cos(a),y=Math.sin(a)
   bolt(.306*x,.306*y,2.975,'z',.012)
   if(i%2===0)box('zinc',.337*x,.337*y,2.908,.042,.063,.096,a)
   bolt(.129*x,.129*y,2.276,'z')
  }
  cyl('brushed',0,0,2.991,.125,.04,'z',16)
  cyl('zinc',0,0,3.027,.077,.035,'z',16)
  for(const s of [-1,1]){
   cyl('polish',0,-.777+s*.023,2.4,.121,.011,'y',16)
   box('zinc',s*1.061,0,2.221,.067,1.054,.024)
  }
 }
 function gauge(x,y,z,angle){
  cyl('zinc',x,y,z,.097,.06,'y',20)
  cyl('polish',x,y-.031,z,.094,.015,'y',20)
  cyl('white',x,y-.04,z,.083,.005,'y',20)
  for(let i=0;i<11;i++){
   const a=(i-5)*.454,p=r=>[x+Math.sin(a)*r,y-.044,z+Math.cos(a)*r]
   pipe(i>8?'red':'dark',p(i%2?.064:.058),p(.076),.0025,4)
  }
  pipe('dark',[x,y-.048,z],[x+.062*Math.sin(angle),y-.048,z+.062*Math.cos(angle)],.004,6)
  cyl('zinc',x,y-.05,z,.01,.012,'y',8)
 }
 function fluidHead(ports,tone){
  // The sanitary feed bends into the vessel, then drops to the dosing
  // manifold. Compression collars straddle the gasket at each quick union.
  cyl('steel',0,.745,2.83,.047,.81,'y',14)
  elbow('steel',[0,1.15,2.83],[0,1.27,2.83],[0,1.27,2.95],.047)
  cyl('steel',0,1.27,3.385,.047,.87,'z',14)
  for(const z of [3.051,3.704]){
   for(const a of [-1,1])cyl('polish',0,1.27,z+a*.012,.065,.019,'z',12)
   cyl('dark',0,1.27,z,.06,.006,'z',12)
  }
  cyl(tone,0,1.27,3.373,.05,.106,'z',14)
  for(const y of [.403,.927])cyl('zinc',0,y,2.83,.069,.038,'y',12)
  cyl('steel',0,.269,2.008,.052,.095,'z',14)
  cyl('zinc',0,.269,2.008,.064,.021,'z',14)
  // Flow instruments and an isolation valve with its quarter-turn lever.
  cyl('polish',0,-.139,2.757,.025,.113,'y',10)
  gauge(0,-.211,2.757,tone==='teal'?-.39:.57)
  cyl('zinc',0,.697,2.83,.082,.134,'y',12)
  cyl('polish',0,.697,2.955,.021,.109,'z',8)
  box(tone,.098,.697,3.018,.249,.048,.026)
  bolt(0,.697,3.035,'z')
  // Adhesive-free clips support each neck sensor and its cable. Nothing
  // hangs in the optical path between the user and the water jet.
  box('brushed',0,.303,1.403,.999,.079,.065)
  for(const s of [-1,1]){
   box('steel',s*.436,.437,1.403,.047,.192,.064)
   cyl('brushed',s*.543,.269,1.932,.08,.046,'x',14)
   cyl('dark',s*.515,.269,1.932,.075,.009,'x',14)
   for(const z of [1.328,1.577]){
    cyl('zinc',s*.58,.463,z,.026,.148,'y',8)
    cyl('polish',s*.58,.393,z,.044,.036,'y',10)
   }
   cyl('steel',s*.58,.39,1.453,.016,.249,'z',10)
  }
  for(const x of ports){
   box('brushed',x,.264,1.391,.124,.012,.178)
   box('zinc',x,.215,1.468,.083,.054,.021)
   cyl('brushed',x,.187,1.358,.028,.03,'y',12)
   cyl('glass',x,.166,1.358,.021,.013,'y',12)
   pipe('dark',[x,.231,1.479],[x,.231,1.523],.009,6)
   pipe('dark',[x,.231,1.523],[x,.536,1.604],.009,6)
   cyl('steel',x,.52,1.6,.026,.026,'y',8)
   cyl('polish',x,0,1.674,.06,.018,'z',12)
   cyl('brushed',x,0,1.455,.034,.023,'z',6)
   cyl('polish',x,.157,1.934,.048,.026,'y',10)
   for(const side of [-1,1]){
    cyl('polish',x+side*.059,-.058,1.794,.007,.157,'z',6)
    for(const z of [1.719,1.868])cyl('zinc',x+side*.059,-.058,z,.013,.012,'z',6)
   }
   box('dark',x,-.078,1.806,.055,.02,.077)
   box('mint',x,-.089,1.822,.02,.004,.009)
  }
 }
 // Water and compressed air have separate takeoffs on the two existing
 // vertical services at y = 1.470 and 1.705. The tubing never shares a tee.
 function processHeader(rinse,fill){
  elbow('steel',[rinse,1.27,3.82],[rinse,1.27,3.94],[rinse+.12,1.27,3.94],.047)
  pipe('steel',[rinse+.12,1.27,3.94],[-4.53,1.27,3.94],.047,14)
  elbow('steel',[-4.53,1.27,3.94],[-4.41,1.27,3.94],[-4.41,1.39,3.94],.047)
  pipe('steel',[-4.41,1.39,3.94],[-4.41,1.585,3.94],.047,14)
  elbow('steel',[-4.41,1.585,3.94],[-4.41,1.705,3.94],[-4.29,1.705,3.94],.047)
  pipe('steel',[-4.29,1.705,3.94],[-4.06,1.705,3.94],.047,14)
  elbow('steel',[fill,1.27,3.82],[fill,1.27,3.94],[fill-.12,1.27,3.94],.047)
  pipe('steel',[fill-.12,1.27,3.94],[-3.94,1.27,3.94],.047,14)
  elbow('steel',[-3.94,1.27,3.94],[-4.06,1.27,3.94],[-4.06,1.39,3.94],.047)
  pipe('steel',[-4.06,1.39,3.94],[-4.06,1.47,3.94],.047,14)
  for(const x of [rinse+.245,-5.965,-4.76,fill-.27]){
   for(const sign of [-1,1])cyl('polish',x+.014*sign,1.27,3.94,.063,.023,'x',12)
   cyl('dark',x,1.27,3.94,.061,.006,'x',12)
  }
  for(const y of [1.47,1.705])cyl('zinc',-4.06,y,3.94,.091,.112,'z',14)
 }
 function drive(x,y){
  // Geared electric drive with radial cooling fins, terminal box and gland.
  box('zinc',x,y,2.635,.352,.324,.049)
  for(const a of [-1,1])for(const b of [-1,1])bolt(x+a*.148,y+b*.13,2.664,'z',.014)
  cyl('brushed',x,y,2.694,.142,.073,'z',18,.777)
  cyl('panel',x,y,2.844,.108,.238,'z',16)
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8
   box('zinc',x+.112*Math.cos(a),y+.112*Math.sin(a),2.842,.021,.012,.19,a)
  }
  cyl('dark',x,y,2.961,.119,.022,'z',16)
  cyl('brushed',x,y,2.998,.118,.053,'z',16,.85)
  box('zinc',x+.144,y,2.845,.087,.121,.137)
  box('steel',x+.193,y,2.847,.012,.119,.128)
  cyl('dark',x+.157,y+.086,2.826,.019,.058,'y',8)
  elbow('dark',[x+.157,y+.115,2.826],[x+.157,y+.206,2.826],[x+.157,y+.206,2.736],.012)
  cyl('dark',x+.157,y+.206,2.673,.012,.126,'z',8)
  cyl('zinc',x+.157,y+.206,2.621,.027,.023,'z',6)
 }
 function capper(ports){
  drive(0,.175)
  box('brushed',0,.438,2.162,.934,.131,.119)
  box('zinc',0,.437,2.097,.827,.112,.017)
  // The moving shaft is 43 mm in radius. A real bore through all the
  // stationary sleeves leaves clearance even at maximum spindle retraction.
  function sleeve(r,height){
   const outline=[[.047,0],[r,0],[r,height],[.047,height],[.047,0]]
   return new LatheGeometry(outline.map(p=>new Vector2(...p)),16).rotateX(quarter)
  }
  const body=sleeve(.089,.243),band=sleeve(.097,.018),seal=sleeve(.074,.034)
  for(const x of ports){
   cyl('steel',x,0,1.976,.081,.093,'z',16)
   put(body,'red',x,0,1.687)
   for(const z of [1.695,1.901])put(band,'polish',x,0,z)
   put(seal,'dark',x,0,1.653)
   for(const s of [-1,1]){
    cyl('polish',x+.074*s,-.063,1.805,.009,.193,'z',8)
    cyl('steel',x+.074*s,-.063,1.925,.017,.024,'z',6)
   }
   // The end of the angled feed tube stops at the back of the chuck.
   pipe('steel',[x,.411,2.144],[x,.108,1.771],.046,12)
   pipe('zinc',[x,.265,1.964],[x,.245,1.94],.057,12)
   box('dark',x,-.09,1.826,.054,.026,.07)
   box('mint',x,-.104,1.847,.024,.004,.012)
  }
 }
 function labeller(ports){
  drive(.284,.184)
  box('brushed',0,.31,1.373,1.086,.123,.064)
  for(const s of [-1,1])box('zinc',s*.484,.444,1.373,.052,.182,.059)
  for(const x of ports){
   box('brushed',x,.234,1.373,.124,.178,.066)
   for(const z of [1.321,1.426,1.979]){
    cyl('zinc',x,.214,z,.055,.039,'z',12)
    cyl('polish',x,.214,z-.022,.049,.008,'z',12)
   }
   cyl('brushed',x,.214,1.249,.055,.112,'z',12)
   cyl('dark',x,.214,1.244,.06,.036,'z',12)
   // A narrow idler on each side of the reel leaves the 120 mm swept
   // bottle corridor and the adjacent reel clear through the whole stroke.
   for(const s of [-1,1]){
    const u=x+.137*s
    box('brushed',x+.069*s,.14,1.301,.163,.052,.023)
    box('brushed',u,.118,1.301,.029,.088,.023)
    cyl('polish',u,.09,1.25,.01,.094,'z',8)
    cyl('dark',u,.09,1.149,.019,.112,'z',12)
    for(const z of [1.087,1.211])cyl('steel',u,.09,z,.021,.012,'z',10)
   }
  }
 }
 function inspection(){
  for(const s of [-1,1]){
   // Mount the vision bridge to the side members instead of hanging its
   // uprights in mid-air. The illuminator sits below the camera housing.
   box('brushed',0,s*.305,.934,.135,.188,.052)
   box('zinc',0,s*.356,.98,.097,.113,.052)
   for(const x of [-.048,.048])bolt(x,s*.305,.964,'z')
   box('zinc',0,s*.365,2.196,.123,.11,.039)
  }
  box('brushed',0,-.36,1.728,.165,.034,.206)
  cyl('zinc',0,0,2.144,.091,.069,'z',14)
  cyl('dark',0,0,2.096,.076,.042,'z',14)
  cyl('glass',0,0,2.071,.054,.01,'z',14)
  box('panel',0,0,2.537,.193,.23,.014)
  for(const s of [-1,1])for(const a of [-1,1])bolt(s*.08,a*.091,2.548,'z')
 }
 return {station,blower,fluidHead,processHeader,capper,labeller,inspection}
}
