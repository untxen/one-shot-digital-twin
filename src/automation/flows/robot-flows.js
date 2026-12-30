import {normalize} from './flow-engine.js'
import {pandaFlow,cameraFlow} from './physical-templates.js'
import {sanitizePath} from '../../robots/robot-path.js'
import r03 from '../../../examples/r03.axisflow.json' with {type:'json'}

export const tr=(es,en)=>globalThis.document?.documentElement?.lang==='en'?en:es
const controls=['flow.wait','flow.if','flow.repeat','flow.set','flow.add','flow.st']
const camera=['camera.capture','camera.analyze']
const commands={
 panda:['panda.observe','panda.capture','panda.analyze','panda.plan','panda.pick','panda.place','panda.tool'],
 r03:['r03.prepare','r03.capture','r03.analyze','r03.plan','r03.pick','r03.place','r03.cycle'],
 arm:['simulation.start','robot.axis',...camera,'robot.info','simulation.stop']
}

export function robotCommands({kind}){
 return [...new Set([...(commands[kind]??[]),'robot.path',...camera,...controls])]
}
export function capabilities({kind,axes}){
 if(kind==='panda')return tr('Cámara de muñeca · Visión local o Codex · Planificar, recoger y depositar',
  'Wrist camera · Local vision or Codex · Plan, pick and place')
 if(kind==='r03')return tr('Cámara RGB-D · Cosmos local · Movimiento con cuRobo · Ventosa',
  'RGB-D camera · Local Cosmos · cuRobo motion · Suction')
 return tr(axes.length+' ejes · Cámara de escena · Análisis de imagen sin agarre automático',
  axes.length+' axes · Scene camera · Image analysis without automatic grasping')
}

// Axis numbers in a robot-owned graph are local to the articulation. Global
// indices can change when a different robot is added, removed or duplicated.
export function axisSample({axes}){
 const a=axes[0]
 if(!a)throw Error(tr('El brazo no tiene ejes activos.','The arm has no active axes.'))
 const clamp=v=>Math.min(a.max,Math.max(a.min,v))
 const start=clamp(Number.isFinite(a.value)?a.value:0)
 const shift=Math.min(a.linear?.1:20,(a.max-a.min)/5)
 const goal=clamp(start+(start+shift<=a.max?shift:-shift))
 return {index:1,value:clamp(Number(goal.toFixed(5))),seconds:1.2}
}

export function robotTemplate(robot){
 if(robot.kind==='panda')return normalize(pandaFlow(robot.object.userData.pandaCell.mode))
 if(robot.kind==='r03')return normalize(r03)
 const [capture,analyze]=cameraFlow().nodes
 return normalize({version:1,name:tr('Inspección con IA','AI inspection'),nodes:[
  {id:'start',command:'simulation.start',params:{manual:true},x:0,y:0,next:'pose'},
  {id:'pose',command:'robot.axis',params:axisSample(robot),x:225,y:0,next:'photo'},
  {...capture,id:'photo',x:450,y:0,next:'vision'},
  {...analyze,id:'vision',x:450,y:138,next:'finish'},
  {id:'finish',command:'simulation.stop',params:{keep:false},x:225,y:138}
 ]})
}

function requirePath(robot){
 if(!sanitizePath(robot.object.userData.robotPath))
  throw Error(tr('Guarda una trayectoria en este robot antes de ejecutar el nodo.','Save a path on this robot before running the node.'))
}
export function pathTemplate(robot){
 requirePath(robot)
 return robotGraph(robot,{version:1,name:tr('Trayectoria del robot','Robot path'),nodes:[
  {id:'path',command:'robot.path',params:{factor:1},as:'motion',x:0,y:0}
 ]})
}
export function robotGraph(robot,input){
 const graph=normalize(input),allowed=robotCommands(robot)
 for(const {command,params} of graph.nodes){
  if(!allowed.includes(command))throw Error(tr('Acción incompatible con este robot','Unsupported action for this robot')+' · '+command)
  if(command==='simulation.start'&&(params.free||params.manual===false))
   throw Error(tr('Usa el control manual de ejes.','Use manual axis control.'))
  if(command==='robot.axis'&&Number.isInteger(params.index))axisAt(robot,params.index)
  if(command==='robot.path'&&Object.hasOwn(params,'id'))
   throw Error(tr('Quita id. Este flujo utiliza el robot vinculado.','Remove id. This workflow uses the linked robot.'))
 }
 return graph
}
function axisAt({axes},index){
 const axis=axes?.[index-1]
 if(!axis||!Number.isInteger(axis.index)||axis.index<1)
  throw Error(tr('Este robot no tiene el eje ','This robot has no axis ')+index)
 return axis
}

// Only this dispatcher converts saved indices into scene indices. Re-check
// the live mapping on every step, including steps following a manual pause.
export function robotExecutor(bound,{execute,robotFor,objects,selected,select}){
 const marker=bound.object
 let photo
 return async(command,params,signal)=>{
  signal?.throwIfAborted()
  const live=objects().get(marker.uuid)===marker&&robotFor(marker)
  if(live?.object!==marker||live.kind!==bound.kind)
   throw Error(tr('El robot ha cambiado. Abre otra vez su flujo.','The robot changed. Reopen its workflow.'))
  if(!robotCommands(live).includes(command))
   throw Error(tr('Acción incompatible con el robot','Unsupported robot action')+' · '+command)
  if(live.kind!=='arm'&&selected()!==marker){
   const current=robotFor()
   if(current&&current.object!==marker)
    throw Error(tr('Vuelve a seleccionar el robot del flujo.','Select the workflow robot again.'))
   select(marker)
  }
  if(command==='camera.analyze'){
   if(!photo||params.handle&&params.handle!==photo)
    throw Error(tr('Toma una foto en este flujo antes de analizarla.','Capture a photo in this workflow before analyzing it.'))
   params={...params,handle:photo}
  }
  if(command==='simulation.start')params={manual:true,free:false}
  if(command==='robot.path'){
   // UUIDs change after import and duplication. Bind at execution time only.
   requirePath(live)
   params={id:marker.uuid,factor:params.factor??1}
  }
  if(command==='robot.axis'){
   const axis=axisAt(live,params.index)
   if(params.value<axis.min||params.value>axis.max)
    throw Error(tr('Valor fuera de límites','Value outside limits')+' · '+axis.min+' … '+axis.max)
   params={...params,index:axis.index}
  }
  const result=await execute(command,params,signal)
  if(command==='camera.capture')photo=result.handle
  if(command==='robot.info'||command==='robot.axis'){
   const axes=live.axes.map(({index},i)=>{
    const axis=result.axes?.find(a=>a.index===index)
    if(!axis)throw Error(tr('Ejes de simulación desactualizados.','Simulation axes are out of date.'))
    return {...axis,index:i+1}
   })
   return {robot:live.label,axes}
  }
  return result
 }
}
