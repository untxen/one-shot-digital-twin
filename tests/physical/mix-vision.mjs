import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {detectMix,localMix,checkMix} from '../../src/physical/mix-vision.js'

const colors=['azul','roja','amarilla','verde']
const rgb=[[80,150,252],[253,100,100],[255,240,80],[70,250,150]]
const forms=['barra','óvalo','rombo','marco']
const width=640,height=480
// Proyecto los perfiles en el plano de imagen. El detector recibe los píxeles
// junto con las dos matrices de cámara, sin los atributos de las piezas.
function synthetic(fov,z,pass){
 const camera=new PerspectiveCamera(fov,width/height,.04,10)
 camera.position.set(.43,.009,z);camera.rotation.z=-Math.PI/2;camera.updateMatrixWorld()
 const cal={world:camera.matrixWorld.toArray(),projection:camera.projectionMatrixInverse.toArray()}
 const data=new Uint8ClampedArray(width*height*4).fill(82),parts=[]
 const screen=(x,y)=>{
  const p=new Vector3(x,y,.0184).project(camera)
  return [(1+p.x)*width/2,(1-p.y)*height/2]
 }
 for(let i=0;i<50;i++){
  const x=.319+.045*Math.floor(i/9),y=-.213+.041*(i%9)
  const k=(i+pass)%4,form=forms[(Math.floor(i/4)+pass)%4],color=colors[k]
  const yaw=Math.PI*((i*17+pass*9)%50)/50-Math.PI/2
  const [u,v]=screen(x,y),scale=(v-screen(x+.001,y)[1])
  parts.push({x,y,form,color,yaw})
  const r=Math.ceil(20*scale)
  for(let j=Math.floor(v-r);j<=v+r;j++)for(let m=Math.floor(u-r);m<=u+r;m++){
   const X=(v-j-.5)/scale,Y=(u-m-.5)/scale
   const a=Math.abs(X*Math.cos(yaw)+Y*Math.sin(yaw)),b=Math.abs(Y*Math.cos(yaw)-X*Math.sin(yaw))
   if(a>18||b>8.5)continue
   if(form==='marco'&&a<11.5&&b<4)continue
   if(form==='óvalo'&&Math.hypot(a/18,b/8.5)>1)continue
   if(form==='rombo'&&a/18+b/8.5>1)continue
   data.set([...rgb[k],255],4*(m+width*j))
  }
 }
 return {photo:{width,height,data},cal,parts}
}

let maxError=0,maxAngle=0
for(const [fov,z,pass] of [[62.689,.393,0],[74,.42,1],[57,.397,2],[80,.45,3]]){
 const {photo,cal,parts}=synthetic(fov,z,pass)
 const items=detectMix(photo,cal)
 assert.equal(items.length,50)
 for(const {form,color,x,y,yaw} of parts){
  const item=items.find(p=>Math.hypot(x-p.x,y-p.y)<.0015)
  assert.equal(item?.form,form)
  assert.equal(item.color,color)
  assert.equal(item.z,.009)
  const angle=Math.abs(Math.asin(Math.sin(item.yaw-yaw)))
  maxAngle=Math.max(maxAngle,angle*180/Math.PI)
  maxError=Math.max(maxError,Math.hypot(x-item.x,y-item.y)*1000)
  assert.ok(angle<.07)
 }
 const select=prompt=>{
  const {ids}=localMix(items,prompt)
  return checkMix(ids.map(id=>items.find(p=>p.id===id)),prompt)
 }
 const frames=items.filter(p=>p.form==='marco'&&p.color==='azul')
 const center=p=>Math.hypot(p.u-320,p.v-240)
 assert.deepEqual(select('Localiza los marcos azules y elige primero el más cercano al centro.'),
  [frames.sort((a,b)=>center(a)-center(b))[0]])
 assert.deepEqual(select('Select the leftmost red bar.'),
  [items.filter(p=>p.form==='barra'&&p.color==='roja').sort((a,b)=>a.u-b.u)[0]])
 assert.deepEqual(select('Localiza los óvalos verdes.'),items.filter(p=>p.form==='óvalo'&&p.color==='verde'))
 assert.deepEqual(select('Find the blue diamonds or yellow bars.'),
  items.filter(p=>(p.form==='rombo'&&p.color==='azul')||(p.form==='barra'&&p.color==='amarilla')))
 assert.deepEqual(select('Elige una cruz azul'),[])
 assert.deepEqual(select('What do you see?'),[])
 assert.throws(()=>checkMix(frames,'A yellow frame'))
 assert.throws(()=>checkMix(frames,'Barra azul'))
 photo.data.fill(85)
 assert.deepEqual(detectMix(photo,cal),[])
}
console.log('200 rotated parts · maximum error',maxError.toFixed(2),'mm,',maxAngle.toFixed(2),'degrees')
