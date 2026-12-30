import {catalog,check,identifier,isControl} from '../../copilot/commands.js'
import {parseST,createST} from './structured-text.js'
export function normalize(input){
 if(input?.version!==1||!Array.isArray(input.nodes)||input.nodes.length>150||typeof input.name!=='string')throw Error('Se requiere un flujo Axis v1 con nombre y hasta 150 nodos.')
 const ids=new Set()
 const nodes=input.nodes.map((n,i)=>{
  if(!identifier(n?.id)||ids.has(n.id))throw Error('Identificador de nodo inválido o duplicado.')
  ids.add(n.id)
  if(!Object.hasOwn(catalog,n.command)||n.command.startsWith('workflow.'))throw Error('Nodo no admitido · '+n.command)
  if(n.as&&!identifier(n.as))throw Error('Variable de salida inválida.')
  const xy=(x,v)=>Number.isFinite(x)?Math.max(-20000,Math.min(20000,x)):v
  const p=n.params??{};check(n.command,p,true)
  if(n.command==='flow.st'){
   parseST(p.code)
   if(p.inputs!=null&&(Array.isArray(p.inputs)||typeof p.inputs!=='object'))throw Error('Las entradas ST deben ser un objeto JSON.')
  }
  const out={id:n.id,command:n.command,params:structuredClone(p),x:xy(n.x,24+(i%3)*212),y:xy(n.y,24+Math.floor(i/3)*110)}
  for(const k of ['as','next','otherwise'])if(n[k])out[k]=n[k]
  if(typeof n.label==='string'&&n.label.trim())out.label=n.label.trim().slice(0,54)
  return out
 })
 const start=input.start||nodes[0]?.id||''
 if(start&&!ids.has(start))throw Error('El nodo inicial no existe.')
 for(const n of nodes)for(const k of ['next','otherwise'])if(n[k]&&!ids.has(n[k]))throw Error('Enlace roto en '+n.id)
 return {version:1,name:input.name.slice(0,100),start,nodes}
}
function resolve(value,vars){
 if(Array.isArray(value))return value.map(x=>resolve(x,vars))
 if(typeof value!=='string'||!value.startsWith('$'))return value
 if(value.startsWith('$$'))return value.slice(1)
 let v=vars
 for(const part of value.slice(1).split('.')){
  if(!identifier(part)&&!/^\d+$/.test(part)||v==null||!Object.hasOwn(v,part))throw Error('Variable desconocida · '+value)
  v=v[part]
 }
 return v
}
export class Flow {
 constructor(graph,execute){
  this.graph=normalize(graph);this.execute=execute;this.id=this.graph.start
  this.vars=Object.create(null);this.repeat=new Map();this.steps=0
  // A Flow owns each node's memory. Graph copies and new runs start fresh.
  this.st=new Map()
  this.abort=new AbortController()
  if(!this.id)throw Error('Añade al menos un nodo.')
 }
 stop(){this.abort.abort();this.st.clear()}
 async step(){
  const signal=this.abort.signal
  if(signal.aborted)throw Error('Detenido.')
  if(++this.steps>1000)throw Error('Límite de 1 000 pasos. Revisa las conexiones.')
  const n=this.graph.nodes.find(x=>x.id===this.id)
  if(!n)return
  const p=Object.fromEntries(Object.entries(n.params).map(([k,v])=>[k,
   ['flow.st','model.step','model.reset'].includes(n.command)&&k==='inputs'&&v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([name,value])=>[name,resolve(value,this.vars)])):resolve(v,this.vars)]))
  check(n.command,p)
  let next=n.next,result
  if(isControl(n.command)){
   if(n.command==='flow.st'){
    if(!this.st.has(n.id))this.st.set(n.id,createST(p.code))
    result=this.st.get(n.id).scan(p.inputs,p.dtMs)
   }else if(n.command==='flow.monitor'){
    const start=performance.now()
    do{
     const state=await this.execute('scene.info',{},signal)
     if(!state.contacts)throw Error('Inicia la simulación con contactos físicos.')
     const elapsed=(performance.now()-start)/1000
     result={hits:state.contacts.driven,elapsed,frame:state.frame}
     if(result.hits>0||elapsed>=p.seconds||!(state.simulating||state.playbackPhysics))break
     await this.execute('flow.wait',{seconds:.08},signal)
    }while(!signal.aborted)
   }else if(n.command==='flow.if'){
    const {left:a,operator:op,right:b}=p
    result=({eq:a===b,ne:a!==b,lt:a<b,gt:a>b,le:a<=b,ge:a>=b})[op]
    if(!result)next=n.otherwise
   }else if(n.command==='flow.repeat'){
    const i=this.repeat.get(n.id)||0
    if(i<p.count){this.repeat.set(n.id,i+1);result=i+1}
    else{this.repeat.delete(n.id);next=n.otherwise;result=i}
   }else{
    if(!identifier(p.name))throw Error('Nombre de variable inválido.')
    result=p.value
    if(n.command==='flow.add'){const x=this.vars[p.name]??0;if(!Number.isFinite(x))throw Error('Se requiere una variable numérica.');result+=x}
    this.vars[p.name]=result
   }
  }else result=await this.execute(n.command,p,signal)
  if(signal.aborted)throw Error('Detenido.')
  if(n.as)this.vars[n.as]=result
  this.id=next||''
  return result
 }
}
