import * as T from 'three'
import {lineStatus} from './bottling/bottling.js'
import {cncStatus} from './cnc/cnc.js'
import {strapStatus} from './bottling/strapping.js'
import {liters} from '../physics/fluids/pouring.js'

const ids={Sopladora_PET:'BLOW',Control_calidad:'QA',Pupitre_operador:'CNC',Centro_CNC_2:'CNC2',Armarios_PLC:'PLC'}
const title={FILL:'02   DOSIFICACIÓN',BLOW:'00   SOPLADO PET',RINSE:'01   ENJUAGUE',CAP:'03   TAPONADO',LABEL:'04   ETIQUETADO',QA:'PUESTO DE MUESTREO',CNC:'CNC 01    /    VMC',CNC2:'CNC 02    /    VMC',STRAP:'FLEJADO   /   PET',PLC:'CONTROL DE LÍNEA',BUFFER:'ACUMULACIÓN'}

// A01 and A61 are measured meshes from the NVIDIA assemblies. The display
// plane sits just above the original glass and behind its retaining lip.
export function operatorPanel(api,x,y,z,w,role){
 const {parent,cell,own,fitted,box,soft,cyl,pipe,lettering}=api
 const id=role?.toUpperCase()||ids[parent.name]||parent.name.replace('Estacion_','')
 const base=cell('Terminal_'+id,x,y,z,parent)
 own(base)
 let width,height,front,cz
 if(id==='CNC'||id==='CNC2'){
  const s=w/.53477
  fitted('console',0,0,-.306115*s,w,.20159*s,.61223*s)
  width=.272*s;height=.216*s;cz=.133045*s;front=.0245*s
 }else{
  const small=id==='STRAP',s=w*.902/.60735,h=w*1.05
  soft('brushed',0,.008,0,w,.124,h,.011)
  soft('rubber',0,-.053,0,w-.007,.008,h-.007,.005)
  soft('charcoal',0,-.058,0,w-.011,.007,h-.011,.005)
  cz=small?.037:Math.min(.064,h*.174)
  const cy=-.061-.02276*s
  fitted('hmi',0,cy,cz-.193085*s,.60735*s,.04551*s,.37756*s)
  width=.578*s;height=.343*s;front=cy-.02085*s
  for(const a of [-1,1])for(const b of [-1,1]){
   const u=a*(w/2-.014),v=b*(h/2-.014)
   cyl('polish',u,-.062,v,.0038,.0018,'y',10)
   box('tire',u,-.0632,v,.005,.00045,.0011)
  }
  const v=small?-.065:-h*.324
  const stop=cell('Parada_de_emergencia',-w*.319,-.07395,v,base)
  own(stop);fitted('emergency',0,0,-.028175,.05683,.03232,.05635)
  own(base)
  const keys=small?['white','mint']:['blue','white','mint']
  for(const [i,t] of keys.entries()){
   const u=w*((small?.006:-.091)+i*(small?.25:.198)),r=small?.028:.03611
   fitted('pushbutton',u,-.067,v-r/2,r,r*.385,r,k=>k==='mint'?t:k)
   if(!small)lettering(['RESET','STOP','RUN'][i],u,-.0624,v+.033,.033,.007,'label')
  }
  if(!small){
   lettering('E-STOP',-w*.319,-.0624,v+.038,.039,.007,'label')
   box('tire',0,-.062,cz-height*.5-.035,w*.82,.0016,.0023)
   const top=(cz+height/2+h/2)*.5
   if(h*.5-cz-height/2>.025)lettering('NOVA   /   L07',0,-.0624,top,w*.31,.009,'label')
  }
 }
 base.userData.instrument={id,width,height,front,cz}
 // Vector reference drawing is also visible in the CPU fallback and USDZ.
 const y0=front-.0004,ww=width,hh=height
 box('dark',0,y0,cz,ww,.0004,hh)
 box('teal',0,y0-.00037,cz+hh*.379,ww*.995,.0003,hh*.2)
 lettering(id+'   /   07',-ww*.23,y0-.0007,cz+hh*.379,ww*.40,hh*.098,'white')
 const f=id==='CNC'?t=>cncStatus(t).rpm/12000:t=>lineStatus(t).fill
 for(let j=0;j<=3;j++)box('panel',0,y0-.00032,cz+hh*(-.384+j*.18),ww*.87,.00025,.00105)
 for(let j=0;j<20;j++){
  const p=t=>[ww*(-.43+.043*t),y0-.00088,cz+hh*(-.361+.451*f(t*(id==='CNC'?30:2.6)))]
  pipe('mint',p(j),p(j+1),.00094,4)
 }
 own(parent)
}
const pct=n=>Math.round(n*100)+' %'
export function panelData(id,frame,pack,quality){
 const line=lineStatus(frame),snap=pack?.at(frame)
 const fields=[['LOTE',String(line.cycle).padStart(2,'0')+' / 16'],['PET',String(line.bottles)],['CINTA',line.speed.toFixed(2)+' m/s']]
 let phase=line.phase,trend=f=>lineStatus(f).fill,span=75,value=pct(line.fill),unit='NIVEL DE LLENADO'
 if(id==='CNC'){
  const c=cncStatus(frame)
  phase=c.phase;span=1200;trend=f=>cncStatus(f).rpm/12000;unit='HUSILLO';value=c.rpm+' rpm'
  fields.splice(0,3,...['x','y','z'].map(k=>[k.toUpperCase()+'   mm',c[k].toFixed(1)]))
 }else if(id==='CNC2'){
  phase='Puesto en espera';span=1200;trend=()=>0;unit='HUSILLO';value='0 rpm';fields.splice(0,3,['X','—'],['Y','—'],['Z','—'])
 }else if(id==='QA'){
  phase='Muestra de referencia';unit='MASA BRUTA';value='1,630 kg';trend=()=>.63
  fields.splice(0,3,['PUESTO','QA / 07'],['AGUA',Math.round(liters*1000)+' ml'],['TARA',Math.round(1630-liters*1000)+' g'])
  if(quality){
   span=quality.period;phase=quality.phase
   value=quality.kg.toFixed(3).replace('.',',')+' kg'
   fields[0]=['MUESTRA','QA / '+quality.sampleId]
   trend=f=>(f>=quality.landing&&f<=span-quality.landing) ? .815 : 0
  }
 }else if(id==='STRAP'){
  const s=strapStatus(frame);phase=s.phase;unit='TENSADO';value=pct(s.tension);span=150;trend=f=>strapStatus(f).tension
 }else if(id==='BUFFER'&&snap){
  phase='Reserva intermedia';unit='CAJAS EN ESPERA';value=snap.stock+' / 6';span=1200;trend=f=>pack.at(f).stock/6
 }else if(id==='FILL'){
  unit='VOLUMEN POR BOQUILLA';value=Math.round(line.fill*liters*1000)+' ml'
 }else if(id==='PLC'){
  unit='PRODUCCIÓN DEL CICLO';value=line.bottles+' PET';span=1200;trend=f=>lineStatus(f).bottles/48
 }else{
  phase=line.speed>0?'Transporte de envases':'Envases posicionados'
  unit='VELOCIDAD DE LA BANDA';value=line.speed.toFixed(2)+' m/s';trend=f=>lineStatus(f).speed/1.26
 }
 return {id,phase,value,unit,fields,span,trend,cursor:(frame%span)/span}
}
function diagram(ctx,w,h,d){
 const rect=(x,y,a,b,c)=>{ctx.fillStyle=c;ctx.fillRect(x*w,y*h,a*w,b*h)}
 function text(s,x,y,size,color='#eaf2f8',align='left',max=.86,weight=550){
  ctx.fillStyle=color;ctx.font=weight+' '+Math.round(size*h)+'px Inter, Arial, sans-serif'
  ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillText(s,w*x,h*y,w*max)
 }
 rect(0,0,1,1,'#0e1a25')
 rect(0,0,1,.135,'#19415a');rect(0,.134,1,.006,'#2fb7cd')
 text(title[d.id]||d.id,.032,.069,.061,'#f3fcff','left',.68,690)
 text('NOVA   /   07',.967,.072,.044,'#a5e0f0','right',.23)
 text(d.unit,.035,.206,.041,'#97b6cb')
 text(d.value,.035,.324,.136,'#c7ffe6','left',.535,670)
 rect(.036,.431,.548,.425,'#07131d')
 ctx.lineWidth=1.5;ctx.strokeStyle='#29465a'
 ctx.beginPath()
 for(let n=0;n<6;n++){const x=w*(.053+.103*n);ctx.moveTo(x,h*.456);ctx.lineTo(x,h*.817)}
 for(let n=0;n<5;n++){const y=h*(.456+.0903*n);ctx.moveTo(w*.053,y);ctx.lineTo(w*.568,y)}
 ctx.stroke()
 const X=n=>w*(.053+n*.515),Y=n=>h*(.817-n*.361)
 const curve=new Path2D()
 for(let i=0;i<=64;i++){
  const p=i/64,y=Y(Math.min(1,d.trend(p*d.span)))
  if(i)curve.lineTo(X(p),y);else curve.moveTo(X(p),y)
 }
 ctx.strokeStyle='#72dfd2';ctx.lineWidth=3.5;ctx.stroke(curve)
 const x=X(d.cursor),y=Y(Math.min(1,d.trend(d.cursor*d.span)))
 ctx.fillStyle='#ffcb6e';ctx.fillRect(x-1.6,h*.443,3.2,h*.392)
 ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill()
 for(const [i,[name,v]] of d.fields.entries()){
  const b=.175+i*.237
  rect(.615,b,.35,.209,'#213344');text(name,.636,b+.056,.04,'#b3c9dc')
  text(v,.94,b+.142,.075,'#f3f9ff','right',.29,650)
 }
 rect(0,.89,1,.11,'#223542')
 rect(.037,.931,.014,.026,'#72dfb5')
 text(d.phase,.07,.948,.051,'#d9f9e9','left',.69)
 text((d.span/24).toFixed(2)+' s',.965,.95,.046,'#aec7d8','right',.17)
}
export function instruments(view){
 const targets=[]
 view.root.traverse(o=>{if(o.userData.instrument)targets.push(o)})
 const slots=[],pos=new T.Vector3(),clip=new T.Frustum(),vp=new T.Matrix4(),v=new T.Vector3()
 const plane=new T.PlaneGeometry(1,1)
 function newSlot(){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false})
  canvas.width=720;canvas.height=432
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2
  const m=new T.MeshBasicMaterial({map:t,toneMapped:false})
  const o=new T.Mesh(plane,m);o.matrixAutoUpdate=false;o.name='Instrumento de lectura';view.scene.add(o)
  const slot={o,ctx,canvas,t,m,owner:null};slots.push(slot);return slot
 }
 function update(f){
  for(const {o} of slots)o.visible=false
  if(view.shade!=='material')return
  const camera=view.camera
  camera.updateMatrixWorld()
  clip.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const list=[]
  for(const owner of targets){
   let a=owner
   while(a&&a.visible&&a!==view.root)a=a.parent
   if(!a?.visible)continue
   const {front,cz}=owner.userData.instrument
   owner.updateWorldMatrix(true,false)
   pos.set(0,front,cz).applyMatrix4(owner.matrixWorld)
   const range=pos.distanceToSquared(camera.position)
   if(range>36||!clip.containsPoint(pos)||v.copy(camera.position).applyMatrix4(vp.copy(owner.matrixWorld).invert()).y>front)continue
   list.push({owner,range})
  }
  list.sort((a,b)=>a.range-b.range)
  for(const [i,{owner}] of list.slice(0,3).entries()){
   const slot=slots[i]||newSlot(),{o,ctx,canvas,t}=slot
   const {id,width,height,front,cz}=owner.userData.instrument
   const now=performance.now()
   const quality=owner.userData.qaReading
   if(owner!==slot.owner||slot.reading!==quality?.kg||slot.sample!==f&&(now-slot.last>=105||Number.isInteger(f))){
    slot.owner=owner;slot.sample=f;slot.last=now
    slot.reading=quality?.kg
    diagram(ctx,canvas.width,canvas.height,panelData(id,f,view.doc.pack,quality))
    t.needsUpdate=true
   }
   o.matrix.makeRotationX(Math.PI/2).scale(v.set(width*1.003,height*1.007,1)).setPosition(0,front-.00245,cz).premultiply(owner.matrixWorld)
   o.matrixWorldNeedsUpdate=true;o.visible=true
  }
 }
 return {update,dispose(){for(const {o,t,m} of slots){o.removeFromParent();t.dispose();m.dispose()}plane.dispose()}}
}
