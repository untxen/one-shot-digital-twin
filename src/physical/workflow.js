import {catalog} from '../copilot/commands.js'
import {normalize} from '../automation/flows/flow-engine.js'
import {mm} from './perception.js'
import {examples,mode,shapes,mixed,maxParts,promptLimit,translatedPrompt,staticSite,defaultEngine} from './mode.js'
import {en,t} from './language.js'

// Extend the existing Easy Twin catalog only for the robot workspace.
// The exact same Flow runner resolves $foto and $vision before execution.
const defaults=examples[0][1]
const entries={
 'robot.ik':[t('Mover robot','Move robot'),'Move3d','#85b5ff',{position:[.345,0,.32],seconds:1.2}],
 'camera.capture':[t('Tomar foto','Take photo'),'Camera','#67ded2',{}],
 'copilot.vision':['Copilot','Sparkles','#c8a4ff',{photo:'$foto.handle',prompt:defaults,engine:defaultEngine,model:''},
   {photo:'!text',prompt:'!text',engine:'!codex|nvidia|remote|local',model:'!text'}],
 'motion.plan':[t('Calcular agarre','Plan motion'),'Route','#f3d16a',{selection:'$vision',item:1,approach:.17},
   {selection:'!graph',item:'!int',approach:'!size'}],
 'gripper.pick':[t('Coger pieza','Pick part'),'Grab','#ffb56d',{plan:'$plan',height:.18},
   {plan:'!graph',height:'!size'}],
 'gripper.place':[t('Depositar','Place part'),'PackageOpen','#a9dc78',{slot:0},{slot:'!int'}],
 'flow.wait':[t('Esperar','Wait'),'Timer','#9caac0',{seconds:1}]
}
export const commands=Object.keys(entries)
for(const [key,[title,icon,color,sample,fields]] of Object.entries(entries)){
 if(fields)catalog[key]={title,fields,sample,icon,note:''}
}
export const info=key=>entries[key]
export const newNode=key=>({command:key,params:structuredClone(entries[key][3])})
export const initial=()=>commands.slice(0,6).map(newNode)
export function subtitle({command:k,params:p}){
 if(k==='robot.ik')return p.position.map(mm).join(', ')+' mm'
 if(k==='camera.capture')return 'D405 · 640 × 480'
 if(k==='motion.plan')return t('Resultado ','Result ')+p.item+' · '+mm(p.approach)+' mm'
 if(k==='copilot.vision')return p.engine==='nvidia'?'NVIDIA':p.engine==='remote'?t('Otro servidor','Other server'):p.engine==='codex'?t('Codex · Visión','Codex · Vision'):t('Visión local','Local vision')
 if(k==='gripper.pick')return t('Elevar ','Lift to ')+mm(p.height)+' mm'
 if(k==='gripper.place')return p.slot?t('Hueco ','Slot ')+p.slot:t('Bandeja · Auto','Tray · Auto')
 return p.seconds+' s'
}
const num=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b
export function graph(nodes){
 if(!Array.isArray(nodes)||!nodes.length||nodes.length>24)throw Error(t('Elige entre 1 y 24 nodos.','Choose between 1 and 24 nodes.'))
 const list=nodes.map(({command,params:p},i)=>{
  if(!commands.includes(command)||!p||typeof p!=='object')throw Error(t('Nodo desconocido.','Unknown node.'))
  const base=entries[command][3]
  if(Object.keys(p).length!==Object.keys(base).length||Object.keys(base).some(k=>!Object.hasOwn(p,k)))throw Error(t('Parámetros incorrectos.','Invalid parameters.'))
  let as,ok=true
  if(command==='camera.capture')as='foto'
  if(command==='robot.ik')ok=Array.isArray(p.position)&&p.position.length===3&&
   num(p.position[0],.31,.5)&&num(p.position[1],-.2,.2)&&num(p.position[2],.16,.39)&&num(p.seconds,.2,8)
  if(command==='copilot.vision'){
   as='vision'
   if(staticSite&&p.engine!=='local')throw Error(t('Abre este flujo en el servidor local de Easy Twin para usar modelos de IA.','Open this workflow on your local Easy Twin server to use AI models.'))
   if(typeof p.prompt==='string'&&p.prompt.length>promptLimit)
    throw Error(t('El prompt admite hasta '+promptLimit+' caracteres.','The prompt can contain up to '+promptLimit+' characters.'))
   ok=p.photo==='$foto.handle'&&typeof p.prompt==='string'&&p.prompt.trim()&&!p.prompt.startsWith('$')&&['local','codex','nvidia','remote'].includes(p.engine)&&typeof p.model==='string'&&/^[a-zA-Z0-9._:/@+-]{0,150}$/.test(p.model)
  }
  if(command==='motion.plan'){
   as='plan'
   ok=p.selection==='$vision'&&num(p.item,1,maxParts)&&Number.isInteger(p.item)&&num(p.approach,.1,.24)
  }
  if(command==='gripper.pick')ok=p.plan==='$plan'&&num(p.height,.12,.25)
  if(command==='gripper.place')ok=num(p.slot,0,3)&&Number.isInteger(p.slot)
  if(command==='flow.wait')ok=num(p.seconds,.1,15)
  if(!ok)throw Error(t('Revisa los valores del nodo ','Check the settings for node ')+(i+1)+' · '+entries[command][0])
  return {id:'n'+(i+1),command,params:p,as,next:i<nodes.length-1?'n'+(i+2):'',x:24+212*i,y:30}
 })
 const name=mixed?t('Recogida en caja mixta','Mixed bin picking'):t('Recogida por '+mode,shapes?'Pick by shape':'Pick by color')
 return {...normalize({version:1,name,start:'n1',nodes:list}),demo:mode}
}
export function imported(value){
 if(value?.demo&&value.demo!==mode){
  const demo=value.demo==='mezcla'?t('Mezcla 50','Mixed 50'):value.demo==='formas'?t('Por forma','By shape'):value.demo==='color'?t('Por color','By color'):''
  if(!demo)throw Error(t('Demo desconocida.','Unknown demo.'))
  throw Error(t('Abre «'+demo+'» para cargar este flujo.','Open “'+demo+'” to load this workflow.'))
 }
 let flow
 try{flow=normalize(value)}catch(e){
  if(!en)throw e
  throw Error('Invalid Axis v1 workflow. Check the node IDs, settings and connections.')
 }
 const list=[]
 let id=flow.start
 while(id){
  const node=flow.nodes.find(n=>n.id===id)
  if(!node||list.includes(node)||node.otherwise)throw Error(t('Este editor admite secuencias lineales.','This editor supports linear sequences only.'))
  list.push(node);id=node.next
 }
 if(list.length!==flow.nodes.length)throw Error(t('Hay nodos sin conectar.','Some nodes are disconnected.'))
 // Migrate the first release of the five-step example to an explicit plan.
 for(let i=0;i<list.length;i++){
  const n=list[i]
  if(n.command==='copilot.vision')n.params.model??=''
  if(n.command==='gripper.pick'&&n.params.selection==='$vision'){
   const plan=newNode('motion.plan')
   plan.params.item=n.params.item;plan.as='plan'
   list.splice(i++,0,plan)
   n.params={plan:'$plan',height:n.params.height}
  }
 }
 const clean=graph(list)
 if(clean.nodes.some((n,i)=>n.as!==list[i].as))throw Error(t('El flujo debe guardar las salidas foto y vision.','The workflow must save its outputs as foto and vision.'))
 return clean.nodes.map(({command,params})=>{
  if(command==='copilot.vision')params.prompt=translatedPrompt(params.prompt)
  return {command,params}
 })
}
export function checkSequence(nodes){
 let photo=false,vision=false,held=false,planned=false
 for(const {command:k} of nodes){
  if(k==='camera.capture'){photo=true;vision=false}
  if(['camera.capture','copilot.vision','robot.ik'].includes(k))planned=false
  if(k==='copilot.vision'){
   if(!photo)throw Error(t('Añade «Tomar foto» antes de Copilot.','Add “Take photo” before Copilot.'))
   vision=true
  }
  if(k==='robot.ik'&&held)throw Error(t('Deposita la pieza antes del siguiente movimiento.','Place the part before moving the robot again.'))
  if(k==='motion.plan'){
   planned=true
   if(held||!vision)throw Error(t('Para coger una pieza hace falta una nueva foto analizada por Copilot.','Have Copilot analyze a new photo before picking a part.'))
  }
  if(k==='gripper.pick'){
   if(!planned)throw Error(t('Añade «Calcular agarre» antes de recoger.','Add “Plan motion” before picking a part.'))
   held=true;planned=photo=vision=false
  }
  if(k==='gripper.place'){
   if(!held)throw Error(t('Añade «Coger pieza» antes de depositar.','Add “Pick part” before “Place part”.'))
   held=photo=vision=false
  }
 }
}
