import {Matrix4,Vector3} from 'three'
import {t} from './language.js'

// Medidas físicas conocidas de las tapas, independientes de cuántas piezas
// hay en la caja y de dónde estén cuando se dispara la cámara.
const plane=.0324,span=.036
const forms=['triángulo','círculo','anillo','cruz','cuadrado']

// La etiqueta depende solo de la silueta. Se compara la máscara completa,
// incluido el hueco del anillo, con cinco plantillas normalizadas.
function silhouette(mask,w,left,up,dx,dy,area){
 const overlap=[0,0,0,0,0],size=[0,0,0,0,0]
 for(let row=0;row<dy;row++){
  const y=Math.abs((2*row+1)/dy-1)
  for(let col=0;col<dx;col++){
   const x=(2*col+1)/dx-1,r2=x*x+y*y
   const on=mask[(row+up)*w+left+col]===2
   // La punta del triángulo mira hacia +Y, a la izquierda en la foto.
   const templates=[2*y<=1+x,r2<=1,r2<=1&&r2>=.25,Math.abs(x)<=1/3||y<=1/3,true]
   for(let k=0;k<forms.length;k++)if(templates[k]){
    size[k]++
    if(on)overlap[k]++
   }
  }
 }
 const scores=overlap.map((n,k)=>({form:forms[k],iou:n/(area+size[k]-n)})).sort((a,b)=>b.iou-a.iou)
 if(scores[0].iou>=.73&&scores[0].iou-scores[1].iou>=.045)return scores[0].form
}

export function detectShapes({data,width:w,height:h},cal){
 const {world,projection}=cal
 const frame=new Matrix4().fromArray(world),origin=new Vector3().setFromMatrixPosition(frame)
 if(world[10]<.999||origin.z<=plane+.04)return []
 const inv=frame.multiply(new Matrix4().fromArray(projection))
 function project(u,v){
  const ray=new Vector3(2*u/w-1,1-2*v/h,.5).applyMatrix4(inv).sub(origin)
  return origin.clone().addScaledVector(ray,(plane-origin.z)/ray.z)
 }
 const expected=span/project(w/2,h/2).distanceTo(project(w/2+1,h/2))
 if(!Number.isFinite(expected)||expected<12)return []
 const mask=new Uint8Array(w*h),queue=new Int32Array(w*h),items=[]
 // El turquesa común permite aislar las tapas del fondo y de los laterales.
 // Las variaciones cromáticas no intervienen en la selección de la forma.
 for(let i=0;i<mask.length;i++){
  const r=data[4*i],g=data[4*i+1],b=data[4*i+2]
  if(g>92&&g-r>60&&b-r>38&&b>g*.58&&b<g*1.14)mask[i]=1
 }
 for(let i=0;i<mask.length;i++){
  if(mask[i]!==1)continue
  let left=w,right=0,up=h,down=0,n=1
  queue[0]=i;mask[i]=2
  for(let j=0;j<n;j++){
   const k=queue[j],u=k%w,v=Math.floor(k/w)
   left=Math.min(u,left);right=Math.max(u,right);up=Math.min(v,up);down=Math.max(v,down)
   for(const a of [k-w,k+w,k-1,k+1])if(mask[a]===1&&Math.abs(a%w-u)<=1){
    queue[n++]=a;mask[a]=2
   }
  }
  const dx=right-left+1,dy=down-up+1
  const complete=left>1&&up>1&&right<w-2&&down<h-2&&n>=.31*expected**2&&
   Math.min(dx,dy)>=.8*expected&&Math.max(dx,dy)<=1.2*expected
  const form=complete&&silhouette(mask,w,left,up,dx,dy,n)
  for(let j=0;j<n;j++)mask[queue[j]]=0
  if(!form)continue
  // El centro de agarre es el centro del rectángulo, también en el triángulo.
  const u=(left+right+1)/2,v=(up+down+1)/2,{x,y}=project(u,v)
  if(!(x>=.31&&x<=.57&&y>=-.22&&y<=.14))continue
  items.push({form,u,v,dx,dy,x,y,z:.016})
 }
 // Numerar por filas, incluso si faltan piezas o cambia la distancia focal.
 // Una fila admite ligeros desplazamientos verticales entre sus centros.
 const rows=[]
 for(const p of items.sort((a,b)=>a.v-b.v)){
  if(!rows.length||p.v-rows.at(-1)[0].v>.9*expected)rows.push([])
  rows.at(-1).push(p)
 }
 return rows.flatMap(row=>row.sort((a,b)=>a.u-b.u)).map((p,i)=>({...p,id:i+1}))
}

const terms=[
 /\b(?:triangulos?|triangular(?:es)?|triangles?)\b/,
 /\b(?:circulos?|circular(?:es)?|discos?|redond[oa]s?|circles?|dis[ck]s?|round)\b/,
 /\b(?:anillos?|aros?|arandelas?|argollas?|rings?|washers?)\b/,
 /\b(?:cruz|cruces|aspas?|cross(?:es)?|plus signs?)\b/,
 /\b(?:cuadrad[oa]s?|squares?)\b/
]
const normalize=prompt=>prompt.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const requested=text=>{
 const words=text.replace(/\bhollow circles?\b|\bcirculos? huecos?\b/g,'ring')
 return forms.filter((_,k)=>terms[k].test(words))
}
const labels={'triángulo':'triangle','círculo':'circle',anillo:'ring',cruz:'cross',cuadrado:'square'}
const label=form=>t(form,labels[form])

// Both demos accept prompts in either language, independently of the UI.
export const exclude=/\b(?:no|excepto|menos|sin|evita|descarta|not|except|excluding|exclude|without|avoid|skip|omit|other than|don['’]t)\b/
export function positionScore(text){
 if(/\b(?:izquierd[ao]s?|left(?:most)?)\b/.test(text))return p=>p.u
 if(/\b(?:derech[ao]s?|right(?:most)?)\b/.test(text))return p=>-p.u
 if(/\b(?:arriba|superior(?:es)?|top(?:most)?|upper(?:most)?|highest|above)\b/.test(text))return p=>p.v
 if(/\b(?:abajo|inferior(?:es)?|bottom(?:most)?|lower(?:most)?|lowest|below)\b/.test(text))return p=>-p.v
 if(/\b(?:centro|central|medio|center|centre|middle)\b/.test(text))return p=>Math.hypot(p.u-320,p.v-240)
 return null
}

export function localShapes(items,prompt){
 const text=normalize(prompt),want=requested(text)
 const respond=(answer,list=[])=>({answer,ids:list.map(p=>p.id),model:t('Visión local','Local vision')})
 if(!items.length)return respond(t('No se distinguen piezas completas en la caja.','No complete parts are visible in the bin.'))
 const desc=forms.map(form=>[form,items.filter(p=>p.form===form).length])
  .filter(([,n])=>n).map(([form,n])=>label(form)+' × '+n).join(', ')
 const score=positionScore(text)
 if(!want.length&&!score)return respond(t('Veo '+desc+'. Indica una forma o posición para elegir una pieza.',
  'I see '+desc+'. Specify a shape or position to select a part.'))
 if(exclude.test(text))return respond(t('El modo local no interpreta exclusiones. Indica la forma que buscas.',
  'Local vision cannot interpret exclusions. Specify the shape you want.'))
 const list=items.filter(p=>!want.length||want.includes(p.form))
 if(!list.length)return respond(t('No encuentro la forma solicitada. Veo '+desc+'.',
  'I cannot find that shape. I see '+desc+'.'))
 const targets=score?list.sort((a,b)=>score(a)-score(b)).slice(0,1):list
 return respond(t('Localicé ','I found ')+targets.map(p=>'#'+p.id+' ('+label(p.form)+')').join(', ')+'.',targets)
}

export function checkShapes(found,prompt){
 const text=normalize(prompt),want=requested(text)
 if(want.length&&!exclude.test(text)&&found.some(p=>!want.includes(p.form)))
  throw Error(t('La silueta detectada en la foto no coincide con la forma solicitada.',
   'The outline in the photo does not match the requested shape.'))
 return found
}
