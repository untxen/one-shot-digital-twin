import {mediaSpec} from '../physics/media/config.js'
import {t} from '../physical/language.js'
import {physique} from './scene-objects.js'

const types={
 none:['Sin física','No physics'],rigid:['Rígido','Rigid'],soft:['Blando','Soft'],
 water:mediaSpec.water.label,smoke:mediaSpec.smoke.label,particles:mediaSpec.particles.label
}
const quick=[
 ['add-ball','Pelota','CircleDot'],['add-cube','Cubo','Box'],['add-water','Agua','Droplets'],
 ['add-smoke','Humo','Cloud'],['add-particles','Partículas','Sparkles'],['add-camera','Cámara','Video']
]
export const jointHints={
 fixed:['Mantiene las dos piezas unidas sin movimiento relativo.','Locks the two parts together.'],
 revolute:['Gira alrededor de un eje, como una bisagra. Límites en grados.','Rotates on one axis like a hinge. Limits in degrees.'],
 prismatic:['Se desliza en línea recta, como una guía. Límites en unidades de escena.','Slides along a straight rail. Limits in scene units.'],
 spherical:['Permite girar libremente alrededor del punto de unión, como una rótula.','Rotates freely about a shared point like a ball-and-socket joint.']
}
export function creationMenu(act,shapes,lights,parent){
 const section=(title,rows)=>'<h4>'+title+'</h4><div class="addGrid">'+rows.map(([a,l,i])=>act(a,l,i)).join('')+'</div>'
 return '<div class="addSheet">'+(parent?'<div class="addParent">'+t('Destino','Parent')+' · <b translate="no">'+parent+'</b></div>':'')+
 section(t('Objetos con física','Physics objects'),[quick[0],...quick.slice(2,5)])+
 section(t('Geometría','Geometry'),shapes.map(([k,l,i])=>['add-'+k,l,i]))+
 section(t('Escena y robótica','Scene & robotics'),[
  ['snapPractice',t('Tapa y tubo','Lid and tube'),'Cylinder'],['add-xform','Grupo','FolderPlus'],quick[5],['joint','Articulación','Waypoints'],['person','Persona…','PersonStanding'],
  ['addArm',t('Brazo articulado','Articulated arm'),'Bot'],['addPanda','Panda','Bot'],['addStation','FANUC · AI','Bot'],['catalog','SimReady','Boxes']
 ])+
 '<details><summary>'+t('Luces','Lights')+'</summary><div class="addGrid">'+Object.entries(lights).map(([k,[n,,i]])=>act('light-'+k,n,i)).join('')+act('lighting','Iluminación…','Sun')+'</div></details>'+
 '<details><summary>'+t('Ensayos completos','Complete experiments')+'</summary><div class="addGrid">'+
 act('softBall','Pelota deformable','Circle')+act('softBumper','Tope de goma','Cylinder')+act('softStack','Apilado de cajas','Boxes')+act('softIsolation','Amortiguadores','Activity')+'</div></details></div>'
}
export function gettingStarted(act,empty){
 return '<div class="authorIntro"><h3>'+t(empty?'Empieza con un objeto':'Añadir a la escena',empty?'Start with an object':'Add to scene')+'</h3>'+
 '<div class="addGrid">'+quick.map(([k,l,i])=>act(k,l,i)).join('')+'</div>'+
 act('add',t('Ver todos los objetos','Browse all objects'),'Plus','wide')+
 '<h4>'+t('Prueba la gravedad','Try gravity')+'</h4><p>'+t('Añade una pelota. En Transformación cambia su altura y pulsa Simular. Detener restaura la escena.','Add a ball. Change its height under Transform, then select Simulate. Stop restores the scene.')+'</p>'+
 '<h4>'+t('Une dos piezas','Join two parts')+'</h4><p>'+t('Marca dos objetos en el árbol con Ctrl o ⌘ y clic. Elige Crear articulación.','Ctrl or ⌘ click two objects in the tree. Choose Create joint.')+'</p>'+
 '<h4>'+t('Programa un robot','Program a robot')+'</h4><p>'+t('Selecciona el robot y abre Flujo del robot para editar y ejecutar sus pasos.','Select the robot and open Robot workflow to edit and run its steps.')+'</p>'+
 act('addArm',t('Brazo articulado','Articulated arm'),'Bot','wide')+act('addPanda','Panda · Physical AI','ScanEye','wide')+act('addStation','FANUC · Physical AI','ScanEye','wide')+'</div>'
}
export function multiplePanel(items,joinable,{act,esc,label}){
 return '<div class="authorIntro"><h3>'+items.length+t(' seleccionados',' selected')+'</h3>'+
 items.slice(0,8).map((o,i)=>'<div class="pieceName"><strong>'+(items.length===2?'AB'[i]:i+1)+'</strong><span translate="no">'+esc(label(o))+'</span></div>').join('')+
 (items.length>8?'…':'')+
 (items.length===2?act('objectSnap',t('Ajustar objetos','Snap objects'),'Magnet','wide snapTool'):'')+
 (joinable?act('joint',t('Crear articulación','Create joint'),'Waypoints','wide authorPrimary'):'')+
 '<p>'+t(joinable?'La primera pieza será A y la segunda B. Elige el tipo de unión y dónde anclarla.':'Para unir, marca dos piezas independientes. Los emisores, cámaras y grupos que ya contienen cuerpos no admiten uniones.',
 joinable?'The first part is A and the second B. Choose the joint type and anchor.':'Select two independent parts to join. Emitters, cameras and groups already containing bodies cannot be joined.')+'</p>'+
 act('hide',t('Mostrar u ocultar','Show or hide'),'Eye','wide')+act('clearSelection',t('Quitar selección','Clear selection'),'X','wide')+act('delete',t('Eliminar selección','Delete selection'),'Trash2','wide')+'</div>'
}
export function physicsPanel(o,options,linked,doc,{act,block,field,selectHtml,num,slider}){
 const u=o.userData,b=u.body,d=u.deformable,m=u.medium
 let body=field(t('Comportamiento','Behavior'),selectHtml('behavior',options.filter(k=>!linked||['rigid','soft'].includes(k)).map(k=>[k,t(...types[k])]),physique(o)))
 if(b){
  if(!d)body+=field('Tipo',selectHtml('mode',[['dynamic','Dinámico'],['fixed','Estático'],['kinematic','Cinemático']],b.mode))
  else body+=field(t('Rigidez','Stiffness'),slider('stiffness',d.stiffness))+field(t('Amortiguación','Damping'),slider('damping',d.damping))
  body+=field('Colisión',selectHtml('shape',[['box','Caja'],['ball','Esfera'],['hull','Envolvente convexa']],b.shape))
  if(b.mode==='dynamic')body+=field('Masa (kg)',num('mass',b.mass,.1,.001))
  body+=field('Fricción',slider('friction',b.friction))+field('Rebote',slider('bounce',b.bounce))
 }
 if(m){
  const spec=mediaSpec[m.type]
  for(const [key,[min,max,step]] of Object.entries(spec.limits)){
   const [es,en,unit]=spec.fields[key]
   body+=field(t(es,en)+(unit?' <small>'+unit+'</small>':''),num('medium-'+key,m[key],step,min,max))
  }
  body+=field('Color','<input type="color" id="medium-color" value="'+m.color+'">')+'<p class="info">'+t(...spec.note)+'</p>'
 }
 if(!m)body+=act('joint',t('Crear articulación','Create joint'),'Waypoints','wide')
 if(linked)body+='<p class="info">'+t('Para quitar la física, elimina antes las articulaciones de esta pieza.','Remove this part’s joints before removing physics.')+'</p>'
 if(b?.mode==='dynamic'||m){
  if(!doc.ground||!doc.gravity)body+=act('gravity',t('Revisar suelo y gravedad','Check ground and gravity'),'AlertTriangle','wide')
  body+=act('simObject','Simular física','Play','wide authorPrimary')
 }else if(!b)body+='<p class="info">'+t('Elige Rígido o Blando para activar la gravedad.','Choose Rigid or Soft to enable gravity.')+'</p>'
 return block('physics','Física',body)
}
