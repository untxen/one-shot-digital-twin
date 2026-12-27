// The returnable PET cassettes travel under the preform tipper hood.
// The carton magazine feeds blanks into the back of the case former.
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
export function feedStock({cell,own,box,soft,pipe,cyl,shadow,lettering,animate,collider,packing,bottling},s,tips){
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
  own(item);box(pet?'panel':'paper',0,0,-h/2,w,d,h)
  if(pet){
   box('teal',0,0,-.009,w+.007,d+.008,.018)
   box('label',0,-d/2-.003,-.068,.17,.006,.064)
   lettering('PET',0,-d/2-.008,-.068,.126,.041,'ink')
   for(const a of [-1,1])for(let j=-1;j<2;j++){
    const X=j*.134,Y=a*.077
    cyl('clear',X,Y,-.065,.033,.096,'z',10)
    cyl('cyan',X,Y,-.025,.035,.01,'z',10)
   }
  }else{
   for(let j=-1;j<2;j++)box('kraft',j*.138,0,.0001,.004,d,.001)
   for(let a of [-1,1])box('wine',0,.168*a,.0003,.54,.026,.001)
  }
  collider(item,'kinematic',pet?1.6:.28,'box',[w/2,d/2,h/2],[0,0,-h/2])
  const keys=[]
  for(const [f,X,Y,Z] of tips){
   const t=f-i*150
   if(t<0)keys.push([f,x,y,top-h*i+height(f)])
   else if(t<=100)keys.push([f,X,Y,Z])
   else{
    const p=ease(Math.max(0,Math.min(1,(t-108)/(pet?70:26))))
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
 const belt=cell('Entrada_'+name,(u+m)/2,(v+n)/2+(pet?0:.15),0,area,pet?pi: -pi/2)
 own(belt)
 const length=Math.hypot(u-m,v-n)+(pet?.68:.30),width=pet?.445:.66
 box('tire',0,0,deck-.038,length,width,.076)
 for(const a of [-1,1]){
  box('steel',0,a*width*.5,deck-.061,length,.038,.112)
  for(const b of [-1,1])box('zinc',b*(length/2-.38),a*width*.46,(deck-.09)/2,.067,.067,deck-.09)
 }
 shadow(0,0,0,2.76,1.51)
 if(!pet)return
 const cover=cell('Volcador_PET',-12.30,-1.23,0,area)
 own(cover)
 box('white',0,0,.508,.854,.735,1.008)
 box('teal',0,0,1.624,.864,.734,.813)
 for(const a of [-1,1])box('panel',0,a*.347,1.12,.856,.042,.212)
 box('steel',-.412,0,1.12,.041,.72,.212)
 box('white',0,-.373,1.72,.746,.018,.147)
 lettering('PET  /  IN',0,-.384,1.72,.649,.089,'ink')
 pipe('polish',[0,0,2.02],[0,0,2.40],.09)
 pipe('polish',[0,0,2.4],[0,.41,2.4],.09)
 for(let z of [2.05,2.30])cyl('zinc',0,0,z,.113,.048)
}
