import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {detectShapes,localShapes,checkShapes} from '../../src/physical/shapes.js'

// Proyección independiente de una caja de 4 × 5 piezas. Cada silueta se pinta
// en la imagen de entrada sin pasarle al detector sus coordenadas reales.
const width=640,height=480
const forms=['triángulo','círculo','anillo','cruz','cuadrado']
function image(fov,z,offset){
 const camera=new PerspectiveCamera(fov,width/height,.04,10)
 camera.position.set(.4281,-.039,z);camera.rotation.z=-Math.PI/2
 camera.updateMatrixWorld()
 const cal={world:camera.matrixWorld.toArray(),projection:camera.projectionMatrixInverse.toArray()}
 const data=new Uint8ClampedArray(width*height*4).fill(130),parts=[]
 const screen=(x,y)=>{
  const p=new Vector3(x,y,.0324).project(camera)
  return [(1+p.x)*width/2,(1-p.y)*height/2]
 }
 for(let row=0;row<4;row++)for(let col=0;col<5;col++){
  const x=.325+row*.071+Math.sin(2*col+row)*.0105,y=.118-col*.0795,form=forms[(row*2+col+offset)%5]
  const [u,v]=screen(x,y),r=u-screen(x,y+.0178)[0]
  parts.push({x,y,form})
  for(let j=Math.floor(v-r);j<v+r;j++)for(let i=Math.floor(u-r);i<u+r;i++){
   const a=(i+.5-u)/r,b=(j+.5-v)/r,d=Math.hypot(a,b)
   if(Math.max(Math.abs(a),Math.abs(b))>1)continue
   if(form==='anillo'&&(d<.52||d>1))continue
   if(form==='cruz'&&Math.min(Math.abs(a),Math.abs(b))>.32)continue
   if(form==='triángulo'&&a<2*Math.abs(b)-1)continue
   if(form==='círculo'&&d>1)continue
   data.set([26,170+(i+j)%40,150,255],4*(i+width*j))
  }
 }
 return {photo:{width,height,data},cal,parts}
}
for(const [fov,z,offset] of [[62.689,.393,0],[77,.446,1],[52,.365,2]]){
 const {photo,cal,parts}=image(fov,z,offset)
 const items=detectShapes(photo,cal)
 assert.equal(items.length,20)
 for(const [index,{form,x,y}] of parts.entries()){
  const item=items.find(p=>Math.hypot(x-p.x,y-p.y)<.002)
  assert.equal(item?.form,form)
  assert.equal(item.z,.016)
  assert.equal(item.id,5*(3-Math.floor(index/5))+index%5+1)
 }
 const select=prompt=>localShapes(items,prompt).ids.map(id=>items.find(p=>p.id===id))
 assert.equal(select('Localiza todas las cruces').length,4)
 assert.equal(select('Coge las piezas triangulares').length,4)
 assert.equal(select('Selecciona los círculos')[0].form,'círculo')
 assert.equal(select('Escoge el anillo de la izquierda')[0].u,Math.min(...items.filter(p=>p.form==='anillo').map(p=>p.u)))
 assert.equal(select('Coge una cruz excepto la de la derecha').length,0)
 assert.equal(select('¿Qué ves?').length,0)
 assert.deepEqual(checkShapes(select('El triángulo derecho'),'triangulo'),select('El triángulo derecho'))
 assert.throws(()=>checkShapes(select('cuadrados'),'Elige un anillo'),/silueta/)
 photo.data.fill(170)
 assert.deepEqual(detectShapes(photo,cal),[])
}
console.log('Formas · 60 siluetas y posiciones de agarre verificadas')
