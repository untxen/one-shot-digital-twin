import {BufferGeometry,Float32BufferAttribute} from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {liters} from '../../physics/fluids/pouring.js'

// Code 128 widths, in modules, ISO/IEC 15417. Numeric set C keeps these
// short internal IDs readable without claiming a GS1 allocation or a GTIN.
const patterns=(`212222 222122 222221 121223 121322 131222 122213 122312 132212 221213
221312 231212 112232 122132 122231 113222 123122 123221 223211 221132
221231 213212 223112 312131 311222 321122 321221 312212 322112 322211
212123 212321 232121 111323 131123 131321 112313 132113 132311 211313
231113 231311 112133 112331 132131 113123 113321 133121 313121 211331
231131 213113 213311 213131 311123 311321 331121 312113 312311 332111
314111 221411 431111 111224 111422 121124 121421 141122 141221 112214
112412 122114 122411 142112 142211 241211 221114 413111 241112 134111
111242 121142 121241 114212 124112 124211 411212 421112 421211 212141
214121 412121 111143 111341 131141 114113 114311 411113 411311 113141
114131 311141 411131 211412 211214 211232 2331112`).split(/\s+/)
export function barcode128(id){
 if(typeof id!=='string'||!/^\d{8}$/.test(id))throw Error('La referencia interna debe tener ocho cifras.')
 const words=[105,...id.match(/../g).map(Number)]
 const check=words.reduce((sum,n,i)=>sum+(i||1)*n,0)%103
 words.push(check,106)
 const widths=words.map(n=>patterns[n]).join('')
 return {words,widths}
}
const pad=n=>String(n).padStart(2,'0')
const ml=Math.round(liters*1000)
const content='6X PET / '+ml+' ML'

// The accumulator starts with four cases in FIFO order. Each station
// alternates pickups. R03_1 was already on the belt when the clip started.
export function shipment(owner,{x,z,w,d,h,serial,brand,process}){
 const who=owner.name
 const out=who.match(/^Paquete_R0([23])_.*_([1-4])$/)
 const dimensions=[w,d,h].map(m=>Math.round(m*1000))
 let station,article,detail,code
 if(process||out){
  const ordinal=process?serial:(Number(out[2])-1)*2-(out[1]==='3'?5:4)
  const run=Math.floor((ordinal-1)/8)+1,lot=(ordinal-1+8)%8+1
  station=lot%2?'R03':'R02'
  article=content
  detail='T'+pad(run)+' / LOTE '+pad(lot)+'/08'
  code='0701'+pad(run)+pad(lot)
 }else{
  const lane=who.match(/^Expedicion_(\d+)$/),trial=who.match(/^Bulto_(\d+)$/)
  const rack=who==='Cargas_del_rack',mobile=who==='Carga_MiR'
  const bay=owner.parent?.name.match(/^Carga_(R0[23])$/)
  if(rack){
   station='R0'+(Math.round(x/2.18)+2)+'-'+pad(z>=3.9?3:z>=1.82?2:1)
   article='STOCK'
  }else if(lane){
   station='EXP '+pad(lane[1])
   article=brand?content:'EXPEDICION'
  }else if(bay){
   station=bay[1];article=content
  }else if(mobile){
   station='MIR 01';article='CARGA MOVIL'
  }else if(trial){
   station='TEST';article='IMPACTO'
  }else{
   station='ALM';article='EMBALAJE'
  }
  detail='REF '+String(trial?trial[1]:serial).padStart(3,'0')
  code='07'+(rack?'02':lane?'03':bay?'04':mobile?'05':trial?'06':'07')+String(serial).padStart(4,'0')
 }
 return {code,station,article,detail,dimensions}
}

// Single-stroke plotter type. Outlines, not bitmaps, keep small text sharp
// on a close-up and in a reopened USD without adding any texture requests.
const font={
 '0':'10505647070110','1':'023037 1757','2':'004051520757','3':'0050234354564707',
 '4':'4047 400454','5':'5000034354564707','6':'50100107575303',
 '7':'005017','8':'13435250100102130407575443','9':'07475650000353',
 A:'070310405357 0454',B:'07004051524303134354564707',C:'5010010757',D:'00073756513000',
 E:'50000757 0343',F:'500007 0343',G:'501001061747565333',H:'0007 5057 0353',I:'0040 2027 0747',
 J:'105056471706',K:'0007 5004 2357',L:'000757',M:'0700235057',N:'07005750',O:'10505647070110',
 P:'07004051524303',Q:'104051564717060110 3557',R:'07004051524303 2357',S:'5010010213435456470706',
 T:'0060 3037',U:'000617475650',V:'0016273650',W:'0007244750',X:'0057 0750',Y:'002350 2327',Z:'00500757',
 '-':'0353','/':'5007','.':'2627'
}

function layer(){
 const vertices=[],ids=[]
 function point(x,y){vertices.push(x,148-y,0);return vertices.length/3-1}
 function rectangle(x,y,w,h){
  const a=point(x,y),b=point(x,y+h),c=point(x+w,y+h),d=point(x+w,y)
  ids.push(a,b,c,a,c,d)
 }
 function stroke(points,r){
  let px,py,ox,oy
  for(let i=0;i<points.length;i+=2){
   let x=points[i],y=points[i+1]
   const last=i+2===points.length
   let dx=last?px:points[i+2]-x,dy=last?py:points[i+3]-y
   const len=Math.hypot(dx,dy)
   dx/=len;dy/=len
   let nx=-dy,ny=dx
   if(i===0){x-=dx*r;y-=dy*r}
   else{
    const scale=1/Math.max(.4,1+px*dx+py*dy)
    nx=(nx-py)*scale;ny=(ny+px)*scale
    if(last){x+=dx*r;y+=dy*r}
   }
   const a=point(x+nx*r,y+ny*r),b=point(x-nx*r,y-ny*r)
   if(i>0)ids.push(ox,a,b,ox,b,oy)
   px=dx;py=dy;ox=a;oy=b
  }
 }
 function text(value,x,y,width,h,bold=false){
  const pitch=width/(value.length-.2),r=Math.min(pitch*.097,h*(bold?.09:.075))
  for(const char of value){
   if(char!==' '){
    for(const segment of font[char].split(' ')){
     const coords=[]
     for(let i=0;i<segment.length;i+=2){
      coords.push(x+r+(pitch*.8-2*r)*Number(segment[i])/(char==='T'?6:5),y+r+(h-2*r)*Number(segment[i+1])/7)
     }
     stroke(coords,r)
    }
   }
   x+=pitch
  }
 }
 function build(){
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(vertices,3))
  g.setIndex(ids)
  g.computeVertexNormals()
  return g
 }
 return {text,rectangle,stroke,build}
}
function ink({code,article,station,detail,dimensions}){
 const print=layer()
 print.rectangle(4,4,36,23)
 print.text(station,46,9,Math.min(42,station.length*11),13,true)
 for(const a of [95,103]){
  print.rectangle(a-1,10,2,11)
  print.stroke([a-2.6,12,a,8,a+2.6,12],.93)
 }
 print.rectangle(92,23,14,1.3)
 print.rectangle(4,30,104,1.1)
 print.text(article,6,36,Math.min(100,article.length*10.6),10,true)
 print.text(detail,6,51,Math.min(99,detail.length*7),7.4)
 print.rectangle(4,63,104,.82)
 print.text(dimensions.join('X')+' MM',6,68,99,7)
 print.rectangle(4,79,104,1.2)
 const {widths}=barcode128(code)
 let offset=16.5
 for(let i=0;i<widths.length;i++){
  const size=Number(widths[i])
  if(i%2===0)print.rectangle(offset,86,size,34)
  offset+=size
 }
 print.text(code,20,126,72,10,true)
 print.rectangle(4,141,104,1.25)
 return print.build()
}
export function shippingLabel({put},owner,options){
 const {x,y,z,w,d,h,process}=options
 const label=shipment(owner,options)
 ;(owner.userData.shipping??=[]).push(label)
 const base=layer(),reverse=layer(),print=ink(label)
 base.rectangle(0,0,112,148)
 reverse.text('L07',8,9,28,13,true)
 // For the 548 mm cartons, the 14 mm straps occupy x = ±157…171 mm.
 // The left and right edges of the sheet are at +35 and +147 mm.
 const belt=w===.548
 const scale=belt?.001:Math.min(.00134,w*.0031,h*.00385)
 const left=x+(belt?.091:w*.241)-56*scale,bottom=z+h*.55-74*scale
 const front=y-d/2-(process?.00052:.00155)
 for(const [g,k,offset] of [[base.build(),'label',0],[print,'ink',.00052],[reverse.build(),'label',.00082]]){
  put(g,k,left,front-offset,bottom,scale,scale,1,Math.PI/2)
 }
 // The impact templates start their black batch with this print. Only the
 // clones used in the test receive the new wall, row and rigid-body mass.
 if(/^Bulto_/.test(owner.name))owner.userData.shippingStamp={left,y:front-.00052,bottom,scale,count:print.index.count}
 return label
}

export function markImpact(object,lane,floor,column,owned){
 const stamp=object.userData.shippingStamp,mesh=object.getObjectByName('Geo_ink')
 if(!stamp||!mesh)return
 const {left,y,bottom,scale,count}=stamp
 const article=object.userData.body.mass+' KG',station='M'+pad(lane)
 const label={...object.userData.shipping[0],article,station,detail:'FILA '+pad(floor)+' / COL '+pad(column),
  code:'0708'+pad(lane)+pad((floor-1)*3+column)}
 object.userData.shipping=[label]
 const front=ink(label).scale(scale,scale,1).rotateX(Math.PI/2).translate(left,y,bottom)
 // From the approaching vehicle, only the end faces of the inside cartons
 // are visible. Stencil their actual payload there too, under the arrows.
 const stencil=layer()
 stencil.text(article,0,0,article.length*38,50,true)
 stencil.rectangle(0,56,190,3)
 stencil.text(station+' / F'+pad(floor)+' / C'+pad(column),0,66,182,17)
 const end=stencil.build().scale(.001,.001,1).rotateX(Math.PI/2).rotateZ(-Math.PI/2).translate(-.167,.067,-.129)
 // Keep the side artwork and wordmark. No new material, draw call or
 // geometry mutation on either of the source cartons.
 const original=mesh.geometry.clone()
 original.setIndex(Array.from(original.index.array.subarray(count)))
 mesh.geometry=mergeGeometries([original,front,end])
 owned.push(mesh.geometry)
}
