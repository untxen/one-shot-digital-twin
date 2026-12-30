import {Matrix4,Vector3} from 'three'
import {t} from './language.js'
import {exclude,positionScore} from './shapes.js'

// Todas las medidas en metros. Ni la posición ni el giro de las piezas se
// consultan en la escena. La foto y su calibración son las únicas entradas.
const plane=.0184,length=.036,width=.017
const colors=['','azul','roja','amarilla','verde']
const forms=['barra','óvalo','rombo','marco']

function classify(r,g,b){
 if(b-r>77&&b-g>41)return 1
 if(r-g>75&&r-b>68)return 2
 if(r-b>75&&g-b>56&&r>=g*.93)return 3
 if(g-r>76&&g-b>40)return 4
 return 0
}

// Comparar la máscara con las cuatro plantillas en el sistema de referencia
// de su eje principal. El marco tiene un hueco interior de 23 × 8 mm.
function fit(mask,w,u,v,n,angle,a,b){
 const c=Math.cos(angle),s=Math.sin(angle)
 const left=Math.floor(u-Math.abs(a*c)-Math.abs(b*s)),top=Math.floor(v-Math.abs(a*s)-Math.abs(b*c))
 const right=Math.ceil(2*u-left),bottom=Math.ceil(2*v-top)
 const area=[0,0,0,0],overlap=[0,0,0,0]
 for(let row=top;row<bottom;row++)for(let col=left;col<right;col++){
  const du=col+.5-u,dv=row+.5-v
  const x=Math.abs(du*c+dv*s)/a,y=Math.abs(dv*c-du*s)/b
  if(x>1||y>1)continue
  const on=mask[row*w+col]===255?1:0
  area[0]++;overlap[0]+=on
  if(x*x+y*y<=1){area[1]++;overlap[1]+=on}
  if(x+y<=1){area[2]++;overlap[2]+=on}
  if(x>=23/36||y>=8/17){area[3]++;overlap[3]+=on}
 }
 return area.map((size,i)=>overlap[i]/(size+n-overlap[i]))
}

function identify(mask,w,u,v,n,angle,scale){
 const scores=[0,0,0,0]
 // La compresión JPEG y el antialiasing desplazan el borde hasta un píxel.
 for(const factor of [.96,1,1.04]){
  const half=scale*factor/2
  const iou=fit(mask,w,u,v,n,angle,length*half,width*half)
  for(let i=0;i<4;i++)scores[i]=Math.max(scores[i],iou[i])
 }
 const best=Math.max(...scores),index=scores.indexOf(best)
 scores[index]=0
 if(best<.68||best-Math.max(...scores)<.035)return null
 return forms[index]
}

export function detectMix({data,width:w,height:h},{world,projection}){
 const frame=new Matrix4().fromArray(world),origin=new Vector3().setFromMatrixPosition(frame)
 if(world[10]<.999||origin.z<=plane+.04)return []
 const inv=frame.multiply(new Matrix4().fromArray(projection))
 function project(u,v){
  const ray=new Vector3(2*u/w-1,1-2*v/h,.5).applyMatrix4(inv).sub(origin)
  return origin.clone().addScaledVector(ray,(plane-origin.z)/ray.z)
 }
 const scale=1/project(w/2,h/2).distanceTo(project(w/2+1,h/2))
 const span=length*scale,area=length*width*scale**2
 if(!Number.isFinite(span)||span<18)return []
 const mask=new Uint8Array(w*h),queue=new Int32Array(w*h),items=[]
 for(let i=0;i<mask.length;i++)mask[i]=classify(data[4*i],data[4*i+1],data[4*i+2])
 for(let i=0;i<mask.length;i++){
  const color=mask[i]
  if(!color)continue
  let left=w,right=0,top=h,bottom=0,n=1
  let su=0,sv=0,suu=0,svv=0,suv=0
  queue[0]=i;mask[i]=255
  for(let j=0;j<n;j++){
   const k=queue[j],a=k%w,b=Math.floor(k/w)
   left=Math.min(a,left);right=Math.max(a,right);top=Math.min(b,top);bottom=Math.max(b,bottom)
   su+=a;sv+=b;suu+=a*a;svv+=b*b;suv+=a*b
   for(const next of [k-w,k+w,k-1,k+1])if(mask[next]===color&&Math.abs(next%w-a)<=1){
    queue[n++]=next;mask[next]=255
   }
  }
  const dx=right-left+1,dy=bottom-top+1
  const complete=left>1&&top>1&&right<w-2&&bottom<h-2&&n>=.32*area&&n<=1.28*area&&
   Math.max(dx,dy)<=1.25*span&&Math.min(dx,dy)>=.34*span
  // El autovector mayor de la covarianza 2D define el eje largo de cada tapa.
  const u=su/n+.5,v=sv/n+.5
  const angle=.5*Math.atan2(2*(suv-su*sv/n),suu-svv-(su*su-sv*sv)/n)
  const form=complete&&identify(mask,w,u,v,n,angle,scale)
  for(let j=0;j<n;j++)mask[queue[j]]=0
  if(!form)continue
  const p=project(u,v),{x,y}=p
  if(!(x>=.308&&x<=.56&&y>=-.222&&y<=.14))continue
  const axis=project(u+Math.cos(angle),v+Math.sin(angle)).sub(p)
  // La geometría y la pinza son simétricas al girar 180 grados.
  let yaw=Math.atan2(axis.y,axis.x)
  if(yaw>=Math.PI/2)yaw-=Math.PI
  if(yaw< -Math.PI/2)yaw+=Math.PI
  items.push({color:colors[color],form,x,y,z:.009,yaw,u,v,dx,dy})
 }
 const rows=[]
 for(const p of items.sort((a,b)=>a.v-b.v)){
  if(!rows.length||p.v-rows.at(-1)[0].v>.6*span)rows.push([])
  rows.at(-1).push(p)
 }
 return rows.flatMap(row=>row.sort((a,b)=>a.u-b.u)).map((p,i)=>({...p,id:i+1}))
}

const shapeTerms=[
 /\b(?:barras?|barritas?|bars?|rectangulos?|rectangles?)\b/,
 /\b(?:ovalos?|ovals?|ovalad[oa]s?|elipses?|ellipses?|elliptical)\b/,
 /\b(?:rombos?|diamantes?|diamonds?|rhombus(?:es)?|rhombi)\b/,
 /\b(?:marcos?|frames?)\b/
]
const colorTerms=[
 /\b(?:azul(?:es)?|blues?)\b/,/\b(?:roj[oa]s?|reds?)\b/,
 /\b(?:amarill[oa]s?|yellows?)\b/,/\b(?:verdes?|greens?)\b/
]
const labels={barra:'bar','óvalo':'oval',rombo:'diamond',marco:'frame',azul:'blue',roja:'red',verde:'green',amarilla:'yellow'}
function describe({form,color}){
 const adjective=form==='barra'?color:color.replace(/a$/,'o')
 return t(form+' '+adjective,labels[color]+' '+labels[form])
}
const named=text=>({
 forms:forms.filter((_,k)=>shapeTerms[k].test(text)),
 colors:colors.slice(1).filter((_,k)=>colorTerms[k].test(text))
})
function request(prompt){
 const text=prompt.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const all=named(text),score=positionScore(text)
 // «Barra roja y óvalo azul» solo designa dos combinaciones, aunque haya
 // también barras azules y óvalos rojos en la foto.
 const many=all.forms.length>1&&all.colors.length>1
 const pairs=many?text.split(/\b(?:and|or|y|o|u|e)\b|,/).map(named).filter(s=>s.forms.length||s.colors.length):[all]
 const ambiguous=many&&(pairs.length<2||pairs.some(s=>!s.forms.length||!s.colors.length))
 const matches=p=>pairs.some(s=>(!s.forms.length||s.forms.includes(p.form))&&(!s.colors.length||s.colors.includes(p.color)))
 const otherShape=/\b(?:circulos?|circles?|triangulos?|triangles?|cuadrad[oa]s?|squares?|anillos?|rings?|cruces|cruz|cross(?:es)?)\b/
 const otherColor=/\b(?:morad[oa]s?|purple|negr[oa]s?|black|blanc[oa]s?|white|naranjas?|orange|rosas?|pink)\b/
 const unsupported=otherShape.test(text)||otherColor.test(text)
 const active=!!(all.forms.length||all.colors.length||score)
 return {active,score,matches,ambiguous:ambiguous||exclude.test(text),unsupported}
}

export function localMix(items,prompt){
 const {active,score,matches,ambiguous,unsupported}=request(prompt)
 const respond=(answer,list=[])=>({answer,ids:list.map(p=>p.id),model:t('Visión local','Local vision')})
 if(!items.length)return respond(t('No se distinguen piezas completas en la caja.','No complete parts are visible in the bin.'))
 const counts=forms.map(form=>[form,items.filter(p=>p.form===form).length])
  .filter(([,n])=>n).map(([form,n])=>t(form,labels[form])+' × '+n).join(', ')
 if(ambiguous)return respond(t('Indica la combinación de forma y color que buscas, sin exclusiones.',
  'Specify each shape and color combination you want, without exclusions.'))
 if(!active&&!unsupported)return respond(t('Veo '+counts+'. Elige una forma, un color o una posición.',
  'I see '+counts+'. Choose a shape, color or position.'))
 const list=unsupported?[]:items.filter(matches)
 if(!list.length)return respond(t('No encuentro la pieza solicitada. Veo '+counts+'.',
  'I cannot find that part. I see '+counts+'.'))
 const targets=score?list.sort((a,b)=>score(a)-score(b)).slice(0,1):list
 return respond(t('Localicé ','I found ')+targets.map(p=>'#'+p.id+' ('+describe(p)+')').join(', ')+'.',targets)
}

export function checkMix(found,prompt){
 const {matches,ambiguous,unsupported}=request(prompt)
 if(!ambiguous&&found.some(p=>unsupported||!matches(p)))
  throw Error(t('El color o la forma de la pieza en la foto no coincide con lo solicitado.',
   'The color or shape in the photo does not match the request.'))
 return found
}
