import {palletPlacement} from './pallet-placement.js'

// Two additional S02 bays. R04 fits behind the existing corner guard, R05
// accepts a 1200 x 800 mm A07 broadside on the floor and first beam pair.
// Keep the opening free, including the physics shapes, for the lift mast.
export function extendWarehouse({store,cell,own,source,box,cyl,pipe,fitted,lettering,shadow,collider}){
 const aisle=cell('W07_Almacen',0,0,0,store)
 for(const [id,x,y,w,d] of [['R04',15.45,8.48,1.94,1.46],['R05',17.52,8.56,2.176,1.61]]){
  const rack=cell(id+'_SimReady_S02',x,y,0,aisle)
  own(rack)
  fitted('rack',0,0,0,w,d,4.5)
  shadow(0,0,0,w*1.35,d*1.5)
  const front=-d*.463,post=w*.481
  for(const a of [-1,1]){
   const u=a*post
   pipe('zinc',[-post+.06,d*.47+.012*a,a<0?1.853:3.71],[post-.06,d*.47+.012*a,a<0?3.71:1.853],.012,6)
   // Each upright has its own collider to let the forks enter the bay.
   const upright=cell('Montante_'+(a<0?'A':'B'),u,0,0,rack)
   collider(upright,'fixed',94,'box',[.052,d/2,2.25],[0,0,2.25])
   own(upright)
   box('dark',0,front+.057,4.505,.057,.118,.01)
   for(let z=.133;z<4.46;z+=.101){
    if(z>1.54&&z<1.835||z>3.725&&z<3.92)continue
    box('dark',0,front,z,.014,.003,.031)
   }
   own(rack)
  }
  for(const [level,z] of [['02',1.822],['03',3.921]]){
   const deck=cell(id+'_'+level,0,0,z,rack)
   own(deck)
   collider(deck,'fixed',75,'box',[post-.048,-front,.1265],[0,0,-.1265])
   // Longitudinal channels rest on the orange beams. Two cross supports
   // directly under the outside rows of pallet blocks leave the entry clear.
   for(const a of [-1,1]){
    box('brushed',.792*a,0,-.013,.09,d*.894,.026)
    box('brushed',0,.32*a,-.009,1.494,.106,.018)
    for(const b of [-1,1]){
     box('zinc',0,.32*a+.047*b,-.022,1.494,.008,.008)
     cyl('polish',(post-.063)*a,front-.006,-.102+.026*b,.011,.013,'y',6)
    }
    box('orange',a*(post-.065),-front-.03,.091,.063,.056,.183)
   }
   box('orange',0,-front-.03,.138,2*post-.064,.045,.073)
   box('dark',0,front-.005,-.123,.552,.009,.093)
   box('label',0,front-.011,-.123,.539,.006,.082)
   lettering(id+' / '+level,0,front-.015,-.123,.397,.05,'ink')
   for(const a of [-1,1])cyl('zinc',.247*a,front-.016,-.123,.006,.004,'y',6)
  }
  const stock=cell('Reserva_'+id,0,0,0,rack)
  function reserve(z,n){
   const key=id+'_'+z
   const {dx,dy,yaw}=palletPlacement(key,'rack')
   const stack=cell('Pales_'+Math.round(z),dx,dy,z,stock,yaw)
   let halfX=.6,halfY=.4
   for(let i=0;i<n;i++){
    const pose=i?palletPlacement(key+'_'+i,'stack'):{dx:0,dy:0,yaw:0}
    source('pallet','A07_'+i,pose.dx,pose.dy,i*.14082,Math.PI/2+pose.yaw,1,stack)
    const c=Math.cos(pose.yaw),s=Math.abs(Math.sin(pose.yaw))
    halfX=Math.max(halfX,Math.abs(pose.dx)+.6*c+.4*s)
    halfY=Math.max(halfY,Math.abs(pose.dy)+.4*c+.6*s)
   }
   collider(stack,'fixed',12*n,'box',[halfX,halfY,n*.07041],[0,0,n*.07041])
   return stack
  }
  if(id==='R04'){
   reserve(0,4)
   const deck=reserve(1.822,1)
   const trays=cell('Cubetas',deck.position.x,deck.position.y,1.96282,stock,deck.rotation.z)
   for(const a of [-1,1])for(const b of [-1,1])
    source('crate','SimReady_Cubeta_'+(a+1+(b+1)/2),.287*a,.194*b,0,0,.92,trays)
   collider(trays,'fixed',14,'box',[.57,.386,.078],[0,0,.078])
  }
  reserve(3.921,id==='R04'?2:1)
 }
 for(const [id,x] of [['C',16.43],['D',18.61]]){
  const guard=cell('SimReady_Cantonera_'+id,x,7.765,0,aisle)
  own(guard)
  fitted('railCorner',0,0,0,.42549,.33592,.52659)
  collider(guard,'fixed',16,'box',[.213,.168,.263],[0,0,.263])
 }
 // Staging position for the lift. The paint is below the walk mask.
 // The parked skid starts at X=18.42, clear of the right-hand outrigger
 // on the X=17.52 approach from D02 and D03.
 const staging=cell('Recepcion_W07',18.82,6.37,0,aisle)
 own(staging)
 for(const s of [-1,1]){
  box('yellow',s*.439,0,.0025,.048,1.23,.001)
  box('yellow',0,s*.639,.0025,.926,.048,.001)
 }
 lettering('W07',0,-.823,.003,.55,.19,'yellow','floor')
 const barrier=cell('Barrera_de_paso',15,-1.37,0,aisle)
 own(barrier)
 collider(barrier,'fixed',80,'box',[.095,1.63,.515],[0,0,.515])
 for(const z of [.43,.91])cyl('yellow',0,0,z,.043,3.04,'y',12)
 for(const y of [-1.52,0,1.52]){
  box('dark',0,y,.024,.195,.211,.048)
  cyl('yellow',0,y,.53,.065,.982,'z',12)
  for(const h of [.176,.748,1.02])cyl('tire',0,y,h,.067,.048,'z',12)
  for(const a of [-1,1])for(const b of [-1,1])cyl('steel',.072*a,y+.082*b,.055,.012,.014,'z',6)
 }
}
