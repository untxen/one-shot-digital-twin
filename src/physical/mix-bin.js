import * as T from 'three'
import {t} from './language.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

const colors=[['azul','#095cfa'],['roja','#f3292e'],['amarilla','#ffaa05'],['verde','#02b363']]
const forms=['barra','óvalo','rombo','marco']
const finish=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness})

// All outlines use millimeters, with their long dimension on local X. The
// finger gap is measured along local Y. The caller applies yaw to the group.
function profile(form,bevel){
 const s=new T.Shape(),x=18-bevel,y=8.5-bevel
 if(form==='óvalo'){
  s.absellipse(0,0,x,y,0,Math.PI*2,false)
 }else if(form==='rombo'){
  s.moveTo(-x,0);s.lineTo(0,-y);s.lineTo(x,0);s.lineTo(0,y);s.closePath()
 }else{
  const r=.7-bevel
  s.moveTo(-x+r,-y)
  s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r)
  s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y)
  s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r)
  s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y)
  if(form==='marco'){
   const hole=new T.Path(),a=11.5+bevel,b=4+bevel
   hole.moveTo(-a,-b);hole.lineTo(-a,b);hole.lineTo(a,b);hole.lineTo(a,-b);hole.closePath()
   s.holes.push(hole)
  }
 }
 return s
}

function layer(form,height,bevel){
 const geo=new T.ExtrudeGeometry(profile(form,bevel),{
  depth:height-2*bevel,bevelSize:bevel,bevelThickness:bevel,
  bevelSegments:2,curveSegments:form==='óvalo'?24:4
 })
 // Normalize after beveling so even the acute diamond corners stay within
 // the specified physical envelope of 36 by 17 mm.
 geo.center()
 const size=geo.boundingBox.getSize(new T.Vector3())
 geo.scale(.036/size.x,.017/size.y,.001*height/size.z)
 return geo
}

function tray(root){
 const tray=new T.Group()
 tray.name='Caja de piezas mixtas'
 tray.position.set(.43,-.047,0)
 root.add(tray)
 const lining=finish('#4a5056',.08,.74),rail=finish('#667982',.52,.43)
 const dark=finish('#34434c',.42,.44),metal=finish('#a8b4bc',.7,.31)
 function bar(x,y,z,w,d,h,material,r=0){
  const g=r?new RoundedBoxGeometry(w*.001,d*.001,h*.001,2,r*.001)
   :new T.BoxGeometry(w*.001,d*.001,h*.001)
  const m=new T.Mesh(g,material)
  m.position.set(x*.001,y*.001,z*.001)
  tray.add(m)
 }
 bar(0,0,.2,310,418,.4,lining)
 bar(0,-206,9,304,10,18,rail,1.8)
 bar(0,-206,18,288,7,1.6,metal,.75)
 bar(0,-211,9,100,2,9,dark,.8)
 // The lip facing the destination is below the gripper's approach.
 bar(0,206,2.6,304,10,5.2,dark,1.4)
 bar(0,206,5.2,286,5,.9,metal,.42)
 for(const side of [-1,1]){
  bar(side*153,0,10,10,422,20,rail,2)
  bar(side*153,0,20,8,404,1.4,metal,.65)
  bar(side*146,0,.5,2,400,.2,dark)
  for(const end of [-1,1]){
   bar(side*152,end*198,10.5,14,26,21,dark,1.6)
   for(const [radius,segments,z,mat] of [[.003,20,.0211,metal],[.0014,6,.0214,dark]]){
    const bolt=new T.Mesh(new T.CylinderGeometry(radius,radius,.0006,segments),mat)
    bolt.rotation.x=Math.PI/2
    bolt.position.set(side*.152,end*.198,z)
    tray.add(bolt)
   }
  }
 }
}

// Uniform random candidates, followed by short pairwise repulsions. Even
// opposite corners cannot touch: the diagonal is 39.81 mm. Extra clearance
// between equally colored lids keeps their image masks separate.
function positions(parts){
 // One millimeter of X margin keeps pixel rounding inside the calibrated ROI.
 const point=()=>[311+238*Math.random(),-219+344*Math.random()]
 const min=(i,j)=>parts[i].userData.color===parts[j].userData.color?43.2:40.2
 for(let run=0;run<8;run++){
  const p=[]
  for(let i=0;i<parts.length;i++){
   let best,distance=-Infinity
   for(let k=0;k<32;k++){
    const c=point()
    let nearest=Infinity
    for(let j=0;j<i;j++){
     const dx=c[0]-p[j][0],dy=c[1]-p[j][1]
     nearest=Math.min(nearest,Math.sqrt(dx*dx+dy*dy)-min(i,j))
     if(nearest<distance)break
    }
    if(nearest>distance){distance=nearest;best=c}
    if(distance>=0)break
   }
   p.push(best)
  }
  const pad=p.map(()=>[Math.random()*1.8,Math.random()*1.8])
  for(let step=0;step<720;step++){
   let overlap=0
   for(let i=0;i<p.length;i++){
    const a=p[i]
    for(let j=0;j<i;j++){
     const b=p[j],dx=a[0]-b[0],dy=a[1]-b[1]
     const d2=dx*dx+dy*dy,r=min(i,j)
     if(d2>=r*r)continue
     const d=Math.sqrt(d2)
     overlap=Math.max(overlap,r-d)
     if(!d){p[i]=point();break}
     const k=.58*(r-d)/d
     a[0]+=dx*k;a[1]+=dy*k
     b[0]-=dx*k;b[1]-=dy*k
    }
   }
   for(let i=0;i<p.length;i++){
    const a=p[i],[x,y]=pad[i]
    a[0]=Math.max(311+x,Math.min(549-x,a[0]))
    a[1]=Math.max(-219+y,Math.min(125-y,a[1]))
   }
   if(overlap<.035&&p.every(([x,y],i)=>p.every(([u,v],j)=>j>=i||Math.hypot(x-u,y-v)>=min(i,j)-.1)))
    return p.map(([x,y])=>[.001*x,.001*y,(Math.random()-.5)*Math.PI])
  }
 }
 throw Error(t('No se pudieron distribuir las piezas. Vuelve a mezclar.','Unable to place the parts. Try shuffling again.'))
}

export function makeMix(root){
 tray(root)
 const body=finish('#343a40',.21,.48)
 const caps=colors.map(([,color])=>finish(color,.02,.65))
 const geometry=forms.map(form=>[layer(form,16.5,.4),layer(form,1.5,.15)])
 // Three full sets plus two extras. Each color/form pairing occurs 3 or 4 times.
 const blocks=Array.from({length:50},(_,i)=>{
  const form=i===49?2:Math.floor(i/4)%4,color=i%4
  const obj=new T.Group()
  obj.name='Pieza '+(i+1)
  obj.userData={form:forms[form],color:colors[color][0],width:.017}
  const base=new T.Mesh(geometry[form][0],body),lid=new T.Mesh(geometry[form][1],caps[color])
  base.position.z=-.00075
  lid.position.z=.00825
  obj.add(base,lid)
  root.add(obj)
  return obj
 })
 const shuffle=()=>positions(blocks)
 const layout=shuffle()
 blocks.forEach((b,i)=>b.position.set(layout[i][0],layout[i][1],.0094))
 return {blocks,layout,shuffle}
}
