// The returnable PET cassettes travel under the preform tipper hood.
// The carton magazine feeds blanks into the back of the case former.
import {delivered,inletDrive} from './supply-drive.js'
const pi=Math.PI
const ease=t=>t*t*(3-2*t)
export const feeders={
 R01:{id:'R01',source:[1.49,2.14],target:[4.35,2.14],exit:[4.35,1.25],top:1.26,h:.018,deck:1.26,w:.566,d:.418},
 R04:{id:'R04',source:[-11.94,-2.83],target:[-10.69,-1.23],exit:[-12.31,-1.23],top:1.31,h:.122,deck:1.017,w:.51,d:.365}
}
export function supplyPose(f,s,x,y,r){
 const lift=1.94
 const joint=([X,Y])=>{
  const radius=Math.sqrt((X-x)**2+(Y-y)**2-.16**2)
  const angle=Math.atan2(Y-y,X-x)-Math.atan2(.16,radius)-r
  return [Math.atan2(Math.sin(angle),Math.cos(angle))*180/pi,radius]
 }
 const [a,A]=joint(s.source),[b,B]=joint(s.target),bottom=s.deck+s.h
 const t=f%150,keys=[
  [0,a,A,s.top],[6,a,A,s.top],[24,a,A,1.56],[35,a,1.17,lift],
  [73,b,1.17,lift],[84,b,B,1.56],[99,b,B,bottom],[103,b,B,bottom],
  [115,b,1.17,lift],[137,a,1.17,lift],[143,a,A,1.54],[150,a,A,s.top]
 ]
 const j=keys.findIndex(k=>k[0]>=t)
 if(!j)return keys[0].slice(1)
 const p=keys[j-1],q=keys[j],u=ease((t-p[0])/(q[0]-p[0]))
 return [1,2,3].map(i=>p[i]+u*(q[i]-p[i]))
}
export function feedStock(api,s,tips){
 const {cell,own,box,soft,pipe,cyl,shadow,lettering,animate,collider,packing,bottling,fitted}=api
 const pet=s.id==='R04',name=pet?'Preformas':'Cartones',area=cell('Alimentador_'+name,0,0,0,pet?bottling:packing)
 const {h,w,d,top,deck,source:[x,y],target:[u,v],exit:[m,n]}=s
 const magazine=cell('Elevador_'+name,x,y,0,area)
 own(magazine);shadow(0,0,0,1.46,1.35)
 soft('dark',0,0,.082,.871,.68,.145,.02)
 const base=top-8*h-.06
 box('blue',0,0,base*.5,.763,.607,base)
 box('white',0,-.309,base*.62,.64,.015,.152)
 lettering(pet?'PET  06':'BLANK',0,-.32,base*.62,.55,.067,'ink')
 for(const a of [-1,1])for(const b of [-1,1]){
  const X=(w*.5+.053)*a,Y=(d*.5+.043)*b
  box('steel',X,Y,(top-.084)*.5,.053,.048,top-.084)
  box('yellow',X,Y,top-.129,.066,.059,.084)
 }
 const platform=cell('Plataforma',0,0,0,magazine)
 own(platform);box('steel',0,0,-.022,w+.022,d+.018,.044)
 const height=f=>{
  const cycle=Math.min(7,Math.floor(f/150)),t=f-cycle*150
  return h*(cycle+ease(Math.max(0,Math.min(1,(t-26)/25))))
 }
 animate(platform,tips.map(([f])=>[f,0,0,top-8*h+height(f)]))
 for(let i=0;i<8;i++){
  const item=cell(name+'_lote_'+(i+1),0,0,0,area)
  own(item)
  if(pet){
   // The top plane is the vacuum contact surface at z=0. Only the lid
   // reaches it. The original full-height insert fought it for depth.
   soft('teal',0,0,-.008,w+.007,d+.008,.016,.004)
   soft('panel',0,0,-h+.006,w,d,.012,.003)
   for(const a of [-1,1]){
    box('panel',a*(w/2-.011),0,-.063,.022,d-.004,.095)
    box('panel',0,a*(d/2-.005),-.024,w-.04,.01,.017)
    box('panel',0,a*(d/2-.005),-.104,w-.04,.01,.014)
    for(const j of [-1,1])box('panel',j*.204,a*(d/2-.007),-.06475,.018,.014,.0645)
    box('rubber',a*(w/2-.052),0,-.017,.026,d-.044,.003)
   }
   box('panel',0,-d/2+.004,-.065,.169,.012,.078)
   box('label',0,-d/2-.0035,-.065,.149,.003,.054)
   lettering('PET',0,-d/2-.0065,-.065,.107,.035,'ink')
   for(const a of [-1,1])for(let j=-1;j<2;j++){
    const X=j*.134,Y=a*.077
    cyl('clear',X,Y,-.068,.028,.084,'z',16)
    cyl('cyan',X,Y,-.023,.032,.012,'z',16)
   }
  }else{
   box('paper',0,0,-h/2,w,d,h)
   for(let j=-1;j<2;j++)box('kraft',j*.138,0,.00035,.004,d-.002,.00065)
   for(let a of [-1,1])box('wine',0,.168*a,.001,.54,.026,.00058)
  }
  collider(item,'kinematic',pet?1.6:.28,'box',[w/2,d/2,h/2],[0,0,-h/2])
  const keys=[]
  for(const [f,X,Y,Z] of tips){
   const t=f-i*150
   if(t<0)keys.push([f,x,y,top-h*i+height(f)])
   else if(t<=100)keys.push([f,X,Y,Z])
   else{
    const p=delivered(t,pet)
    keys.push([f,u+(m-u)*p,v+(n-v)*p,deck+h])
   }
  }
  // The receiving hood conceals the final tipping/folding stroke.
  animate(item,keys)
  for(const k of item.userData.keys){
   const t=k.frame-i*150
   if(t>(pet?178:134))k.s=[.0001,.0001,.0001]
  }
 }
 // The A05 frame and photoeyes stop just outside the receiving hood. Keep
 // its roller cross-sections round by scaling height and length together,
 // then set the OEM frame on a riser to reach the robot's hand-off plane.
 const lead=pet?.36:.37,run=pet?1.52:.87,width=pet?.448:.648
 const mid=run*.5-lead
 const belt=cell('Entrada_'+name,u-(pet?mid:0),v-(pet?0:mid),0,area,pet?pi:-pi/2)
 const reach=Math.hypot(u-m,v-n)+lead-run+(pet?.288:.08)
 const clear=pet?.423:.582
 inletDrive(api,belt,s,run,width,reach,clear,tips.at(-1)[0])
 collider(belt,'fixed',80,'box',[(run+reach)/2,clear/2,.024],[reach/2,0,deck-.024])
 if(!pet)return
 const cover=cell('Volcador_PET',-12.30,-1.23,0,area)
 own(cover)
 box('white',0,0,.484,.854,.735,.96)
 box('teal',0,0,1.624,.864,.734,.813)
 for(const a of [-1,1])box('panel',0,a*.347,1.12,.856,.042,.212)
 box('steel',-.412,0,1.12,.041,.72,.212)
 // Hinged service panel above the receiving slot; all hardware stays
 // outside the hood. A61 buttons and A01 emergency stop use donor geometry.
 box('rubber',0,-.37,1.632,.808,.01,.727)
 soft('teal',0,-.38,1.632,.794,.015,.712,.006)
 box('white',0,-.389,1.869,.695,.008,.123)
 lettering('PET  /  IN',0,-.394,1.869,.521,.072,'ink')
 for(const a of [-1,1]){
  cyl('steel',-.397,-.389,1.635+a*.237,.013,.087,'z',12)
  box('brushed',.338,-.414,1.55+a*.092,.025,.054,.024)
  cyl('zinc',.338,-.443,1.55+a*.092,.008,.006,'y',6)
 }
 cyl('dark',.338,-.44,1.55,.012,.17,'z',14)
 box('charcoal',-.144,-.393,1.564,.399,.018,.292)
 for(let i=0;i<8;i++)box('zinc',-.144,-.405,1.466+.028*i,.346,.016,.011)
 fitted('buttonbox',.146,-.417,1.528,.08343,.06111,.1691)
 fitted('emergency',.146,-.399,1.403,.05683,.03232,.05635)
 box('zinc',0,-.369,.477,.77,.009,.84)
 box('white',0,-.376,.477,.756,.009,.826)
 for(const a of [-1,1])for(const b of [-1,1])cyl('brushed',a*.348,-.384,.477+b*.382,.008,.007,'y',6)
 for(let i=0;i<8;i++)box('dark',0,-.383,.19+.024*i,.506,.006,.009)
 pipe('polish',[0,0,2.02],[0,0,2.40],.09)
 pipe('polish',[0,0,2.4],[0,.435,2.4],.09)
 for(let z of [2.05,2.30])cyl('zinc',0,0,z,.113,.048)
 for(let i=0;i<8;i++){
  const x=.101*Math.cos(i*pi/4),y=.101*Math.sin(i*pi/4)
  for(const z of [2.079,2.329])cyl('brushed',x,y,z,.007,.011,'z',6)
 }
}
