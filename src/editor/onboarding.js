import {english,englishGuide} from './english.js'
import {showReference} from './guide-code.js'
const storageKey='axis.quickGuide.v1'
let dismissed=false

export function firstVisit(){
 if(dismissed)return false
 try{return localStorage.getItem(storageKey)===null}catch{return true}
}

const factory=['#tour','header [data-act="factory"]','#nav [data-act="Archivo"]']
const walk=['#walkButton',...factory]
const help=['#nav [data-act="Ayuda"]','#nav [data-act="compact"]']
const basics=[
 {
  title:'Explora Easy Twin',category:'Guía rápida',image:'cables',
  text:'Explora <strong>Nova Cola</strong>. En el editor, busca cualquier función en <strong>Todas las herramientas</strong>. Para programar ahora, abre el menú de pasos y elige <strong>Prueba tu código ST</strong>.',
  englishText:'Tour <strong>Nova Cola</strong>. Search <strong>All tools</strong> in the editor to find any feature. To start coding now, open the step menu and choose <strong>Test your ST code</strong>.'
 },
 {
  title:'Elige una estación',category:'Demos de fábrica',icon:'Factory',targets:factory,
  photos:[['agua-refraccion','Agua'],['fresado','CNC'],['impacto','Impacto']],
  text:'Prueba <strong>Agua</strong>, <strong>CNC</strong> o <strong>Impacto</strong> en la barra inferior. Pulsa <strong>Palés</strong> para seguir la salida de una carga o <strong>Visita</strong> para recorrer la línea con la cámara.'
 },
 {
  title:'Controla la reproducción',category:'Línea de tiempo',icon:'Play',image:'rodillos',
  targets:['#timeline','#catalog .title','#openFlow','[data-act="expand"]'],
  text:'Pulsa <kbd>Espacio</kbd> para reproducir o pausar. En <strong>fps</strong> cambia el ritmo de 0,45× a 1×. Arrastra el cabezal para revisar un instante. Selecciona un objeto y pulsa <kbd>I</kbd> para añadir una clave.'
 },
 {
  title:'Abre una escena OpenUSD',category:'Archivo',icon:'FolderOpen',image:'capas',
  targets:['header [data-act="open"]','#nav [data-act="Archivo"]'],
  text:'Arrastra un <strong>USD, USDA, USDC o USDZ</strong> al visor. Usa <strong>Archivo → Abrir carpeta</strong> para incluir texturas y capas. En el árbol de la escena, selecciona una pieza para ver sus propiedades.'
 },
 {
  title:'Sigue un circuito en 3D',category:'Cableado eléctrico · EPLAN',icon:'Cable',image:'eplan',
  targets:['#nav [data-act="Archivo"]','#nav [data-act="compact"]'],
  text:'En <strong>Archivo → Cableado eléctrico</strong>, importa una lista de conexiones de EPLAN o pulsa <strong>Nova Cola</strong>. Elige <strong>Solo cables</strong> y busca <strong>W-FILL-01</strong> para seguir el circuito del panel de llenado.'
 },
 {
  title:'Edita en tres dimensiones',category:'Herramientas',icon:'Move3d',image:'mallas',
  targets:['#tools','#tools [data-act="translate"]','#left .tabs','#nav [data-act="Edición"]'],
  text:'Selecciona una pieza. Usa <kbd>W</kbd> para moverla, <kbd>E</kbd> para rotarla y <kbd>R</kbd> para cambiar su escala. En <strong>Añadir → Persona…</strong> puedes elegir un hombre o una mujer, la altura con casco y la animación.'
 },
 {
  title:'Automatiza un puesto',category:'Operarios',icon:'HardHat',
  photos:[['operario-calidad','Calidad'],['operario-cnc','CNC'],['operario-almacen','Almacén']],
  targets:['#station',...factory],
  text:'Las cuatro últimas cámaras siguen a los operarios de producción, calidad, CNC y almacén. Selecciona a uno y pulsa <strong>Tomar control manual</strong> en el inspector. Con <strong>Volver al puesto</strong> reanuda su tarea automática.'
 },
 {
  title:'Añade objetos al visor',category:'SimReady Central',icon:'Boxes',image:'catalogo',
  targets:['.catalogBtn','#catalog .title','#nav [data-act="compact"]'],
  text:'Abre el catálogo inferior y despliega el <strong>árbol de categorías</strong> o busca por nombre. Arrastra una miniatura hasta su posición en la escena. La descarga de modelos requiere conexión.'
 },
 {
  title:'Explora el alcance del brazo',category:'Física y cinemática',icon:'Bot',image:'alcance',
  targets:['#inspector [data-act="reachToggle"]','#inspector','#nav [data-act="Vista"]','.sim [data-act="simulate"]','#nav [data-act="compact"]'],
  text:'Selecciona el brazo y activa <strong>Alcance del robot → Mostrar cúpula</strong> en el inspector. Compara radios en <strong>Vista → Alcance de robots</strong>. En <strong>Simular</strong>, arrastra el objetivo para probar la cinemática inversa.'
 },
 {
  title:'Análisis de seguridad',category:'Revisión de la escena · Alt + S',icon:'ShieldCheck',
  photos:[['seguridad','Análisis'],['seguridad-3d','Zona roja']],
  targets:['#openSafety','header [data-act="safety"]','#nav [data-act="Física"]','#nav [data-act="compact"]'],
  text:'Elige <strong>Sin IA</strong> (por defecto) o <strong>Con IA · Copilot</strong>. Pulsa <strong>Analizar</strong> para uno o los 9 perfiles. Se aplican reglas y, con IA, se pide a Codex o Claude Code del PC que revise el texto. <strong>Ver en escena</strong> enfoca la zona roja. El informe <strong>no certifica la seguridad</strong>.'
 },
 {
  title:'Ilumina la nave',category:'Iluminación',icon:'Sun',image:'luces',
  targets:['#right [data-act="lighting"]','#nav [data-act="Vista"]','#nav [data-act="compact"]'],
  text:'Pulsa <kbd>L</kbd> y prueba el ambiente <strong>Nave</strong>. Ajusta la intensidad y el color de las luces de escena. Para ver el resultado con trazado de rayos, en <strong>Renderizar</strong> puedes elegir la CPU.'
 },
 {
  title:'Relaciona señales y objetos',category:'Señales',icon:'Cable',image:'senales',
  targets:['#openSignals'],
  text:'Vincula una variable a un eje de la escena. Prueba el banco de señales o conecta con OPC UA, MQTT o Modbus TCP. El perfil <strong>Modelo remoto</strong> permite leer el estado de otra simulación.',
  englishText:'Link a variable to a joint in the scene. Test it with the signal bench or connect via OPC UA, MQTT or Modbus TCP. Use the <strong>Remote model</strong> profile to read the state of another simulation.'
 },
 {
  title:'Modela un proceso',category:'Modelos FMI',icon:'ChartSpline',image:'bloques-fmi',
  targets:['#openModels'],
  text:'En <strong>Modelos FMI → Bloques</strong>, elige <strong>Filtros en paralelo</strong>. Conecta una salida con una entrada y pulsa <strong>Probar</strong>. Puedes ver las ecuaciones, enlazar señales 3D y exportar una FMU.',
  englishText:'In <strong>FMI models → Blocks</strong>, choose <strong>Parallel filters</strong>. Connect an output to an input and select <strong>Test</strong>. Inspect the equations, link signals to 3D objects and export an FMU.'
 },
 {
  title:'Programa una secuencia',category:'Flujos',icon:'Workflow',
  photos:[['workflow','Bloques'],['flujo-persona','Operaria']],
  targets:['#openFlow'],
  text:'Conecta bloques con flechas o escribe lógica en <strong>texto estructurado (ST)</strong>. Abre <strong>Flujos → Operaria</strong> y pulsa <strong>Ejecutar</strong> para seguir a Ana por la pasarela. Con el lápiz puedes cambiar cada paso.'
 },
 {
  title:'Pide cambios a Copilot',category:'Copilot',icon:'Sparkles',image:'vision',
  targets:['#openPilot'],
  text:'En local, elige <strong>Codex</strong> o <strong>Claude Code</strong>. Prueba «Añade una luz sobre el robot». Copilot usa <strong>MCP</strong> para editar la escena. Desmarca <strong>Enviar vista 3D</strong> para omitir la captura.'
 },
 {
  title:'Camina entre las máquinas',category:'Primera persona',icon:'Footprints',image:'paseo',
  targets:walk,
  text:'En <strong>Caminar</strong>, haz clic para mirar y avanza con <kbd>WASD</kbd>. Otro clic o <kbd>Tab</kbd> libera el cursor. Pulsa <kbd>V</kbd> en local y activa <strong>Conversación continua</strong> para hablar con Copilot. <kbd>Mayús + V</kbd> detiene el micro.'
 },
 {
  title:'Invita a otra persona',category:'Visita para dos',icon:'Users',image:'visita',
  targets:['#shareVisit',...walk],
  text:'Pulsa <strong>Compartir</strong> junto a Caminar. En Compartir visita, elige <strong>Crear visita</strong> y luego <strong>Copiar invitación</strong>. Envía el enlace en privado. Elegid avatar y usad <kbd>T</kbd> para chatear o activad la voz 3D.'
 },
 {
  title:'Explora las demos',category:'Galería de demos',icon:'Images',targets:['#openDemos','header [data-act="gallery"]',...help],
  photos:[['agibot','Robótica'],['palets','Palés'],['sopladora','PET']],
  text:'Pulsa <strong>Demos</strong> o <strong>Ayuda → Galería de demos</strong>. Busca «safety» para encontrar la revisión y las cúpulas. <strong>Abrir demo</strong> abre otra pestaña. Vuelve a este recorrido con <strong>Guía</strong> en la barra superior.',
  englishText:'Choose <strong>Demos</strong> or <strong>Help → Demo gallery</strong>. Search for “safety” to find the review and reach domes. <strong>Open demo</strong> opens a new tab. Return to this tour with <strong>Guide</strong> on the toolbar.'
 }
]

const add=['#workspaceBar [data-access="add"]','#nav [data-act="Añadir"]','#tools [data-act="add"]','#left [data-act="add"]','#openTools','#nav [data-act="compact"]']
const physics=['#workspaceBar [data-access="Física"]','#nav [data-act="Física"]','.sim [data-act="simulate"]','#nav [data-act="compact"]']
const code=['#nav [data-act="Código"]','#openFlow','#nav [data-act="compact"]']
const robot=['#inspector [data-act="robotFlow"]','#flowRobot','#openFlow']
function lesson(icon,image,targets,[title,category,text],[enTitle,enCategory,enText],topic){
 return {icon,image,targets,title,category,text,topic,en:{title:enTitle,category:enCategory,text:enText}}
}
const after={
 'Herramientas':[
  lesson('Plus','cuerpos-blandos',add,
   ['Crea tu primer objeto','Añadir','Pulsa <kbd>Mayús + A</kbd> y elige <strong>Pelota</strong>. En <strong>Transformación</strong>, aumenta la altura y pulsa <strong>Simular</strong>. Al detener la simulación vuelve a su posición inicial.'],
   ['Create your first object','Add','Press <kbd>Shift + A</kbd> and choose <strong>Ball</strong>. Increase its height under <strong>Transform</strong> and select <strong>Simulate</strong>. Stop the simulation to restore its starting position.']),
  lesson('SlidersHorizontal','material',['#behavior','#inspector',...physics],
   ['Cambia el comportamiento','Propiedades · Física','Selecciona un cubo. En <strong>Física → Comportamiento</strong>, elige <strong>Rígido</strong> y ajusta la masa y el rebote. Prueba <strong>Blando</strong> y reduce la rigidez para comparar la deformación.'],
   ['Change how a part behaves','Properties · Physics','Select a cube. Under <strong>Physics → Behavior</strong>, choose <strong>Rigid</strong> and set its mass and bounce. Try <strong>Soft</strong> and reduce stiffness to compare deformation.']),
  lesson('Moon','ao-loads-on',['#openAO','#openTools',...add],
   ['Compara las sombras de contacto','Visor · Oclusión ambiental','Pulsa <strong>AO</strong> junto a <strong>RT</strong>. Desactiva y activa el efecto sin mover la cámara. Mira la base de las piezas y las juntas. Ajusta la <strong>Intensidad</strong> y el <strong>Radio de contacto</strong>.'],
   ['Compare contact shadows','Viewport · Ambient occlusion','Choose <strong>AO</strong> next to <strong>RT</strong>. Toggle it off and on without moving the camera. Look at the base of each part and the gaps between parts. Adjust <strong>Strength</strong> and <strong>Contact radius</strong>.']),
  lesson('MousePointer2','mallas',['#treeHint','#tree','#left .tabs',...add],
   ['Selecciona dos piezas','Árbol de escena','Elige la base en el árbol. Mantén <kbd>Ctrl</kbd> o <kbd>⌘</kbd> y haz clic en otra pieza independiente. Comprueba en <strong>Propiedades</strong> que la base es A y la pieza móvil es B.'],
   ['Select two parts','Scene tree','Select the base in the tree. Hold <kbd>Ctrl</kbd> or <kbd>⌘</kbd> and click another independent part. Check that <strong>Properties</strong> lists the base as A and the moving part as B.']),
  lesson('Magnet','snap-objects',['#objectSnap','#openTools',...add],
   ['Ajusta una tapa a un tubo','Ajustar objetos','Marca primero la tapa A y después el tubo B. Pulsa <strong>Ajustar</strong> o <kbd>Mayús + S</kbd>. Elige los centros de las caras o un punto del borde. Revisa la vista previa y pulsa <strong>Aplicar ajuste</strong>. Activa <strong>Mantener anclado</strong> para que A siga a B.'],
   ['Fit a lid to a tube','Snap objects','Select lid A, then tube B. Choose <strong>Snap</strong> or press <kbd>Shift + S</kbd>. Pick the face centers or a point on each rim. Check the preview and choose <strong>Apply snap</strong>. Turn on <strong>Keep attached</strong> if A should follow B.']),
  lesson('Waypoints','robot',['#treeHint [data-act="joint"]','#inspector [data-act="joint"]','#workspaceBar [data-access="joint"]',...add],
   ['Crea una bisagra','Articulaciones','Pulsa <strong>Crear articulación</strong>. Elige una unión de giro, fija el eje, el anclaje y los límites en grados. Si la base debe permanecer quieta, hazla estática. Pulsa <strong>Simular</strong> para probarla.'],
   ['Build a hinge','Joints','Select <strong>Create joint</strong>. Choose a revolute joint and set its axis, anchor and limits in degrees. Set the base to static to keep it in place. Select <strong>Simulate</strong> to test the joint.']),
  lesson('Droplets','agua-refraccion',add,
   ['Dirige un chorro','Agua, humo y partículas','Añade <strong>Agua</strong>. En Física, una <strong>Emisión</strong> de 0 libera el volumen de golpe. Prueba 150 para crear un chorro. Añade humo para ver cómo asciende o gira una fuente de partículas para apuntarla.'],
   ['Aim a jet','Water, smoke and particles','Add <strong>Water</strong>. In Physics, an <strong>Emission</strong> rate of 0 releases all the water at once. Try 150 for a jet. Add smoke to see it rise, or rotate a particle source to aim it.']),
  lesson('Activity','amortiguadores',add,
   ['Mide un impacto','Cuerpos blandos','Abre <strong>Añadir → Ensayos completos → Tope de goma</strong>. Cambia la altura de caída y compara la compresión máxima. Prueba también el apilado de cajas y los amortiguadores.'],
   ['Measure an impact','Soft bodies','Open <strong>Add → Complete experiments → Rubber bumper</strong>. Change the drop height and compare peak compression. Try the box stack and shock absorbers too.'])
 ],
 'Física y cinemática':[
  lesson('Route','robot-path',['#openPath','#inspector [data-act="robotPath"]','#openTools',...robot],
   ['Traza una trayectoria','Robots · Trayectoria','Selecciona un brazo y pulsa <strong>Trayectoria</strong>. Con <strong>Dibujar</strong>, marca tres puntos en el visor. Arrástralos y elige <strong>Rectas</strong> o <strong>Spline</strong>. Pulsa ▶ y comprueba el error del TCP antes de guardar.'],
   ['Draw a robot path','Robots · Path','Select an arm and choose <strong>Path</strong>. Turn on <strong>Draw</strong> and click three points in the viewport. Drag a marker and compare <strong>Linear</strong> with <strong>Spline</strong>. Press ▶ and check the TCP error before you save.']),
  lesson('ShieldCheck','robot-path-blocked',['#openPath','#inspector [data-act="robotPath"]','#openTools',...robot],
   ['Evita el poste','Orientación y colisiones','Ajusta el giro de la pinza en cada punto. En la demo, sube P04 a Z = 2,55 m para evitar el poste. Pulsa <strong>Comprobar</strong> y luego <strong>Guardar y abrir flujo</strong>. Ejecuta el nodo <strong>Seguir trayectoria</strong>.'],
   ['Clear the post','Orientation and collisions','Set the tool angles at each waypoint. In the demo, raise P04 to Z = 2.55 m to clear the post. Click <strong>Check path</strong>, then <strong>Save and open workflow</strong>. Run the <strong>Follow robot path</strong> node.']),
  lesson('Route','replan-gpu-factory',['#openPath','#inspector [data-act="robotPath"]','#openTools',...robot],
   ['Revisa un desvío','Trayectoria · cuRobo','El poste bloquea a R03. Elige <strong>cuRobo · GPU</strong> o <strong>Navegador</strong> y pulsa <strong>Desvío</strong>. Compara el trazado naranja con la propuesta turquesa. Puedes reproducirla antes de pulsar <strong>Aceptar propuesta</strong>.'],
   ['Review a detour','Path · cuRobo','A post blocks R03. Choose <strong>cuRobo · GPU</strong> or <strong>Browser</strong> and click <strong>Replan</strong>. Compare the orange route with the proposed turquoise path. Preview it before clicking <strong>Accept proposal</strong>.']),
  lesson('Grab','pinza-flexible',['#inspector [data-act="effectors"]',...physics],
   ['Elige la pinza','Herramientas del robot','Selecciona un Panda. En <strong>Física → Herramientas del robot</strong>, prueba la pinza flexible o busca una Robotiq original de NVIDIA en el catálogo SimReady. Comprueba la apertura y si admite agarre antes de ejecutar.'],
   ['Choose a gripper','End effectors','Select a Panda. In <strong>Physics → End effectors</strong>, try the soft gripper or find an original NVIDIA Robotiq model in the SimReady catalog. Check the opening and whether grasping is supported before running.'])
 ],
 'Flujos':[
  lesson('Workflow','physical-ai',robot,
   ['Programa un robot','Flujo del robot','Añade un <strong>Panda</strong> con 50 piezas. Selecciónalo y abre <strong>Flujo del robot</strong> para editar su plantilla o empezar en blanco. Cada robot guarda su propio flujo en la escena.'],
   ['Program a robot','Robot workflow','Add a <strong>Panda</strong> with 50 mixed parts. Select it and open <strong>Robot workflow</strong> to edit its template or start from scratch. Each robot stores its own workflow in the scene.']),
  lesson('Camera','vision',['#pandaFeed','#pandaPhoto',...robot],
   ['De la foto a la detección','Cámara e IA','En el nodo de análisis del Panda elige visión local o Codex y pide «Localiza los marcos azules». Avanza con <strong>Ejecutar un paso</strong> hasta la foto y el análisis. Abre el resultado con el icono del ojo.'],
   ['From photo to detection','Camera and AI','In the Panda analysis node, select local vision or Codex and ask “Find the blue frames.” Use <strong>Run one step</strong> to reach the wrist camera shot and analysis. Open the result with the eye icon.']),
  lesson('Route','r03-local',['#flow [data-f="step"]',...robot],
   ['Comprueba la trayectoria','Physical AI','Revisa posición y orientación en el plan del Panda antes de recoger y depositar. El <strong>R03</strong> usa Cosmos y cuRobo con el conector local. En otros brazos, programa ejes y cámara de escena sin recogida automática.'],
   ['Check the planned path','Physical AI','Review position and orientation in the Panda plan before picking and placing. <strong>R03</strong> uses Cosmos and cuRobo through the local connector. Other arms support axis commands and a scene camera without automatic grasping.']),
  lesson('Code','workflow',['#openST',...code],
   ['Prueba tu código ST','Texto estructurado','Cambia <strong>level</strong> de 35 a 75 y pulsa <strong>Ejecutar ST</strong>. El llenado se detiene y <strong>gap</strong> pasa a −15. Edita y prueba de nuevo. Este ejemplo es temporal. Abre tu editor con <strong>Structured Text</strong> en la barra superior.'],
   ['Test your ST code','Structured Text','Change <strong>level</strong> from 35 to 75 and select <strong>Run ST</strong>. Filling stops and <strong>gap</strong> becomes −15. Edit and run again. This example is temporary. Use <strong>Structured Text</strong> on the toolbar to open your own editor.'],'programming'),
  lesson('Timer','bloques-fmi',['#openST',...code],
   ['Dos motores independientes','ST · FUNCTION_BLOCK','Pulsa <strong>Ejecutar ST</strong> tres veces a 100 ms. En el monitor, <strong>first.delay.ET</strong> sube hasta 300 y <strong>motorA</strong> se activa. La segunda instancia sigue parada. Cambia <strong>startB</strong> a true y prueba tres ciclos más.'],
   ['Two independent motors','ST · FUNCTION_BLOCK','Select <strong>Run ST</strong> three times at 100 ms. In the monitor, <strong>first.delay.ET</strong> reaches 300 and <strong>motorA</strong> starts. The second instance stays off. Change <strong>startB</strong> to true and try three more scans.'],'function-block'),
  lesson('FileCode','fmu',code,
   ['Lee el código C generado','FMI · Exportar FMU','El modelo calcula <strong>gap = target − level</strong>. En el archivo C de la FMU, v[0] es el nivel y v[1] el objetivo de 60. Prueba el nivel 75. El simulador evalúa la ecuación sin compilar C.'],
   ['Read generated C code','FMI · Export FMU','The model computes <strong>gap = target − level</strong>. In the FMU’s C file, v[0] is the level and v[1] is the target of 60. Test a level of 75. The simulator evaluates the equation without compiling C.'],'c-source'),
  lesson('Layers','capas',code,
   ['Inspecciona el USDA','Código de escena','Cambia la altura a 0,8 m y pulsa <strong>Actualizar USDA</strong>. Busca el cambio en la última fila de la matriz de <strong>Probe</strong>. Este ejemplo usa una escena aparte. Abre tu escena desde <strong>Código</strong>.'],
   ['Inspect USDA','Scene source','Change the height to 0.8 m and choose <strong>Update USDA</strong>. Look for the change in the last row of the <strong>Probe</strong> matrix. This example uses a separate scene. Open your own scene source from <strong>Code</strong>.'],'usda')
 ],
 'Copilot':[
  lesson('Video','grabar',['#openRecord','#nav [data-act="Vista"]',...help],
   ['Graba una prueba','Vídeo del visor','Encuadra el robot y pulsa <strong>Grabar</strong> junto a Simular. Inicia la grabación, ejecuta el flujo y detén la grabación para guardar el vídeo del visor.'],
   ['Record a test','Viewport video','Frame the robot and select <strong>Record</strong> next to Simulate. Start recording, run the workflow and stop recording to save a video of the viewport.'])
 ]
}
export const guideSteps=basics.flatMap((step,i)=>[
 {...step,en:{title:english[step.title],category:english[step.category]||step.category,text:step.englishText||englishGuide[i]}},
 ...after[step.category]||[]
])

const clamp=(x,low,high)=>Math.max(low,Math.min(x,high))
// All measurements are in viewport pixels. The selected rectangle stays clear
// even when the card needs to scroll on a small landscape screen.
export function placeGuide(width,height,target,welcome=false){
 const margin=width<600||height<480?10:20, gap=16
 const maxWidth=width-2*margin,maxHeight=height-2*margin
 const wide=welcome&&width>=680
 const w=Math.min(welcome?(wide?730:404):398,maxWidth)
 const h=Math.min(welcome?(wide?416:530):395,maxHeight)
 const center={x:(width-w)/2,y:(height-h)/2,w,h,side:''}
 if(!target)return center
 const {x,y,w:tw,h:th}=target,midX=x+tw/2,midY=y+th/2
 const dx=clamp(midX-w/2,margin,width-margin-w),dy=clamp(midY-h/2,margin,height-margin-h)
 const below=height-margin-y-th-gap,above=y-margin-gap,left=x-margin-gap,right=width-margin-x-tw-gap
 const up=above>below,verticalH=Math.min(h,Math.max(above,below))
 const west=left>right,horizontalW=Math.min(w,Math.max(left,right))
 const vertical={x:dx,y:up?y-gap-verticalH:y+th+gap,w,h:verticalH,side:up?'top':'bottom'}
 const horizontal={x:west?x-gap-horizontalW:x+tw+gap,y:dy,w:horizontalW,h,side:west?'left':'right'}
 if(horizontalW>=Math.min(w,320)&&(th>tw||verticalH<h))return horizontal
 if(verticalH>=Math.min(h,200))return vertical
 if(horizontalW>=245)return horizontal
 if(verticalH>=112)return vertical
 return center
}

function visibleAnchor(selectors,width,height){
 for(const selector of selectors||[]){
  const element=document.querySelector(selector)
  if(!element)continue
  let {left,right,top,bottom}=element.getBoundingClientRect()
  if(right<=left||bottom<=top||getComputedStyle(element).visibility==='hidden')continue
  // The factory toolbar scrolls horizontally on narrow screens.
  for(let parent=element.parentElement;parent&&parent!==document.body;parent=parent.parentElement){
   const style=getComputedStyle(parent)
   if(style.overflowX==='visible'&&style.overflowY==='visible')continue
   const r=parent.getBoundingClientRect()
   if(style.overflowX!=='visible'){left=Math.max(left,r.left);right=Math.min(right,r.right)}
   if(style.overflowY!=='visible'){top=Math.max(top,r.top);bottom=Math.min(bottom,r.bottom)}
  }
  if(Math.min(width,right)-Math.max(0,left)<8||Math.min(height,bottom)-Math.max(0,top)<8)continue
  const x=Math.max(2,left-4),y=Math.max(2,top-4)
  const rect={x,y,w:Math.min(width-2,right+4)-x,h:Math.min(height-2,bottom+4)-y,element}
  if(placeGuide(width,height,rect).side)return rect
 }
}

function position(el,{x,y,w,h}){
 Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'})
}

const captions={'Análisis':'Review','Zona roja':'Red zone','Bloques':'Blocks'}
const stPractice=topic=>topic==='programming'||topic==='function-block'
export function onboarding({icon,flow}){
 const dialog=document.createElement('dialog')
 dialog.id='onboarding'
 dialog.setAttribute('translate','no')
 dialog.setAttribute('aria-labelledby','guideTitle')
 dialog.setAttribute('aria-describedby','guideDescription')
 dialog.innerHTML=`
  <div class="guideSpot" aria-hidden="true" hidden></div>
  <div class="guideCard">
   <div class="guidePhoto" aria-hidden="true"></div>
   <div class="guideActions">
    <label class="guideStep">
     <span></span>${icon('ChevronDown',14)}
     <select></select>
    </label>
    <button class="guideClose" aria-label="Cerrar la guía" title="Cerrar (Esc)">${icon('X',17)}</button>
   </div>
   <div class="guideMeter" aria-hidden="true"><div></div></div>
   <div class="guideBody" tabindex="0" aria-live="polite" aria-atomic="true">
    <div class="guideCategory"></div>
    <h2 id="guideTitle"></h2>
    <p id="guideDescription"></p>
   </div>
   <div class="guideControls">
    <button class="guideSkip"></button>
    <button class="guidePrev" title="Anterior (←)">${icon('ArrowLeft',15)}Anterior</button>
    <button class="guideNext" autofocus></button>
   </div>
   <div class="guideKeys" aria-hidden="true"><kbd>←</kbd><kbd>→</kbd> Cambiar de paso <kbd>Esc</kbd> Omitir</div>
  </div>
  <div class="guideLab" hidden></div>
  <div class="guideArrow" aria-hidden="true" hidden></div>`
 document.body.append(dialog)
 const find=selector=>dialog.querySelector(selector)
 const card=find('.guideCard'),spot=find('.guideSpot'),arrow=find('.guideArrow')
 const prev=find('.guidePrev'),next=find('.guideNext'),skip=find('.guideSkip'),jump=find('select')
 const lab=find('.guideLab')
 let index=0,frame=0,watched,practice,language
 const observer=new ResizeObserver(schedule)
 function schedule(){
  if(!frame&&dialog.open)frame=requestAnimationFrame(()=>{frame=0;layout()})
 }
 function layout(){
  if(!dialog.open)return
  const width=dialog.clientWidth,height=dialog.clientHeight
  const target=visibleAnchor(guideSteps[index].targets,width,height)
  if(watched!==target?.element){
   if(watched)observer.unobserve(watched)
   watched=target?.element
   if(watched)observer.observe(watched)
  }
  if(practice){
   for(const cls of ['guideSlim','guideTiny','guideFlat','guideNarrow'])card.classList.toggle(cls,false)
   const room=target&&target.y+target.h+10<card.getBoundingClientRect().top
   arrow.hidden=true
   spot.hidden=!room
   dialog.classList.toggle('guideCentered',!room)
   if(room)position(spot,target)
   return
  }
  const box=placeGuide(width,height,target,index===0)
  position(card,box)
  card.classList.toggle('guideSlim',box.h<348)
  card.classList.toggle('guideTiny',box.h<264)
  card.classList.toggle('guideFlat',box.h<191)
  card.classList.toggle('guideNarrow',box.w<348)
  spot.hidden=arrow.hidden=!box.side
  dialog.classList.toggle('guideCentered',!box.side)
  if(!box.side)return
  position(spot,target)
  const vertical=box.side==='bottom'||box.side==='top'
  const x=vertical?clamp(target.x+target.w/2,box.x+22,box.x+box.w-22):box.x+(box.side==='left'?box.w:0)
  const y=vertical?box.y+(box.side==='top'?box.h:0):clamp(target.y+target.h/2,box.y+22,box.y+box.h-22)
  arrow.style.left=x+'px';arrow.style.top=y+'px'
 }
 function exercise(topic,en){
  if(topic===practice&&(!topic||stPractice(topic)||en===language))return
  // Only release the editor owned by the tour. A personal ST draft can be
  // open in Workflows when the user enters the guide and must survive it.
  if(stPractice(practice))flow.closeST()
  practice=topic
  lab.hidden=!topic
  lab.innerHTML=''
  dialog.scrollTop=0
  dialog.classList.toggle('guidePractice',!!topic)
  dialog.classList.toggle('guideBlock',topic==='function-block')
  if(stPractice(topic))lab.append(flow.openST(topic==='function-block'?{tour:true,example:'block'}:{tour:true}))
  else if(topic)showReference(lab,topic,en)
 }
 function show(i){
  index=clamp(i,0,guideSteps.length-1)
  const step=guideSteps[index],welcome=index===0,last=index===guideSteps.length-1
  const en=document.documentElement?.lang==='en',content=en?step.en:step
  exercise(step.topic,en)
  if(language!==en){
   language=en
   jump.innerHTML=guideSteps.map((s,i)=>`<option value="${i}">${i+1}. ${en?s.en.title:s.title}</option>`).join('')
   find('.guideClose').setAttribute('aria-label',en?'Close guide':'Cerrar la guía')
   find('.guideClose').title=en?'Close (Esc)':'Cerrar (Esc)'
   find('.guideKeys').innerHTML='<kbd>←</kbd><kbd>→</kbd> '+(en?'Change step':'Cambiar de paso')+' <kbd>Esc</kbd> '+(en?'Skip':'Omitir')
   prev.innerHTML=icon('ArrowLeft',15)+(en?'Back':'Anterior')
   prev.title=en?'Back (←)':'Anterior (←)'
  }
  const photos=step.photos||[[step.image]]
  card.classList.toggle('guideWelcome',welcome)
  card.classList.toggle('guideSafety',step.targets?.[0]==='#openSafety')
  find('.guidePhoto').innerHTML=photos.map(([id,label])=>`<div><img src="./gallery-${id}.jpg" alt="" draggable="false">${label?`<span>${en?captions[label]||english[label]||label:label}</span>`:''}</div>`).join('')+
   (welcome?'<div class="guideCaption">NOVA COLA <span>'+(en?'Bottling line':'Línea de embotellado')+'</span></div>':'')
  const count=`${index+1} / ${guideSteps.length}`
  find('.guideStep span').textContent=(en?'Step ':'Paso ')+count
  find('.guideStep').setAttribute('data-count',count)
  jump.setAttribute('aria-label',(en?'Jump to step. Current step ':'Ir al paso. Paso actual ')+count)
  jump.value=String(index)
  find('.guideMeter div').style.width=100*(index+1)/guideSteps.length+'%'
  find('.guideCategory').innerHTML=(welcome?'<img src="./axis.svg" alt="" width="24" height="24">':icon(step.icon,17))+content.category
  find('#guideTitle').textContent=content.title
  find('#guideDescription').innerHTML=content.text
  find('.guideBody').scrollTop=0
  if(welcome&&document.activeElement===prev)next.focus({preventScroll:true})
  prev.hidden=welcome
  skip.textContent=en?(welcome?'Go to editor':'Skip'):(welcome?'Ir al editor':'Omitir')
  const action=en?(welcome?'Start':last?'Finish':'Next'):(welcome?'Empezar':last?'Finalizar':'Siguiente')
  next.innerHTML=action+icon(last?'Check':'ArrowRight',16)
  next.title=action+(last?'':' (→)')
  layout()
 }
 function dismiss(done=false){
  if(!dialog.open)return
  dismissed=true
  try{localStorage.setItem(storageKey,done?'done':'skip')}catch{/* Storage may be disabled. */}
  observer.disconnect();watched=undefined
  cancelAnimationFrame(frame);frame=0
  window.removeEventListener('resize',schedule)
  window.visualViewport?.removeEventListener('resize',schedule)
  exercise()
  dialog.close()
 }
 skip.onclick=find('.guideClose').onclick=()=>dismiss()
 document.addEventListener?.('easy-twin-language',()=>{if(dialog.open)show(index)})
 prev.onclick=()=>show(index-1)
 next.onclick=()=>index===guideSteps.length-1?dismiss(true):show(index+1)
 jump.onchange=()=>show(Number(jump.value))
 dialog.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
 dialog.addEventListener('keydown',e=>{
  e.stopPropagation()
  if(e.key==='Escape'){e.preventDefault();dismiss();return}
  if(e.target===jump||e.target.closest?.('input,textarea,select,[contenteditable="true"]')||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault()
   if(!e.repeat)show(index+(e.key==='ArrowRight'?1:-1))
  }
 })
 for(const type of ['dragenter','dragover','drop'])dialog.addEventListener(type,e=>{e.preventDefault();e.stopPropagation()})
 return function openGuide(topic){
  if(dialog.open)return
  show(topic?guideSteps.findIndex(step=>topic==='safety'?step.targets?.[0]==='#openSafety':step.topic===topic):0)
  dialog.showModal()
  observer.observe(dialog)
  window.addEventListener('resize',schedule)
  window.visualViewport?.addEventListener('resize',schedule)
  layout()
 }
}
