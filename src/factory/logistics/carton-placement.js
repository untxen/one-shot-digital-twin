import {Matrix4} from 'three'

// Key a load by its address, independently of creation order and animation.
function sample(key){
 let h=2166136261
 for(const ch of key)h=Math.imul(h^ch.charCodeAt(0),16777619)
 h=Math.imul(h^(h>>>16),0x7feb352d)
 h=Math.imul(h^(h>>>15),0x846ca68b)
 return ((h^(h>>>16))>>>0)/4294967296
}
const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))

// Offsets in metres, signed column / row, Z up. Reserve 3 mm for print
// and straps, then constrain rotated corners to their own half of the deck.
// The rack has one wide box per row, with the original 819 mm overwidth.
export function cartonPlacement(load,i,j,level,layers,w,d){
 const mobile=j===0,rack=i===0&&!mobile
 const key=[load,i,j,level].join('/')
 const rand=tag=>sample(key+tag)*2-1
 const top=level===layers-1
 // One unstrapped carton on the stationary shipping pallet projects into
 // the aisle. Its center stays on the carton below, away from fork paths.
 if(load==='Expedicion_3'&&top&&i===1&&j===-1)return {dx:.066,dy:-.128,yaw:12*Math.PI/180}
 const leading=rack?sample(key+'edge')<.23:j===-1&&i===(sample(load+'side')<.5?-1:1)
 const loose=top&&(mobile||leading)
 const degrees=loose?(rack?1.55:2.2)+.55*sample(key+'angle'):rand('angle')*(level?1.25:.72)
 const yaw=degrees*(loose&&rand('hand')<0?-1:1)*Math.PI/180
 const c=Math.cos(yaw),s=Math.abs(Math.sin(yaw))
 const a=w/2+(mobile?.002:0),b=d/2+.003
 const hx=a*c+b*s,hy=b*c+a*s
 if(mobile)return {dx:rand('x')*.017,dy:loose?-.022:rand('y')*.009,yaw}
 const dx=rack?clamp(.015*rand('x'),hx-.429,.429-hx):
  i*clamp(loose?.016+.012*sample(key+'x'):.012*rand('x')+.003,hx-.284,.597-.286-hx)
 const pitch=rack?.2985:.188,edge=rack?.597:.397
 const forward=loose?edge-pitch-hy-.001*sample(key+'y'):.01*rand('y')+.002
 const dy=j*clamp(forward,hy+.002-pitch,edge-pitch-hy)
 return {dx,dy,yaw}
}

// Rotate about the individual carton's footprint, not the assembly origin.
// W07 replaces only the ink batch and must use the same local transform.
export function cartonMatrix(load,i,j,level,layers,x,y,w,d){
 const {dx,dy,yaw}=cartonPlacement(load,i,j,level,layers,w,d)
 return new Matrix4().makeRotationZ(yaw).setPosition(x+dx,y+dy,0)
  .multiply(new Matrix4().makeTranslation(-x,-y,0))
}
