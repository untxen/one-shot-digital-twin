import {Matrix4,Vector2,Vector3,Vector4} from 'three'
import {t} from '../physical/language.js'

const ink='#07202b',mint='#42f8db',orange='#ff9a54',red='#ff5a58'
function svg(tag,parent,attrs={}){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value)
 parent?.append(node)
 return node
}
const xy=p=>p.x.toFixed(2)+' '+p.y.toFixed(2)
const inside=p=>p&&p.w>0&&Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=p.w*(1+1e-12)
// Clip in homogeneous coordinates. Dividing by w first would draw false
// connections across the screen when an endpoint passes behind the camera.
function clip(a,b){
 if(inside(a)&&inside(b))return [a,b]
 let start=0,end=1
 for(const axis of ['x','y','z'])for(const sign of [-1,1]){
  const u=a.w*(1+1e-12)+sign*a[axis],v=b.w*(1+1e-12)+sign*b[axis]
  if(u<0&&v<0)return
  if(u<0)start=Math.max(start,u/(u-v))
  if(v<0)end=Math.min(end,u/(u-v))
  if(start>end)return
 }
 return [a.clone().lerp(b,start),a.clone().lerp(b,end)]
}
function arrows(segments,length,handles){
 if(length<54)return ''
 const spacing=length/Math.min(18,Math.max(1,Math.round(length/118)))
 let center=spacing/2,next=center,travel=0,d=''
 for(const [a,b,size] of segments){
  while(next<travel+size){
   const p=a.clone().lerp(b,(next-travel)/size)
   // An evenly spaced route can put every chevron directly under a handle.
   // Search briefly along the curve without shifting subsequent arrows.
   const hidden=handles.some(q=>q&&q.distanceToSquared(p)<22**2)
   if(hidden&&next+8<center+spacing*.36){next+=8;continue}
   center+=spacing;next=center
   if(hidden)continue
   const dx=(b.x-a.x)/size,dy=(b.y-a.y)/size
   const at=(x,y)=>xy(new Vector2(p.x+dx*x-dy*y,p.y+dy*x+dx*y))
   d+='M'+at(-4,-5)+'L'+at(3,0)+'L'+at(-4,5)
  }
  travel+=size
 }
 return d
}

// SVG shares the viewport's CSS pixels with both the WebGL and CPU canvas.
// Inserting it before the toolbars keeps the camera and editor controls usable.
export function createPathOverlay(view,onPick){
 const root=svg('svg',null,{id:onPick?'pathOverlay':'savedRobotPath',translate:'no',fill:'none','stroke-linecap':'round','stroke-linejoin':'round',
  style:'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden'})
 view.renderer.domElement.after(root)
 function stroke(name,color,width,attributes){
  const halo=svg('path',root,{stroke:ink,'stroke-width':width+3,'stroke-opacity':.8,...attributes})
  const line=svg('path',root,{'data-path':name,stroke:color,'stroke-width':width,...attributes})
  return d=>{halo.setAttribute('d',d);line.setAttribute('d',d)}
 }
 const original=stroke('original','#ff9d59',3.4,{'stroke-dasharray':'7 6'})
 const route=stroke('route',mint,3.2),direction=stroke('direction','#eafffa',2.4)
 const error=stroke('error',red,2.4,{'stroke-dasharray':'5 5'})
 const axes=svg('g',root,{'data-path':'orientation',display:'none'})
 const directions=['#ff777d','#a0e674','#6cb7ff'].map((color,i)=>{
  const bar=svg('path',axes,{stroke:ink,'stroke-width':5})
  const line=svg('path',axes,{stroke:color,'stroke-width':2.5})
  const text=svg('text',axes,{fill:color,stroke:ink,'stroke-width':3,'paint-order':'stroke',
   'font-size':11,'font-weight':750,'text-anchor':'middle'})
  text.textContent='XYZ'[i]
  return {bar,line,text}
 })
 const alert=svg('g',root,{'data-path':'collision',display:'none'})
 svg('circle',alert,{r:21,fill:'#ff35353b',stroke:red,'stroke-width':3})
 const tcp=svg('g',root,{'data-path':'tcp',display:'none'})
 const rim=svg('circle',tcp,{r:7,stroke:ink,'stroke-width':4})
 const ring=svg('circle',tcp,{r:7,stroke:'#fff','stroke-width':2})
 const dot=svg('circle',tcp,{r:3,fill:'#fff',stroke:ink,'stroke-width':1.5})
 const group=svg('g',root),markers=[]
 function marker(i){
  const g=svg('g',group,{'data-waypoint':i,style:onPick?'pointer-events:all;touch-action:none;cursor:grab':'pointer-events:none'})
  const hit=svg('circle',g,{r:15,fill:'transparent'})
  const badge=svg('rect',g,{stroke:ink,'stroke-width':2.5})
  const label=svg('text',g,{'font-weight':750,'font-size':i<99?11:10,'text-anchor':'middle',y:4})
  label.textContent=String(i+1)
  g.onpointerdown=e=>{
   e.preventDefault();e.stopPropagation()
   if(e.button===0&&e.isPrimary!==false)onPick?.(i,e)
  }
  g.onclick=g.ondblclick=g.oncontextmenu=e=>{e.preventDefault();e.stopPropagation()}
  return {g,hit,badge,label}
 }
 const matrix=new Matrix4(),next=new Matrix4()
 let points=[],samples=[],comparison=[],selected=-1,actual=null,target=null,handles=[],rotation,collision
 let w,h,disposed=false
 function project(p){return new Vector4(p.x,p.y,p.z,1).applyMatrix4(matrix)}
 function screen(p){return new Vector2((1+p.x/p.w)*w/2,(1-p.y/p.w)*h/2)}
 function position(p){
  if(!p)return null
  const v=project(p)
  return inside(v)?screen(v):null
 }
 function drawHandles(){
  while(markers.length>points.length)markers.pop().g.remove()
  handles=points.map(position)
  // Keep the selected point and endpoints legible in a dense cluster.
  const occupied=[]
  const last=points.length-1
  for(const i of new Set([selected,0,last,...handles.keys()])){
   const p=handles[i]
   if(p&&!occupied.some(q=>q.distanceToSquared(p)<26**2))occupied.push(p)
  }
  handles.forEach((p,i)=>{
   const {g,hit,badge,label}=markers[i]??=marker(i)
   g.setAttribute('display',p?'inline':'none')
   if(!p)return
   const active=i===selected,endpoint=i===0||i===last,small=!occupied.includes(p)
   // A closed path can have two coincident handles. Never cover the active
   // handle with another badge or let the second one intercept its drag.
   if(small&&occupied.some(q=>q.distanceToSquared(p)<17**2)){
    g.setAttribute('display','none')
    return
   }
   const r=small?4:active||i>=99?12:10.5
   g.setAttribute('transform','translate('+xy(p)+')')
   g.setAttribute('aria-label',t('Punto ','Waypoint ')+(i+1))
   hit.setAttribute('r',small?7:15)
   badge.setAttribute('x',-r);badge.setAttribute('y',-r)
   badge.setAttribute('width',2*r);badge.setAttribute('height',2*r)
   badge.setAttribute('rx',i===last&&i!==0?4:r)
   badge.setAttribute('fill',active?orange:small||endpoint?mint:ink)
   badge.setAttribute('stroke',active||small||endpoint?ink:mint)
   label.setAttribute('display',small?'none':'inline')
   label.setAttribute('fill',active||endpoint?ink:'#fff')
  })
 }
 function drawRoute(path,draw){
  const segments=[]
  let d='',length=0,previous,last
  for(const point of path){
   const end=project(point),span=previous&&clip(previous,end)
   previous=end
   if(!span||!span.every(v=>v.w>0))continue
   const [a,b]=span.map(screen),size=a.distanceTo(b)
   if(!(size>0))continue
   if(!last||last.distanceToSquared(a)>.0001)d+='M'+xy(a)
   d+='L'+xy(b);last=b
   segments.push([a,b,size]);length+=size
  }
  draw(d)
  if(draw===route)direction(arrows(segments,length,handles))
 }
 function drawTCP(){
  const p=position(actual),q=position(target)
  const hit=position(collision)
  alert.setAttribute('display',hit?'inline':'none')
  if(hit)alert.setAttribute('transform','translate('+xy(hit)+')')
  axes.setAttribute('display',q&&rotation?'inline':'none')
  if(q&&rotation){
   // Draw a constant-size projection of the requested TCP axes.
   const inv=view.camera.quaternion.clone().invert()
   directions.forEach(({line,bar,text},i)=>{
    const axis=new Vector3().setComponent(i,1).applyQuaternion(rotation).applyQuaternion(inv)
    const v=new Vector2(axis.x,-axis.y),size=v.length()
    const a=q.clone().addScaledVector(v,15),b=q.clone().addScaledVector(v,47)
    const d=size<.16?'':'M'+xy(a)+'L'+xy(b)
    line.setAttribute('d',d);bar.setAttribute('d',d)
    text.setAttribute('display',size<.42?'none':'inline')
    text.setAttribute('x',q.x+v.x*58);text.setAttribute('y',q.y+v.y*58+4)
   })
  }
  const missed=p&&q&&p.distanceToSquared(q)>9
  error(missed?'M'+xy(p)+'L'+xy(q):'')
  tcp.setAttribute('display',p?'inline':'none')
  if(!p)return
  tcp.setAttribute('transform','translate('+xy(p)+')')
  const near=handles.some(v=>v&&p.distanceToSquared(v)<16**2)
  for(const circle of [rim,ring])circle.setAttribute('r',near?15:7)
  ring.setAttribute('stroke',missed?red:'#fff')
  dot.setAttribute('display',near?'none':'inline')
 }
 function sync(redraw=false,move=false){
  if(disposed)return
  const {clientWidth:width,clientHeight:height}=view.host
  if(!width||!height)return
  view.camera.updateMatrixWorld()
  next.multiplyMatrices(view.camera.projectionMatrix,view.camera.matrixWorldInverse)
  if(redraw||w!==width||h!==height||!matrix.equals(next)){
   w=width;h=height;matrix.copy(next)
   drawHandles();drawRoute(comparison,original);drawRoute(samples,route);move=true
  }
  if(move)drawTCP()
 }
 function update(data){
  const redraw='comparison' in data||'points' in data||'samples' in data||data.selected!==undefined&&data.selected!==selected
  if('comparison' in data)comparison=data.comparison
  if('points' in data)points=data.points
  if('samples' in data)samples=data.samples
  if('selected' in data)selected=data.selected
  if('actual' in data)actual=data.actual
  if('target' in data)target=data.target
  if('rotation' in data)rotation=data.rotation
  if('collision' in data)collision=data.collision
  sync(redraw,true)
 }
 return {update,sync,dispose(){disposed=true;root.remove()}}
}
