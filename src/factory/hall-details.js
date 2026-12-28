import {TorusGeometry} from 'three'

// Wall-local coordinates: u runs along the wall, v increases into the hall.
// The open stage and the walk-only shell use the same portal sections.
export function column(wall,fastener,u,v,{bottom=0,top=7.875,depth=.41,guard=true}={}){
 const length=top-bottom,mid=(top+bottom)/2,front=v+depth/2
 wall('frame',u,v,mid,.022,depth-.037,length)
 for(const a of [-1,1])wall('steel',u,v+a*(depth/2-.0095),mid,.297,.019,length)
 wall('steel',u,v,top-.026,.347,depth+.024,.052)
 // End plates seat the transverse beams and stiffen the web.
 for(const z of [7.161,7.764]){
  wall('steel',u,v,z,.294,depth-.037,.018)
  for(const a of [-1,1])wall('panel',u+a*.134,v,z,.022,depth-.038,.143)
 }
 wall('panel',u,v,bottom+.026,.456,depth+.029,.052)
 for(const a of [-1,1])for(const b of [-1,1])
  fastener(u+.185*a,v+b*(depth/2-.049),bottom+.068,.019,.032,true)
 if(bottom)return
 wall('panel',u,front+.009,3.126,.263,.018,.304)
 for(const a of [-1,1])for(const s of [-1,1])fastener(u+.098*a,front+.025,3.126+s*.106,.015,.014)
 if(!guard)return
 // Independent floor guard. The flange is visible through the gaps between
 // the baseplate, upright and bent side returns of its yellow shell.
 wall('safety',u,front+.063,.514,.395,.03,.912)
 for(const a of [-1,1]){
  wall('safety',u+a*.187,v+.084,.514,.022,depth-.043,.912)
  wall('safety',u+a*.187,v+.084,.032,.081,depth-.034,.052)
 }
 for(const z of [.303,.682]){
  wall('frame',u,front+.081,z,.395,.006,.087)
  for(const a of [-1,1])wall('frame',u+a*.2,v+.084,z,.005,depth-.043,.087)
 }
 wall('safety',u,front+.063,.037,.427,.106,.056)
 for(const a of [-1,1])fastener(u+.152*a,front+.101,.075,.011,.021,true)
}

// Extra hardware for the two loading shutters and their walk-only counterparts.
export function dockTrim(wall,fastener,c,v,zWindow,spacing,half){
 wall('frame',c,v+.005,.034,2*half,.044,.068)
 wall('steel',c,v+.016,.081,2*half,.028,.032)
 for(let i=-1;i<=1;i++){
  const u=c+spacing*i
  for(const s of [-1,1]){
   wall('steel',u+s*.412,v+.032,zWindow,.028,.045,.434)
   wall('steel',u,v+.032,zWindow+s*.205,.808,.045,.026)
   for(const a of [-1,1])fastener(u+s*.412,v+.059,zWindow+a*.172,.007,.008)
  }
 }
 for(const a of [-1,1]){
  const u=c+a*(half+.024)
  wall('steel',u,v-.011,2.095,.079,.12,4.19)
  wall('panel',u-a*.031,v+.051,2.095,.019,.014,4.145)
  for(const z of [.16,1.03,1.954,2.878,3.948])fastener(u,v+.057,z,.012,.014)
  // Raised exterior pull handles and bottom-corner brackets.
  const p=c+a*1.188
  wall('frame',p,v+.01,.87,.222,.026,.084)
  wall('steel',p,v+.061,.87,.179,.023,.024)
  for(const s of [-1,1])wall('steel',p+s*.08,v+.041,.87,.025,.048,.044)
 }
}

// Emergency exits in the walk-only south and east façades. A green leaf
// seats in a rebated frame. Local +v faces the walking lane.
export function exitDoor({wall,bolt,bar,alarm},u){
 wall('frame',u,.138,1.161,1.359,.177,2.322)
 wall('emergency',u,.252,1.127,1.195,.049,2.226)
 wall('steel',u,.201,.015,1.383,.293,.029)
 wall('frame',u,.279,.049,1.19,.012,.024)
 wall('bright',u,.281,.189,1.155,.008,.221)
 for(const a of [-1,1]){
  wall('steel',u+a*.641,.234,1.164,.045,.042,2.291)
  wall('frame',u+a*.607,.248,1.141,.014,.024,2.259)
  for(const z of [.11,.268])bolt(u+a*.546,.288,z,.005,.006)
 }
 wall('steel',u,.236,2.288,1.327,.049,.043)
 for(const z of [.363,1.297,2.008]){
  wall('steel',u-.607,.273,z,.088,.015,.099)
  bolt(u-.609,.29,z,.014,.128,true)
  for(const a of [-1,1])bolt(u-.607+a*.031,.284,z,.006,.007)
 }
 // Perimeter glazing beads, steel kick plate, panic bar and door closer.
 wall('frame',u,.285,1.643,.721,.021,.586)
 wall('glass',u,.299,1.643,.679,.009,.544)
 for(const a of [-1,1]){
  wall('steel',u+a*.362,.298,1.643,.019,.016,.617)
  wall('steel',u,.298,1.643+a*.3,.714,.016,.017)
  for(const s of [-1,1])bolt(u+a*.36,.308,1.643+.275*s,.004,.004)
  wall('frame',u+a*.483,.319,1.028,.116,.085,.146)
  wall('steel',u+a*.483,.367,1.028,.079,.014,.108)
  for(const s of [-1,1])bolt(u+a*.483,.378,1.028+s*.035,.006,.008)
 }
 wall('steel',u,.367,1.023,.897,.043,.039)
 wall('frame',u,.377,1.023,.649,.037,.056)
 wall('bright',u,.397,1.023,.588,.004,.024)
 wall('steel',u-.311,.314,2.125,.395,.073,.085)
 wall('frame',u-.311,.352,2.125,.358,.006,.056)
 bolt(u-.427,.316,2.183,.022,.034,true)
 bar(u-.427,.316,2.193,u-.117,.413,2.199,.023)
 bar(u-.117,.413,2.199,u+.126,.265,2.263,.019)
 wall('steel',u+.126,.262,2.263,.105,.044,.042)
 // Illuminated running-person pictogram with a down arrow above the door.
 wall('frame',u,.15,2.587,.741,.189,.359)
 wall('emergency',u,.252,2.587,.713,.015,.327)
 const icon=(x,z,X,Z,s=.018)=>bar(u+x,.266,2.587+z,u+X,.266,2.587+Z,s,'lamp')
 for(const a of [-1,1])icon(-.221+a*.07,-.101,-.221+a*.07,.106)
 icon(-.29,.106,-.151,.106)
 icon(-.29,-.104,-.159,-.104)
 bolt(u-.071,.269,2.664,.023,.013,false,'lamp')
 icon(-.051,.045,-.104,-.026,.041)
 icon(-.052,.049,-.13,.027,.02)
 icon(-.13,.027,-.158,.058)
 icon(-.066,.045,.004,.05)
 icon(.004,.05,.024,.002)
 icon(-.096,-.022,-.159,-.035,.024)
 icon(-.159,-.035,-.192,-.097,.022)
 icon(-.095,-.022,-.038,-.086,.024)
 icon(-.038,-.086,.017,-.053,.022)
 icon(.202,.092,.202,-.081,.04)
 for(const a of [-1,1])icon(.202,-.081,.202+a*.083,-.003,.039)
 const call=u+.91
 wall('steel',call,.138,1.973,.029,.03,1.479)
 wall('frame',call,.101,2.652,.192,.12,.187)
 alarm(call,.251,2.583)
 wall('band',call,.161,1.27,.155,.106,.166)
 wall('bright',call,.217,1.27,.109,.008,.091)
 wall('band',call,.223,1.269,.052,.007,.029)
}

// Constant-radius offsets rise before the logo, drop after its right edge,
// then stay above the highest three-layer load all the way to the east wall.
function utilities({box,cyl,put}){
 const R=.333,r=.095,low=5.03,high=6.83,out=5.605
 const elbows=[-1,1,0,2].map(a=>new TorusGeometry(R,r,16,10,Math.PI/2).rotateZ(a*Math.PI/2).rotateX(Math.PI/2))
 for(let i=0;i<3;i++){
  const y=8.91-.32*i,k=['red','steel','blue'][i],left=-11.396-.325*i,right=-2.46+.325*i
  const run=(a,b,z)=>cyl(k,(a+b)/2,y,z,r,b-a,'x',16)
  const riser=(x,z)=>{
   cyl(k,x,y,(high+z)/2,r,high-z-2*R,'z',16)
   for(const h of [z+R+.044,high-R-.044])cyl('zinc',x,y,h,.105,.052,'z',16)
  }
  run(-14.934,left-R,low)
  put(elbows[0],k,left-R,y,low+R)
  riser(left,low)
  put(elbows[1],k,left+R,y,high-R)
  run(left+R,right-R,high)
  put(elbows[2],k,right-R,y,high-R)
  riser(right,out)
  put(elbows[3],k,right+R,y,out+R)
  run(right+R,19.58,out)
  for(const x of [-14.814,19.536])cyl('zinc',x,y,x<0?low:out,.12,.064,'x',16)
 }
 for(const g of elbows)g.dispose()
 // The trapeze rods terminate at the underside of the actual roof steel.
 for(let i=0;i<8;i++){
  const x=-14.5+4.84*i,z=i===0?low:i<3?high:out
  box('zinc',x,8.59,z-.129,.065,1.091,.046)
  for(const [y,top] of [[8.1,7.65],[9.08,6.99]]){
   cyl('steel',x,y,(top+z-.179)/2,.012,top-z+.179,'z',8)
   box('steel',x,y,top-.014,.084,.085,.028)
   cyl('brushed',x,y,z-.162,.024,.021,'z',6)
  }
  for(let j=0;j<3;j++)cyl('dark',x,8.91-j*.32,z,.106,.064,'x',16)
 }
}

export function fitStructure({frame,cell,own,box,cyl,fitted,put}){
 utilities({box,cyl,put})
 const materials={frame:'dark',panel:'zinc',steel:'brushed',safety:'yellow'}
 for(const west of [false,true]){
  const wall=(k,u,v,z,w,d,h)=>west?box(materials[k],-15+v,u,z,d,w,h):box(materials[k],u,10-v,z,w,d,h)
  const bolt=(u,v,z,r,h,up)=>cyl('steel',west?-15+v:u,west?u:10-v,z,r,h,up?'z':west?'x':'y',6)
  const count=west?4:7,pitch=west?4.77:4.9,start=west?-9.56:-14.7
  // Do not put an upright through the middle of either loading door.
  // Their steel lintel carries two shortened upper columns.
  for(let i=0;i<=count;i++){
   const lintel=!west&&(i===3||i===4),rearRack=!west&&i===5
   if(west&&i===count)continue
   column(wall,bolt,start+i*pitch,rearRack?.402:.44,{
    bottom:lintel?4.773:0,depth:rearRack?.295:.41,guard:!rearRack
   })
  }
  if(!west){
   box('dark',3.445,9.601,4.669,8.921,.29,.208)
   for(const x of [-.874,3.445,7.764]){
    box('brushed',x,9.616,2.285,.176,.283,4.57)
    box('zinc',x,9.616,.029,.204,.31,.058)
   }
   for(const c of [1.31,5.58])dockTrim(wall,bolt,c,.696,1.82,.99,1.803)
  }
  // NVIDIA Structure Beam A01 is a horizontal truss. Its web and bolted
  // end angles remain intact between consecutive bays.
  const girders=cell('SimReady_Vigas_'+(west?'Oeste':'Norte'),west?-14.56:0,west?0:9.56,7.147,frame,west?Math.PI/2:0)
  own(girders)
  for(let i=0;i<count;i++)fitted('beam',start+(i+.5)*pitch,0,0,pitch-.282,.226,.682)
  own(frame)
 }
 // Alarm A01 faces the loading apron. Keep a single local transform for
 // reuse over both personnel exits in the walk shell.
 box('steel',-1.153,9.863,2.552,.189,.144,.205)
 const alarm=cell('SimReady_Aviso_muelle',-1.153,9.702,2.483,frame,-Math.PI/2)
 own(alarm)
 fitted('alarm',0,0,0,.178,.139,.139)
 own(frame)
}

export function fitRacks({racks,cell,own,box,soft,cyl,pipe,fitted,lettering}){
 // S02's beam shoulders at this installed scale are 1.796 and 3.895 m.
 // Neither the pallet support plane nor the reserved empty bay changes.
 for(let i=0;i<3;i++){
  const x=(i-1)*2.18
  fitted('rack',x,0,0,2.176,1.61,4.5)
  for(const z of [1.796,3.895]){
   // Folded galvanised channels span the two orange beams under each pallet.
   for(const a of [-1,1])for(let n=-2;n<=2;n++){
    const u=x+.49*a+.17*n
    box('brushed',u,0,z+.022,.104,1.439,.008)
    for(const s of [-1,1])box('zinc',u+s*.049,0,z+.009,.006,1.439,.018)
   }
   box('orange',x,.715,z+.164,2.044,.045,.073)
   for(const a of [-1,1]){
    box('orange',x+a*.987,.716,z+.117,.063,.056,.183)
    for(const b of [-1,1])cyl('polish',x+a*.976,-.749,z-.076+.026*b,.011,.013,'y',6)
   }
   const label=z>3?z-.058:z-.097
   box('dark',x,-.75,label,.552,.009,.093)
   box('label',x,-.756,label,.539,.006,.082)
   lettering('R0'+(i+1)+' / 0'+(z>3?3:2),x,-.76,label,.397,.05,'ink')
   for(const a of [-1,1])cyl('zinc',x+a*.247,-.761,label,.006,.004,'y',6)
  }
  // Upright perforations, cap plates and rear sway braces. The braces
  // sit behind the load stops and clear all pallet and carton positions.
  for(const a of [-1,1]){
   const u=x+a*1.046
   box('dark',u,-.687,4.505,.057,.118,.01)
   for(let z=.133;z<4.46;z+=.101){
    if(z>1.54&&z<1.835||z>3.725&&z<3.92)continue
    box('dark',u,-.743,z,.014,.003,.031)
   }
   pipe('zinc',[x-.996,.763+a*.012,a<0?1.853:3.71],[x+.996,.763+a*.012,a<0?3.71:1.853],.012,6)
  }
 }
 // Freestanding U guards in the middle bays and the two genuine NVIDIA
 // Rail Corner A01 protectors facing outwards at the ends of the run.
 for(const s of [-1,1]){
  const x=s*1.09
  soft('yellow',x,-.85,.292,.276,.052,.538,.016)
  box('yellow',x,-.874,.023,.323,.124,.042)
  for(const z of [.172,.386])box('tire',x,-.878,z,.255,.005,.056)
  for(const a of [-1,1]){
   box('yellow',x+a*.126,-.766,.286,.023,.162,.52)
   cyl('steel',x+a*.118,-.907,.051,.016,.018,'z',6)
  }
  const guard=cell('SimReady_Cantonera_'+(s<0?'A':'B'),s*3.27,s<0?-.762:-.795,0,racks,s<0?-Math.PI/2:0)
  own(guard)
  fitted('railCorner',0,0,0,.42549,.33592,.52659)
  own(racks)
 }
}
