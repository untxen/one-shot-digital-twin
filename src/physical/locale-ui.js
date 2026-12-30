import {en,lang,setLanguage} from './language.js'

// This table is applied once to the static HTML before adding any user text.
const labels={
 'Mezcla 50':'Mixed 50',barra:'bar',óvalo:'oval',marco:'frame',rombo:'diamond',
 'Configurar modelo':'Model settings','Otro servidor':'Other server',
 'Abrir el editor Easy Twin de esta copia':'Open this copy of the Easy Twin editor',
 'Elegir demo':'Choose demo','Por color':'By color','Por forma':'By shape',
 'Guía de la demo':'Demo guide','Restablecer mesa y robot':'Reset the robot and workbench',
 'Reiniciar':'Reset','Ejecutar flujo':'Run workflow',
 'Simulación 3D del robot Franka Panda':'Franka Panda 3D simulation','Cargando la celda…':'Loading the workcell…',
 'SIMULACIÓN':'SIMULATION','Vista 3D':'3D view','Perspectiva':'Perspective','Superior':'Top','Pinza':'Gripper',
 'Encuadrar robot':'Frame the robot','Mostrar campo de visión de la D405':'Show the D405 field of view',
 'Ampliar visor':'Expand viewport','Orientación de cámara':'Camera orientation','Mezclar piezas':'Shuffle parts',
 'Cámara de muñeca':'Wrist camera','Configurar cámara':'Camera settings','Imagen en directo de la D405':'D405 live feed',
 'Foto tomada por la D405':'D405 snapshot','Alternar entre directo y última foto':'Switch between the live feed and the last photo',
 'EN VIVO':'LIVE','Ampliar imagen':'Enlarge image','Tomar foto':'Take photo','Ver fotos de esta sesión':'Browse session photos',
 'Descargar foto sin etiquetas':'Download original photo','Motor del nodo Copilot':'Copilot node engine','Visión local':'Local vision',
 'Prompt del nodo':'Node prompt','Capturar y analizar':'Capture and analyze',
 'Codex recibe la foto numerada y el prompt.':'Codex receives the numbered photo and the prompt.',
 'Flujo':'Workflow','Añadir nodo':'Add node','Plantillas, importar y exportar':'Templates, import and export',
 'Preparado':'Ready','Velocidad de movimiento':'Motion speed','Velocidad':'Speed','0,5×':'0.5×',
 'Ejecutar un solo nodo':'Run a single node','Paso a paso':'Step','Detener ejecución':'Stop workflow','Cerrar':'Close',
 azul:'blue',roja:'red',amarilla:'yellow',verde:'green',anillo:'ring',cruz:'cross',triángulo:'triangle',
 círculo:'circle',cuadrado:'square'
}
export const nameOf=word=>en&&Object.hasOwn(labels,word)?labels[word]:word
export function initLocale(){
 document.documentElement.lang=lang
 const selector=document.getElementById('lang')
 selector.value=lang
 selector.onchange=()=>{
  setLanguage(selector.value)
  const target=new URL(location.href)
  target.searchParams.set('lang',selector.value)
  location.replace(target)
 }
 for(const a of document.querySelectorAll('header a')){
  const url=new URL(a.href)
  url.searchParams.set('lang',lang)
  a.href=url.href
 }
 if(!en)return
 const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 while(walker.nextNode()){
  const node=walker.currentNode,text=node.data.trim()
  if(text&&Object.hasOwn(labels,text))node.data=node.data.replace(text,labels[text])
 }
 for(const attr of ['title','alt','aria-label']){
  for(const el of document.querySelectorAll('['+attr+']'))el.setAttribute(attr,nameOf(el.getAttribute(attr)))
 }
}

export const helpEnglish='<ol><li><strong>Run workflow</strong> moves the Panda, takes a photo, asks Copilot to identify a part and picks it up. Use <strong>Step</strong> to pause after each node.</li><li>Try “Find the red part” in the color demo, “Pick a cross” in the shape demo or “Find the red bars” in Mixed 50. <strong>Shuffle parts</strong> changes their positions. Each run uses a fresh photo.</li><li>Click a node to edit it or drag to reorder. The folder menu lets you choose a template, save a workflow or load one from a file.</li><li><strong>Codex</strong> sends the numbered photo and prompt to your Codex session. <strong>Local vision</strong> uses color, shape and position filters without AI. No physical equipment is connected.</li></ol><p>The tool center point (TCP) is the center of the gripper. The coordinates are in millimeters relative to the Panda base. The simulation uses a known part height and a kinematic grasp.</p><a href="./index.html?lang=en" target="_blank" rel="noopener">Open the Easy Twin editor ↗</a>'
export const lensEnglish=angle=>'<p>The camera moves with the gripper. Its simulated lens uses the optical parameters of the D405 to produce 640 × 480 photos.</p><label for="fov">Vertical field of view</label><select id="fov"><option value="'+angle+'">62.69° · Original</option><option value="50">50° · Detail</option><option value="75">75° · Wide angle</option></select><p>Lens changes apply to new photos. Parts cut off at the edge are excluded from the selection.</p><button class="primary wide" id="applyFov">Apply and view live feed</button>'
