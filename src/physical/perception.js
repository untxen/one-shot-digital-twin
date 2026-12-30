import {Vector3,Matrix4} from 'three'
import {webCodex,webVision} from '../copilot/web-codex.js'
import {frameJPEG} from '../copilot/capture.js'
import {detectMix,localMix,checkMix} from './mix-vision.js'
import {mode as demoMode,workcellMode} from './mode.js'
import {en,t} from './language.js'
import {detectShapes,localShapes,checkShapes,positionScore,exclude} from './shapes.js'

export const colors=['','azul','roja','amarilla','verde']
export const top=.054
export const mm=n=>Math.round(n*1000)
export const inZone=(x,y)=>x>=.310&&x<=.55&&y>=-.23&&y<=.15

// The only inputs to detection are the photograph, the known height of the
// identical parts and calibration frozen at exposure. No object or scene lookup.
export function calibration(camera,base){
 camera.updateWorldMatrix(true,false)
 // Express the camera in the Panda's metre frame, even in a rotated Y-up
 // document or an editor whose stage units are millimetres.
 const world=base?base.matrixWorld.clone().invert().multiply(camera.matrixWorld):camera.matrixWorld
 return {world:world.toArray(),projection:camera.projectionMatrixInverse.toArray()}
}
export function toWorld({world,projection},u,v,w,h){
 const frame=new Matrix4().fromArray(world)
 const origin=new Vector3().setFromMatrixPosition(frame)
 const ray=new Vector3(2*u/w-1,1-2*v/h,.5)
  .applyMatrix4(new Matrix4().fromArray(projection)).applyMatrix4(frame).sub(origin).normalize()
 if(world[10]<.999||ray.z>-.4||origin.z<=top+.04)return null
 return origin.addScaledVector(ray,(top-origin.z)/ray.z)
}

function classify(r,g,b){
 const hi=Math.max(r,g,b),lo=Math.min(r,g,b)
 if(hi<76||hi-lo<57||hi-lo<.33*hi)return 0
 if(b===hi&&b-r>65&&b-g>25)return 1
 if(r===hi&&g<r*.61&&b<r*.63)return 2
 if(r===hi&&g>r*.64&&b<g*.65)return 3
 if(g===hi&&g-r>37&&g-b>17)return 4
 return 0
}

export function detect({data,width:w,height:h},cal){
 const map=new Uint8Array(w*h),q=new Int32Array(w*h),candidates=[]
 for(let i=0;i<map.length;i++)map[i]=classify(data[4*i],data[4*i+1],data[4*i+2])
 const zero=toWorld(cal,w/2,h/2,w,h),unit=toWorld(cal,w/2+1,h/2,w,h)
 if(!zero||!unit)return []
 const expected=.043/unit.distanceTo(zero)
 for(let start=0;start<map.length;start++){
  const color=map[start]
  if(!color)continue
  let left=w,right=0,up=h,down=0,n=1
  q[0]=start;map[start]=0
  for(let j=0;j<n;j++){
   const k=q[j],u=k%w,v=Math.floor(k/w)
   left=Math.min(u,left);right=Math.max(u,right);up=Math.min(v,up);down=Math.max(v,down)
   for(const a of [k-w,k+w,k-1,k+1])if(map[a]===color&&Math.abs(a%w-u)<=1){
    q[n++]=a;map[a]=0
   }
  }
  const dx=right-left+1,dy=down-up+1
  if(left<=1||up<=1||right>=w-2||down>=h-2||n<.63*expected**2||
   Math.min(dx,dy)<expected*.81||Math.max(dx,dy)>expected*1.3||n<dx*dy*.69)continue
  const u=(left+right+1)/2,v=(up+down+1)/2
  const p=toWorld(cal,u,v,w,h)
  if(!p||!inZone(p.x,p.y))continue
  candidates.push({color:colors[color],u,v,dx,dy,x:p.x,y:p.y,z:top/2})
 }
 return candidates.sort((a,b)=>a.u-b.u||a.v-b.v).map((p,i)=>({...p,id:i+1}))
}
export function markPhoto(raw,items,ids=[],mode=demoMode){
 const {shapes,mixed}=workcellMode(mode)
 const c=document.createElement('canvas')
 c.width=raw.width;c.height=raw.height
 const ctx=c.getContext('2d')
 ctx.drawImage(raw,0,0)
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 17px Arial'
 for(const {u,v,dx,dy,id,yaw} of items){
  const on=ids.includes(id)
  if(mixed){
   if(ids.length&&!on)continue
   if(on){
    ctx.save();ctx.translate(u,v);ctx.rotate(-yaw-Math.PI/2)
    ctx.strokeStyle='#c1ff5b';ctx.lineWidth=3
    const side=Math.hypot(dx,dy)
    ctx.strokeRect(-side*.54,-side*.28,side*1.08,side*.56)
    ctx.restore()
   }
   ctx.fillStyle=on?'#c1ff5b':'#101720'
   ctx.beginPath();ctx.roundRect(u-10,v-8,20,16,4);ctx.fill()
   ctx.font='bold 12px Arial';ctx.fillStyle=on?'#101720':'white'
   ctx.fillText(String(id),u,v+1)
   continue
  }
  const x=Math.round(u-dx/2),y=Math.round(v-dy/2)
  if(on){
   ctx.strokeStyle='#c1ff5b';ctx.lineWidth=4
   ctx.beginPath();ctx.roundRect(x-6,y-6,dx+12,dy+12,7);ctx.stroke()
  }
  ctx.fillStyle=on?'#c1ff5b':'#101720'
  const tx=shapes?Math.round(u)-14:x-8,ty=shapes?Math.max(1,y-25):y-10
  ctx.beginPath();ctx.roundRect(tx,ty,28,22,5);ctx.fill()
  ctx.fillStyle=on?'#111720':'white';ctx.fillText(String(id),tx+14,ty+12)
 }
 return c
}

// Keep the full photograph at left. The second view of each small part is
// an unrotated crop from the same exposure, never a scene identifier or mask.
function detailSheet(raw,items){
 const c=document.createElement('canvas')
 c.width=960;c.height=720
 const ctx=c.getContext('2d')
 ctx.fillStyle='#19212a';ctx.fillRect(0,0,c.width,c.height)
 ctx.drawImage(markPhoto(raw,items,[],'mezcla'),0,0)
 ctx.imageSmoothingQuality='high';ctx.font='bold 16px Arial'
 for(const [i,p] of items.entries()){
  const col=i<24?8+i%4:(i-24)%12,row=i<24?Math.floor(i/4):6+Math.floor((i-24)/12)
  const x=col*80,y=row*80
  const r=Math.max(p.dx,p.dy)*.65
  ctx.fillStyle='#101720';ctx.fillRect(x+1,y+1,78,78)
  ctx.drawImage(raw,p.u-r,p.v-r,2*r,2*r,x+10,y+2,60,60)
  ctx.fillStyle='white';ctx.textAlign='center';ctx.fillText(String(p.id),x+40,y+76)
 }
 return c
}

export async function expose(canvas,camera,id,revision,mode=demoMode,base){
 const {shapes,mixed}=workcellMode(mode)
 const cal=calibration(camera,base),{image,thumb}=frameJPEG(canvas),time=new Date()
 const raw=new Image()
 raw.src=image;await raw.decode()
 const tmp=document.createElement('canvas');tmp.width=raw.width;tmp.height=raw.height
 const ctx=tmp.getContext('2d');ctx.drawImage(raw,0,0)
 const items=(mixed?detectMix:shapes?detectShapes:detect)(ctx.getImageData(0,0,tmp.width,tmp.height),cal)
 const labeled=frameJPEG(markPhoto(raw,items,[],mode)).image
 const sheet=mixed?frameJPEG(detailSheet(raw,items)).image:labeled
 return {id,image,thumb,raw,cal,items,labeled,sheet,time,revision,mode}
}

const colorWords=[/\b(?:azul(?:es)?|blues?)\b/,/\b(?:roj[oa]s?|reds?)\b/,
 /\b(?:amarill[oa]s?|yellows?)\b/,/\b(?:verdes?|greens?)\b/]
const requested=text=>colors.slice(1).filter((_,i)=>colorWords[i].test(text.toLowerCase()))
const labels={azul:'blue',roja:'red',amarilla:'yellow',verde:'green'}
const label=color=>t(color,labels[color])
export function localVision(items,prompt){
 const text=prompt.toLowerCase(),want=requested(text),score=positionScore(text)
 const desc=items.map(p=>'#'+p.id+' '+label(p.color)).join(', ')
 const respond=(answer,targets=[])=>({answer,ids:targets.map(p=>p.id),model:t('Visión local','Local vision')})
 if(!items.length)return respond(t('No se distinguen piezas completas en la zona de recogida.',
  'No complete parts are visible in the pickup area.'))
 if(!want.length&&!score)
  return respond(t('Veo '+desc+'. Para elegir una pieza en modo local, indica su color o posición.',
   'I see '+desc+'. Specify a color or position to select a part.'))
 if(exclude.test(text))
  return respond(t('El modo local no interpreta exclusiones. Usa Copilot o indica solo el color buscado.',
   'Local vision cannot interpret exclusions. Use Copilot or specify the color you want.'))
 const list=items.filter(p=>!want.length||want.includes(p.color))
 if(!list.length)return respond(t('No encuentro la pieza solicitada. Veo '+desc+'.',
  'I cannot find that part. I see '+desc+'.'))
 const targets=score?list.sort((a,b)=>score(a)-score(b)).slice(0,1):list.sort((a,b)=>a.u-b.u)
 return respond(t('Localicé ','I found ')+targets.map(p=>'#'+p.id+' ('+label(p.color)+')').join(t(' y ',' and '))+'.',targets)
}
export function validateSelection(photo,result,prompt){
 const {shapes,mixed}=workcellMode(photo.mode??demoMode)
 if(!Array.isArray(result?.ids)||new Set(result.ids).size!==result.ids.length)
  throw Error(t('Selección ambigua.','The selection is ambiguous.'))
 const found=result.ids.map(id=>photo.items.find(p=>p.id===id))
 if(found.some(p=>!p))throw Error(t('La selección no corresponde a esta foto.','The selection does not match this photo.'))
 if(mixed)return checkMix(found,prompt)
 if(shapes)return checkShapes(found,prompt)
 const want=requested(prompt)
 if(want.length&&!exclude.test(prompt.toLowerCase())&&found.some(p=>!want.includes(p.color)))
  throw Error(t('El color solicitado y los píxeles de la selección no coinciden.',
   'The selected pixels do not match the requested color.'))
 return found
}

export async function ask(photo,prompt,engine,signal,model){
 const {shapes,mixed,promptLimit}=workcellMode(photo.mode??demoMode)
 if(!prompt.trim())throw Error(t('Escribe una pregunta para el análisis.','Enter a question for the analysis.'))
 if(prompt.length>promptLimit)throw Error(t('Usa una pregunta de hasta '+promptLimit+' caracteres.',
  'Use a question of up to '+promptLimit+' characters.'))
 if(engine==='local')return (mixed?localMix:shapes?localShapes:localVision)(photo.items,prompt)
 const prefix=mixed?t('Arriba a la izquierda está la foto numerada. A la derecha y debajo, ampliaciones de cada pieza con su número al pie. Identifica formas y colores en las ampliaciones, y la posición en la foto. Marco = rectángulo hueco, barra = rectángulo macizo. ',
  'Top left is the numbered photo. Right and below are close-ups of those same parts, with each ID underneath. Read colors and shapes in the close-ups and locations in the photo. A frame is hollow, a bar is solid. '):shapes?t('Caja de piezas del mismo color. La etiqueta de cada pieza está justo encima de su silueta. Distingue los círculos sólidos de los anillos perforados. ',
  'All parts in the bin are the same color. Each label is directly above its part. Distinguish solid circles from rings with holes. '):''
 const data={engine,model:model||undefined,prompt:prefix+prompt,image:photo.sheet||photo.labeled,language:en?'en':'es'}
 if(webCodex&&engine==='codex')return webVision('physical',data,signal)
 const response=await fetch('./api/physical',{method:'POST',signal,
  headers:{'Content-Type':'application/json','X-Easy-Twin':'physical'},
  body:JSON.stringify(data)})
 const result=await response.json()
 if(!response.ok)throw Error(result.error||t('Copilot no está disponible.','Copilot is unavailable.'))
 return result
}
