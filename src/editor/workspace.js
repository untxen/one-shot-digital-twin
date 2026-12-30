import {t} from '../physical/language.js'

const plain=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const groups=[
 ['scene','Boxes','Escena','Scene','#9fcaff',[
  ['new','FilePlus2','Nueva escena','New scene','empty blank vacía'],
  ['open','FolderOpen','Abrir archivos','Open files','USD USDA USDC USDZ'],
  ['folder','FolderTree','Abrir carpeta','Open folder'],
  ['save','Save','Guardar y exportar','Save and export','USDZ Isaac Sim'],
  ['layers','Layers','Capas y variantes','Layers and variants'],
  ['compatibility','FileCheck','Compatibilidad OpenUSD','OpenUSD compatibility'],
  ['catalog','PackageOpen','Catálogo SimReady','SimReady catalog','NVIDIA import'],
  ['person','PersonStanding','Persona y movimiento','Person and movement'],
  ['add-xform','FolderPlus','Crear grupo','Create group']]],
 ['create','Plus','Crear objetos','Create objects','#9fcaff',[
  ['add-ball','CircleDot','Pelota deformable','Deformable ball','bounce rebote'],
  ['add-cube','Box','Cubo','Cube','caja box'],
  ['add-sphere','Circle','Esfera','Sphere'],['add-cylinder','Cylinder','Cilindro','Cylinder'],
  ['add-cone','Cone','Cono','Cone'],['add-plane','Square','Plano','Plane','ground suelo'],
  ['add-torus','Donut','Toroide','Torus'],
  ['snapPractice','Cylinder','Tapa y tubo','Lid and tube','fit snap encaje'],
  ['add-camera','Camera','Cámara de escena','Scene camera'],
  ['lighting','Sun','Luces y entorno','Lights and environment','HDR studio']]],
 ['physics','Orbit','Física','Physics','#90d8ce',[
  ['behavior','Settings2','Física del objeto','Object physics','rigid soft dynamic static blando rígido'],
  ['objectSnap','Magnet','Ajustar objetos','Snap objects','align rim center circle top tapa tubo encaje'],
  ['joint','Waypoints','Crear articulación','Create joint','hinge fixed spherical revolute prismatic bisagra'],
  ['add-water','Droplets','Agua','Water','fluid líquido'],
  ['add-smoke','Cloud','Humo','Smoke'],['add-particles','Sparkles','Partículas','Particles'],
  ['clamp','Link2','Anclar objetos','Attach objects','clamp'],
  ['conveyor','MoveHorizontal','Cinta transportadora','Conveyor belt'],
  ['gravity','Settings2','Gravedad y suelo','Gravity and ground'],
  ['simulate','Play','Iniciar o detener física','Start or stop physics']]],
 ['robots','Bot','Robótica','Robotics','#ffa778',[
  ['addArm','Bot','Añadir brazo articulado','Add articulated arm'],
  ['addPanda','Bot','Panda con visión','Panda with vision','AI 50 parts piezas'],
  ['addStation','Bot','Estación FANUC','FANUC station','R03 Cosmos cuRobo'],
  ['physicalAI','ScanEye','Physical AI','Physical AI','Cosmos cuRobo'],
  ['effectors','Grab','Herramientas del robot','End effectors','gripper SimReady NVIDIA pinza n-factor'],
  ['robotPath','Route','Trayectoria del robot','Robot path','spline path trayectoria linear teach TCP puntos curva waypoints'],
  ['codeRobot','Workflow','Flujo del robot','Robot workflow'],
  ['reach','Radar','Alcance de robots','Robot reach'],['takePhoto','Camera','Tomar foto','Take photo'],
  ['lastPhoto','Image','Última foto','Last photo']]],
 ['code','CodeXml','Programación','Programming','#c4aeff',[
  ['codeST','CodeXml','Editor Structured Text','Structured Text editor','ST PLC IEC function block lógica code código'],
  ['codeWorkflow','Workflow','Editor de flujos','Workflow editor','logic nodes nodos loops'],
  ['codeEquations','ChartSpline','Ecuaciones FMI','FMI equations','math models FMU'],
  ['models','Boxes','Diagrama de bloques FMI','FMI block diagram'],
  ['codeC','FileCode2','Ejemplo de C generado','Generated C example','sources FMU C99'],
  ['source','FileCode2','Código de escena USDA','USDA scene source','USD code editor código'],
  ['codeGuide','Compass','Guía de programación','Programming guide','tutorial tour']]],
 ['plant','Cable','Planta y conexiones','Plant and connections','#90d8ce',[
  ['factory','Factory','Fábrica Nova Cola','Nova Cola factory','Line 07'],
  ['signals','Cable','Señales y variables','Signals and variables','OPC UA MQTT Modbus TCP'],
  ['wiring','CircuitBoard','Cableado EPLAN','EPLAN wiring','electric cables'],
  ['safety','ShieldCheck','Análisis de seguridad','Safety review','risk'],
  ['pilot','Sparkles','Copilot','Copilot','Codex Claude'],
  ['walk','Footprints','Caminar por la fábrica','Walk through the plant','visit paseo'],
  ['share','Share2','Compartir visita','Share a visit']]],
 ['view','Scan','Vista y captura','View and capture','#9fcaff',[
  ['focus','Scan','Enfocar selección','Focus selection'],['home','ScanLine','Encuadrar escena','Frame scene'],
  ['camera','Video','Vistas y cámaras','Views and cameras'],['grid','Grid3X3','Cuadrícula','Grid'],
  ['ambient','Moon','Oclusión ambiental','Ambient occlusion','AO SSAO contact shadows sombras'],
  ['quality','Settings2','Calidad del visor','Viewport quality'],['rays','Eclipse','Rayos en vivo','Live rays'],
  ['trace','Image','Render CPU o GPU','CPU or GPU render'],['png','Image','Captura PNG','PNG screenshot'],
  ['record','Video','Grabar vídeo','Record video']]],
 ['tests','Activity','Ensayos','Experiments','#ffa778',[
  ['softBall','CircleDot','Caída de pelota','Ball drop test'],['softBumper','Cylinder','Tope de goma','Rubber bumper'],
  ['softStack','Boxes','Apilado de cajas','Carton stack'],['softIsolation','Activity','Amortiguadores','Vibration mounts'],
  ['beltDemo','MoveHorizontal','Prueba de transporte','Conveyor test'],
  ['wallTest','Zap','Impacto de los tres MiR','Three MiR impacts','carton crash deformation cajas'],
  ['tankTest','Droplets','Cuba de agua','Water tank'],['fillTest','GlassWater','Llenado PET','PET filling'],
  ['flexTest','Layers','Cortina flexible','Flexible curtain'],['packTest','Package','Encajonado y flejado','Packing and strapping']]],
 ['help','Compass','Aprender','Learn','#ffbe82',[
  ['quickguide','Compass','Guía interactiva','Interactive guide','tour guided'],
  ['gallery','Images','Galería de demos','Demo gallery'],
  ['demo','Bot','Escena de ejemplo del brazo','Sample arm scene'],
  ['help','Keyboard','Atajos de teclado','Keyboard shortcuts'],['about','Info','Acerca de Axis','About Axis']]]
]

export function mountWorkspace({$,icon,esc,run,blocked,hasFactory}){
 const bar=$('#workspaceBar'),panel=$('#toolIndex'),toggle=$('#openTools')
 const lookup=id=>groups.find(g=>g[0]===id)
 const plantOnly=new Set(['walk','wallTest','tankTest','fillTest','flexTest','packTest'])
 let current='',query,results,tabs
 function render(){
  const words=plain(query.value).split(/\s+/).filter(Boolean)
  const filtered=groups.filter(g=>!current||g[0]===current).map(([id,i,es,en,tone,items])=>{
   const commands=items.filter(item=>words.every(w=>plain([es,en,...item].join(' ')).includes(w)))
   if(!commands.length)return ''
   return '<section style="--tone:'+tone+'"><h3>'+icon(i)+t(es,en)+'</h3>'+
    commands.map(([key,i,es,en])=>'<button type="button" data-open="'+key+'">'+icon(i,15)+esc(t(es,en))+
     (!hasFactory()&&plantOnly.has(key)?'<small>Nova Cola</small>':'')+'</button>').join('')+'</section>'
  })
  results.innerHTML=filtered.join('')||'<p>'+t('Sin coincidencias. Busca por nombre o función.','No matches. Try a tool name or a task.')+'</p>'
  results.scrollTop=0
  for(const tab of tabs.children)tab.setAttribute('aria-pressed',String(tab.dataset.tab===current))
 }
 function open(section=''){
  if(blocked())return
  current=lookup(section)?section:''
  panel.innerHTML='<div class="indexHead">'+icon('LayoutGrid',19)+'<h2 id="toolIndexTitle">'+t('Todas las herramientas','All tools')+'</h2><button data-close aria-label="'+t('Cerrar','Close')+'">'+icon('X')+'</button></div>'+
   '<label class="indexSearch">'+icon('Search')+'<input autocomplete="off" type="search" placeholder="'+t('Busca herramientas, acciones o demos…','Search tools, actions or demos…')+'"></label>'+
   '<div class="indexTabs">'+[['','','Todo','All'],...groups].map(([id,,es,en])=>'<button data-tab="'+id+'">'+t(es,en)+'</button>').join('')+'</div><div class="indexResults"></div>'
  query=panel.querySelector('input');results=panel.querySelector('.indexResults');tabs=panel.querySelector('.indexTabs')
  query.oninput=()=>{if(query.value)current='';render()}
  render()
  panel.showModal();query.focus()
  tabs.querySelector('[aria-pressed=true]').scrollIntoView({block:'nearest',inline:'nearest'})
 }
 function activate(key,anchor){
  if(anchor&&lookup(key))return open(key)
  if(panel.open)panel.close()
  run(key,anchor||toggle,plantOnly.has(key))
 }
 panel.onclick=e=>{
  const button=e.target.closest('button')
  if(!button)return
  if('tab' in button.dataset){current=button.dataset.tab;query.value='';render()}
  else if(button.dataset.open)activate(button.dataset.open)
  else panel.close()
 }
 panel.onkeydown=e=>{
  if(e.target===query&&e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click()}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   const choices=[...results.querySelectorAll('button')]
   const index=choices.indexOf(e.target)
   if(e.target!==query&&index===-1)return
   e.preventDefault()
   const to=index+(e.key==='ArrowDown'?1:-1)
   ;(to<0?query:choices[to]||choices.at(-1))?.focus()
  }
 }
 toggle.onclick=()=>open()
 bar.addEventListener('click',e=>{
  const button=e.target.closest('[data-access]')
  if(button&&!blocked())activate(button.dataset.access,button)
 })
 return open
}
