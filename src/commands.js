const ref={id:'text'},pt={position:'vec'},pos={...pt,rotation:'vec',scale:'vec'}
const joint={type:'revolute|prismatic|fixed|spherical',axis:'X|Y|Z',a:'text',b:'text',min:'num',max:'num',drive:'bool',enabled:'bool',target:'num',contact:'bool',pos0:'vec',pos1:'vec',align:'bool'}
const light={color:'color',intensity:'pos',exposure:'ev',kelvin:'bool',temperature:'kelvin',shadow:'bool',angle:'angle',softness:'ratio',width:'size',height:'size',radius:'size',aim:'vec'}
const choices='select|translate|rotate|scale|world|local|wire|solid|material|snap|grid|expand|focus|home|front|side|top|ortho|perspective|normal|fast|rays|png|trace|savetrace|exittrace|tree|layers|all|meshes|joints|bodies|prims|swatches|lib|linked|tline|catalog|cancelAsset|lighting|open|folder|save|source|gallery|quickguide|help|about|panelL|panelR|joint|gravity|matmore|quality|camera|space|more|filter|fps|add|undo|redo|duplicate|delete|hide|reset'
export const template={version:1,name:'Giro del brazo',start:'a',nodes:[
 {id:'a',command:'simulation.start',params:{},x:24,y:24,next:'b'},
 {id:'b',command:'robot.axis',params:{index:1,value:35,seconds:1.6},x:236,y:24,next:'c'},
 {id:'c',command:'flow.wait',params:{seconds:.65},x:448,y:24,next:'d'},
 {id:'d',command:'robot.axis',params:{index:1,value:0,seconds:1.6},x:448,y:134,next:'e'},
 {id:'e',command:'simulation.stop',params:{keep:false},x:236,y:134}
]}
export const catalog={}
function command(name,title,fields={},sample={},note='',icon='Box'){
 catalog[name]={title,fields,sample,note,icon}
}
command('help','Comandos',{prefix:'text'},{},'! obligatorio. id identifica por UUID, ruta o nombre único. Si se omite usa la selección. Los vectores son [x,y,z].','Terminal')
command('workflow.deposit','Cargar depósito FMI con ST',{}, {},'Abre el control de nivel en Flujos.','ChartSpline')
command('workflow.line','Cargar ciclo de fábrica',{}, {},'Abre el programa de Nova Cola en Flujos. Ejecuta con workflow.run.','Factory')
command('flow.st','Structured Text',{code:'!text',inputs:'graph'},{code:'Parar := Impactos > 0;',inputs:{Impactos:0}},'Solo en flujos. Asigna con := y usa IF, THEN, ELSE, END_IF. Los inputs aceptan referencias $nombre.campo.','Code2')
command('flow.monitor','Vigilar impactos',{seconds:'!seconds'},{seconds:7},'Espera el primer contacto impulsado de Rapier o el tiempo máximo y devuelve hits y elapsed. Solo en flujos.','Activity')
command('model.open','Editor FMI / FMU',{preset:'tank|motor|blank',plot:'text'}, {},'Abre Modelos FMI. plot elige una variable de la gráfica. Omite preset para conservar las ecuaciones y los datos. Para crear un modelo usa model.set, model.step y model.open con plot.','ChartSpline')
command('model.get','Modelo y enlaces',{}, {},'Devuelve model, links, mode y valores.','ChartSpline')
command('model.preset','Cargar modelo',{preset:'!tank|motor|blank'},{preset:'tank'},'Sustituye el modelo activo sin abrir el editor.','ChartSpline')
command('model.set','Configurar ecuaciones',{model:'!graph'},{model:{version:1,name:'Filtro',step:0.01,variables:[{name:'u',role:'input',start:1},{name:'y',role:'state',start:0,expr:'(u-y)/0.3'}]}},'Modelo version 1. Usa name, step entre 0.0001 y 1 s, variables con name ASCII, unit, start numérico, role input, parameter, state u output. expr es la derivada del estado o valor de la salida. Operadores + - * / ^, t (tiempo), pi, min, max, pow, exp, sqrt, abs, sin, cos. Reinicia y sustituye el modelo activo.','ChartSpline')
command('model.map','Enlazar modelo',{port:'!text',source:'text',target:'text',property:'axis|x|y|z|rx|ry|rz|light|visible',gain:'num',bias:'num',remove:'bool'},{port:'caudal',source:'novaContador'},'Entrada desde Señales o salida hacia un objeto. Para eliminar usa remove. Los enlaces se aplican al simular.','Cable')
command('model.read','Leer modelo',{}, {},'Usa $m.values.nivel o $m.time si lo guardas como m.','Activity')
command('model.reset','Reiniciar modelo',{inputs:'graph'}, {},'Reinicia y permite dar valores a parámetros y entradas. Detiene el avance automático.','RotateCcw')
command('model.step','Avanzar modelo',{seconds:'seconds',inputs:'graph'},{seconds:.1},'Entradas numéricas en inputs. Hasta 60 s o 10 000 pasos. Guarda resultado como m y usa $m.values.nombre.','StepForward')
command('model.run','Ejecutar modelo',{enabled:'!bool',linked:'bool'},{enabled:true,linked:true},'linked sincroniza con Simular. Sin enlace funciona como vista previa.','Play')
command('model.inspect','Interfaz FMI',{offset:'int',limit:'int'}, {},'Variables de la FMU abierta o del modelo como FMU.','FileSearch')
command('model.export','Descargar modelo',{format:'fmu|json|csv'},{format:'fmu'},'FMU de código fuente FMI 2.0 CS, modelo editable JSON o gráfica CSV.','Download')
command('signal.open','Perfiles de comunicación',{}, {},'La conexión a equipos se inicia en el panel local.','Cable')
command('signal.list','Variables de la escena',{}, {},'Perfiles, valores y calidad del dato.','Activity')
command('signal.map','Vincular señal',{name:'!text',profile:'!text',source:'!text',property:'value|axis|x|y|z|rx|ry|rz|visible|light',target:'text',gain:'num',bias:'num'},{name:'novaContador',profile:'demo',source:'Linea.Contador',property:'value'},'target es UUID, nombre o ruta del objeto o del joint. Solo lectura durante Simular.','Cable')
command('signal.read','Leer variable',{name:'!text'},{name:'novaContador'},'Guarda como salida y usa $salida.value, $salida.quality y $salida.stamp.','Activity')
command('signal.unmap','Desvincular señal',{name:'!text'},{name:'novaContador'},'Elimina la asignación en esta escena.','Unplug')
command('scene.info','Estado de escena',{}, {},'Incluye la selección, las luces y el robot activo.','Scan')
command('scene.list','Listar objetos',{query:'text',offset:'int',limit:'int',kind:'text'},{limit:40},'Filtra por nombre, ruta o clase USD.','ListTree')
command('factory.open','Abrir fábrica',{play:'bool',tour:'bool'},{play:true},'Demo con cuatro FANUC, cobot Syncro10 y tres MiR 100.','Factory')
command('factory.walk','Caminar en primera persona',{enabled:'!bool',x:'num',y:'num',yaw:'num',pitch:'num',play:'bool'},{enabled:true},'Solo en Nova Cola. x, y son metros. yaw y pitch en grados. yaw cero mira al norte (+Y), positivo a la derecha. Cambio de posición solo a un punto libre.','Footprints')
command('factory.camera','Cámara de fábrica',{index:'int',tour:'bool'},{index:1},'0 general, 1 llenado, 2 embalaje, 3 robots, 4 CNC, 5 depósitos, 6 logística, 7 almacén, 8 impacto, 9 relevo de palés, 10 mecanizado, 11 cambio de pieza, 12 cableado, 13 cuba, 14 cortina, 15 dosificación, 16 sopladora, 17 preformas, 18 cartón, 19 encajonado, 20 flejado, 21 cierre de solapas, 22 rodillos de paletizado, 23 seguimiento de AGIBOT G2, 24 HMI, 25 pupitre CNC, 26 muestreo QA, 27 trazabilidad, 28 acero e inspección, 29 palés de madera, 30 apilador A01, 31 puerta A01 y 32 entrada PET.','Video')
command('factory.process','Procesos de la fábrica',{type:'!tank|curtain|fill|source|preforms|carton|pack|close|strap',play:'bool',slow:'bool',refraction:'bool',detail:'bool'},{type:'tank',play:true},'Lee el estado de la sección. Con play activa la cámara y la reproducción. Con slow usa cámara lenta a un cuarto de velocidad. refraction activa o desactiva la refracción en WebGL. Usa detail y play para ver el giro de la cuba en primer plano.','Droplets')
command('factory.curtain','Material de la cortina',{material:'pvc|fabric',stiffness:'ratio',elasticity:'ratio',damping:'ratio',opacity:'ratio',thickness:'size',color:'color',enabled:'bool',play:'bool'},{material:'fabric',stiffness:.3,play:true},'Cambia material y propiedades. Espesor de 0.5 a 6 mm, opacidad 0.2 a 1. Sin parámetros devuelve configuración, contactos y desvío en metros.','Layers')
command('factory.cnc','Centro de mecanizado',{show:'bool',play:'auto|cut|exchange'},{play:'auto'},'Sin parámetros devuelve fase, coordenadas en mm, rpm, avance, puerta, mordaza y pieza.','Drill')
command('factory.pallets','Palés de la línea',{show:'bool',replay:'bool'},{show:true},'Devuelve fase, palés, ubicación y bultos según la línea de tiempo. replay inicia la retirada del lote.','PackageCheck')
command('factory.impact','Muros de cajas · MiR 100',{mode:'all|light|heavy|veryHeavy',slow:'bool',replay:'bool'}, {mode:'all'},'Compara tres muros a igual velocidad. replay false cambia la cámara o la velocidad sin reiniciar. scene.info devuelve walls y contacts.','Zap')
command('scene.layers','Capas y variantes')
command('scene.variant','Cambiar variante',{index:'!int',value:'!text'},{index:0,value:'default'},'Índice desde 0. Pide confirmación al reemplazar cambios.')
command('scene.new','Nueva escena',{demo:'bool'},{demo:false},'demo=true carga el brazo. Pide confirmación con cambios pendientes.','FilePlus2')
command('scene.usda','Leer código USDA',{offset:'int',length:'int'},{length:2000},'Hasta 32 000 caracteres por llamada.','FileCode2')
command('scene.apply','Aplicar texto USDA',{source:'!text'},{source:'#usda 1.0\n def Xform "World" {}'},'Reemplaza la escena tras confirmación.','FileCode2')
command('scene.export','Descargar USD',{format:'usda|usdz|usdc|usd|layer',name:'text'},{format:'usdz'},'Descarga en el navegador.','Download')
command('mesh.info','Inspeccionar malla',{...ref,offset:'int',limit:'int'},{limit:12},'Vértices y triángulos locales, índices desde cero. Hasta 128 por página.','Box')
command('mesh.create','Crear malla',{vertices:'!points',faces:'!triangles',name:'text',...pos},{vertices:[[0,0,0],[1,0,0],[0,1,0]],faces:[[0,1,2]]},'Vértices XYZ y caras triangulares por índices.','Box')
command('mesh.move','Mover vértices',{...ref,indices:'ids',face:'int',delta:'!vec',weld:'bool'},{indices:[0],delta:[0,0,.1]},'Usa indices o face. Desplaza en coordenadas locales. weld incluye puntos coincidentes.','Move')
command('mesh.extrude','Extruir cara',{...ref,face:'!int',distance:'!num',region:'bool'},{face:0,distance:.2},'Extruye el área coplanaria conectada. region false para un solo triángulo.','Box')
command('object.info','Leer objeto',ref)
command('object.select','Seleccionar',ref,{},'','MousePointer2')
command('object.create','Crear objeto',{type:'!cube|sphere|cylinder|cone|plane|torus|xform|camera',name:'text',...pos},{type:'cube',position:[1,0,.5]})
command('object.transform','Transformar',{...ref,...pos,name:'text',visible:'bool'},{position:[1,0,1]},'Transformaciones locales absolutas. Rotación XYZ en grados.','Move')
command('object.duplicate','Duplicar',ref,{},'','Copy')
command('object.delete','Eliminar',ref,{},'Incluye hijos y articulaciones vinculadas.','Trash2')
command('object.reset','Restablecer pose',ref)
command('object.material','Material PBR',{...ref,preset:'Naranja|Acero|Grafito|Cobalto|Porcelana|Cobre|Goma|Aluminio|Amarillo',color:'color',metalness:'ratio',roughness:'ratio'},{color:'#3974dd',metalness:.3,roughness:.4},'Color sRGB #rrggbb.','Palette')
command('body.set','Cuerpo rígido',{...ref,mode:'dynamic|fixed|kinematic|off',mass:'size',shape:'box|ball|hull',bounce:'ratio',friction:'ratio'},{mode:'dynamic',mass:1},'Masa en kg.','Cuboid')
command('joint.create','Crear articulación',{...joint,b:'!text',name:'text'},{type:'revolute',b:'Cubo',axis:'Z'},'a y b identifican cuerpos. Usa world para el mundo.','Waypoints')
command('joint.set','Editar articulación',{...ref,...joint},{drive:true,target:30},'Anclajes en coordenadas locales.','Waypoints')
command('simulation.settings','Gravedad y suelo',{gravity:'pos',ground:'bool'},{gravity:9.81,ground:true},'Gravedad en unidades de escena/s².','Globe2')
command('simulation.start','Simular',{free:'bool'},{},'Por defecto controla ejes. free=true usa física libre.','Play')
command('simulation.stop','Detener simulación',{keep:'bool'},{keep:false},'keep=true aplica la pose del robot.','Square')
command('robot.info','Ejes del robot',{}, {},'Requiere simulación.','Bot')
command('robot.axis','Mover eje',{index:'!int',value:'!num',seconds:'seconds'},{index:1,value:35,seconds:1},'Índice desde 1. Grados o unidades de escena.','Rotate3D')
command('robot.ik','Cinemática inversa',{position:'!vec',seconds:'seconds'},{position:[1,0,1.3],seconds:1},'Posición mundial del efector. Devuelve residual en mm.','Move3D')
command('robot.tool','Elegir efector',{id:'text',offset:'vec'},{offset:[0,0,0]},'id del cuerpo extremo. Desplazamiento local.','Crosshair')
command('robot.reset','Reiniciar ejes',{}, {},'','RotateCcw')
command('light.create','Añadir luz',{type:'!point|spot|area|sun|dome|disk|tube',name:'text',...pt,...light},{type:'area',position:[2,-2,3],aim:[0,0,1],intensity:12},'Posición y objetivo globales.','Sun')
command('light.set','Ajustar luz',{...ref,...light},{intensity:5,color:'#ffdbaf',exposure:0},'Para moverla usa object.transform.','Lightbulb')
command('light.studio','Iluminación del visor',{preset:'studio|soft|warm|contrast|scene|plant',key:'pos',fill:'pos',rim:'pos',environment:'pos',ceiling:'pos',ceilingK:'kelvin',ev:'ev',rotation:'num',shadows:'bool',background:'color',gradient:'bool',helpers:'bool'},{preset:'soft'},'scene apaga las luces de apoyo. ev es exposición global. En fábrica, ceiling ajusta luminarias de 0 a 3 y ceilingK de 2700 a 6500 K.','Sun')
command('light.map','Elegir HDRI',ref,{},'Abre el selector local para una luz de entorno.','Image')
command('timeline.set','Línea de tiempo',{frame:'num',end:'int',fps:'int',loop:'bool',playing:'bool',key:'bool',id:'text'},{frame:24},'key inserta o quita una clave.','DiamondPlus')
command('render.live','Rayos en tiempo real',{enabled:'!bool'},{enabled:true},'Reflejos y contacto en espacio de pantalla con resolución adaptativa. Requiere WebGL 2.','ScanLine')
command('render.start','Renderizar',{engine:'cpu|gpu',width:'int',quality:'draft|normal|fine'},{engine:'cpu',width:640,quality:'normal'},'CPU de 240 a 1920 px. GPU hasta 1280 px con límite por calidad. Para PNG usa ui.action savetrace y después exittrace.','Eclipse')
command('camera.set','Cámara',{...pt,target:'vec',id:'text',projection:'perspective|ortho'},{position:[4,-4,3],target:[0,0,1]},'Usa id para una cámara de escena.','Video')
command('catalog.categories','Categorías SimReady',{category:'text'}, {},'Enumera las subcategorías de NVIDIA. Sin category devuelve las raíces.','Folders')
command('catalog.search','Buscar en SimReady',{query:'text',category:'text',page:'int'},{query:'Brazo'},'Página desde 1. Usa el id obtenido de catalog.categories como category.','Search')
command('catalog.add','Insertar SimReady',{index:'!int',position:'vec'},{index:1},'Índice devuelto por la última búsqueda desde 1.','Boxes')
command('ui.action','Acción del editor',{action:'!'+choices},{action:'home'},'Los selectores de archivo requieren intervención local.','MousePointer2')
command('ui.tree','Árbol de escena',{query:'text',id:'text',expand:'bool'},{query:''},'','ListTree')
command('workflow.get','Leer flujo',{}, {},'Formato Axis Flow v1. Un nodo termina al no tener next.','Workflow')
command('workflow.set','Cargar flujo',{graph:'!graph'},{graph:template},'graph={version:1,name,start,nodes:[{id,command,params,next?,otherwise?,x?,y?,as?}]}. Variables con $nombre.campo. flow.repeat usa next para el cuerpo que debe volver a su id y otherwise para salir. No anidar workflow.*.','Workflow')
for(const [k,n] of Object.entries({open:'Abrir editor',run:'Ejecutar flujo',step:'Paso a paso',stop:'Parar flujo',save:'Descargar flujo',load:'Elegir archivo de flujo'}))command('workflow.'+k,n,{}, {},'','Workflow')
command('flow.wait','Esperar',{seconds:'!seconds'},{seconds:1},'Espera sin bloquear el visor.','Timer')
command('flow.set','Asignar variable',{name:'!text',value:'!any'},{name:'angulo',value:15},'Solo dentro del flujo.','Variable')
command('flow.add','Sumar a variable',{name:'!text',value:'!num'},{name:'angulo',value:10},'Solo dentro del flujo.','Plus')
command('flow.if','Condición',{left:'!any',operator:'!eq|ne|lt|gt|le|ge',right:'!any'},{left:'$angulo',operator:'lt',right:60},'next si se cumple, otherwise en otro caso.','GitBranch')
command('flow.repeat','Repetir',{count:'!int'},{count:3},'Conecta la última caja del bucle de vuelta a esta. La segunda salida termina el bucle.','Repeat2')
export const isControl=name=>name.startsWith('flow.')&&name!=='flow.wait'
export const identifier=s=>typeof s==='string'&&/^[a-zA-Z_][\w-]{0,62}$/.test(s)&&!Object.hasOwn(Object.prototype,s)&&s!=='prototype'
const list=(x,fn)=>Array.isArray(x)&&x.length<=50000&&x.every(fn)
const types={ids:x=>list(x,types.int),points:x=>list(x,types.vec),triangles:x=>list(x,t=>Array.isArray(t)&&t.length===3&&t.every(types.int)),text:x=>typeof x==='string',num:x=>Number.isFinite(x)&&Math.abs(x)<=1e10,int:x=>Number.isSafeInteger(x)&&x>=0&&x<=1e6,vec:x=>Array.isArray(x)&&x.length===3&&x.every(types.num),bool:x=>typeof x==='boolean',color:x=>/^#[\da-f]{6}$/i.test(x),any:x=>x!==undefined,graph:x=>x&&typeof x==='object',pos:x=>types.num(x)&&x>=0,size:x=>types.num(x)&&x>0,ratio:x=>types.pos(x)&&x<=1,seconds:x=>types.pos(x)&&x<=120,kelvin:x=>types.num(x)&&x>=1000&&x<=10000,angle:x=>types.pos(x)&&x<=90,ev:x=>types.num(x)&&Math.abs(x)<=20}
export function check(name,p,vars=false){
 if(!Object.hasOwn(catalog,name))throw Error('Comando desconocido · '+name)
 if(!p||typeof p!=='object'||Array.isArray(p))throw Error('Usa un objeto JSON.')
 if(name==='light.studio')if(p.ceiling>3||p.ceilingK<2700||p.ceilingK>6500)throw Error('Luminarias de 0 a 3 y temperatura de 2700 a 6500 K.')
 const fields=catalog[name].fields
 for(const k of Object.keys(p))if(!Object.hasOwn(fields,k))throw Error('Parámetro desconocido · '+k)
 for(const [k,f] of Object.entries(fields)){
  const x=p[k],type=f.replace(/^!/,'')
  if(x===undefined&&!f.startsWith('!'))continue
  if(vars&&(typeof x==='string'&&x.startsWith('$')||type==='vec'&&Array.isArray(x)&&x.some(s=>typeof s==='string'&&s.startsWith('$'))))continue
  if(!(type.includes('|')?type.split('|').includes(x):types[type](x)))throw Error(name+' · '+k+' requiere '+type)
 }
}
export async function interpolate(seconds,apply,signal){
 const t=performance.now(),duration=seconds*1000||0
 for(;;){
  if(signal?.aborted)throw Error('Ejecución detenida.')
  const u=duration?Math.min(1,(performance.now()-t)/duration):1
  apply(u*u*(3-2*u))
  if(u===1)return
  await new Promise(r=>setTimeout(r,16))
 }
}
