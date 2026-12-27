import {catalog,check,identifier,isControl} from './commands.js'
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
  const out={id:n.id,command:n.command,params:structuredClone(p),x:xy(n.x,24+(i%3)*212),y:xy(n.y,24+Math.floor(i/3)*110)}
  for(const k of ['as','next','otherwise'])if(n[k])out[k]=n[k]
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
  this.abort=new AbortController()
  if(!this.id)throw Error('Añade al menos un nodo.')
 }
 stop(){this.abort.abort()}
 async step(){
  const signal=this.abort.signal
  if(signal.aborted)throw Error('Detenido.')
  if(++this.steps>1000)throw Error('Límite de 1 000 pasos. Revisa las conexiones.')
  const n=this.graph.nodes.find(x=>x.id===this.id)
  if(!n)return
  const p=Object.fromEntries(Object.entries(n.params).map(([k,v])=>[k,resolve(v,this.vars)]))
  check(n.command,p)
  let next=n.next,result
  if(isControl(n.command)){
   if(n.command==='flow.if'){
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
