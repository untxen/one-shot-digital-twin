// A small expression language shared by interactive integration and FMI 2
// source export. No script evaluation, object access or arbitrary function calls.
const functions={
 sin:[1,Math.sin],cos:[1,Math.cos],exp:[1,Math.exp],sqrt:[1,Math.sqrt],
 abs:[1,Math.abs,'fabs'],min:[2,Math.min,'fmin'],max:[2,Math.max,'fmax'],pow:[2,Math.pow]
}
const ops={
 '+':[1,(a,b)=>a+b],'-':[1,(a,b)=>a-b],'*':[2,(a,b)=>a*b],'/':[2,(a,b)=>a/b],'^':[4,Math.pow]
}
function parse(text,names){
 if(!text||text.length>384)throw Error('Indica una expresión de hasta 384 caracteres.')
 const rx=/\s*(\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|[A-Za-z_]\w*|[-+*/^(),])/y
 const tokens=[],inputs=new Set()
 let i=0
 while(i<text.length){
  const m=rx.exec(text)
  if(!m)throw Error('Símbolo no admitido en posición '+(i+1))
  tokens.push(m[1]);i=rx.lastIndex
 }
 if(tokens.length>120)throw Error('Simplifica la expresión.')
 let k=0
 function need(s){if(tokens[k++]!==s)throw Error('Falta '+s)}
 function literal(v){
  if(!Number.isFinite(v))throw Error('Número fuera de rango.')
  return {run:()=>v,c:v.toExponential(16)}
 }
 function atom(){
  const s=tokens[k++]
  if(!s)throw Error('Falta un operando.')
  if(s==='('){const a=expression();need(')');return a}
  if(s==='-'||s==='+'){
   const a=expression(3)
   return s==='+'?a:{run:(v,t)=>-a.run(v,t),c:'(-'+a.c+')'}
  }
  if(s==='pi')return literal(Math.PI)
  if(s==='t')return {run:(v,t)=>t,c:'t'}
  if(/^[\d.]/.test(s))return literal(Number(s))
  if(Object.hasOwn(functions,s)){
   const [count,fn,c=s]=functions[s]
   need('(')
   const a=expression()
   if(count===1){need(')');return {run:(v,t)=>fn(a.run(v,t)),c:c+'('+a.c+')'}}
   need(',');const b=expression();need(')')
   return {run:(v,t)=>fn(a.run(v,t),b.run(v,t)),c:c+'('+a.c+','+b.c+')'}
  }
  if(!names.has(s))throw Error('Nombre desconocido · '+s)
  inputs.add(s)
  const index=names.get(s)
  return {run:v=>v[index],c:'v['+index+']'}
 }
 function expression(min=0){
  let a=atom()
  while(Object.hasOwn(ops,tokens[k])&&ops[tokens[k]][0]>=min){
   const op=tokens[k++],left=a,[p,fn]=ops[op],right=expression(op==='^'?p:p+1)
   a={run:(v,t)=>fn(left.run(v,t),right.run(v,t)),c:op==='^'?'pow('+left.c+','+right.c+')':'('+left.c+' '+op+' '+right.c+')'}
  }
  return a
 }
 const result=expression()
 if(k!==tokens.length)throw Error('Se esperaba un operador antes de '+tokens[k])
 return {...result,inputs}
}
export const numeric=(n,name)=>{
 if(!Number.isFinite(n)||Math.abs(n)>1e100)throw Error(name+' fuera de rango. Revisa las ecuaciones y el paso.')
 return n
}

// A diagram is an editable view of the same signal graph as the formula
// table. Compile once to the bounded expressions also consumed by the FMU.
const param=(label,value)=>({label,default:value})
const one=['Entrada'],pair=['A','B']
const start=param('Inicial',0),cutoff=param('Corte (Hz)',.5),expr=param('Expresión','0')
export const blockTypes={
 input:{label:'Entrada',inputs:[],params:{start:param('Inicial',1)}},
 parameter:{label:'Parámetro',inputs:[],params:{start:param('Valor',1)}},
 sine:{label:'Seno',inputs:[],params:{amplitude:param('Amplitud',1),frequency:param('Frecuencia (Hz)',1),offset:param('Offset',0)}},
 gain:{label:'Ganancia',inputs:one,params:{gain:param('Ganancia',1)}},
 sum:{label:'Suma',inputs:pair,params:{}},
 subtract:{label:'Resta',inputs:pair,params:{}},
 product:{label:'Producto',inputs:pair,params:{}},
 divide:{label:'División',inputs:['Numerador','Denominador'],params:{}},
 integrator:{label:'Integrador',inputs:one,params:{start}},
 lowpass:{label:'Paso bajo',inputs:one,params:{cutoff,start}},
 highpass:{label:'Paso alto',inputs:one,params:{cutoff,start:param('Memoria inicial',0)}},
 limit:{label:'Límite',inputs:one,params:{min:param('Mínimo',0),max:param('Máximo',1)}},
 output:{label:'Salida',inputs:one,params:{}},
 formula:{label:'Fórmula',inputs:[],params:{expr}},
 derivative:{label:'Derivada',inputs:[],params:{start,expr}}
}

// The editor may call these with an incomplete expression. Consume decimal
// exponents as part of the number so 1e-3 never creates an input named e.
const token=/(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?|[A-Za-z_]\w*/g
const isFormula=n=>n.type==='formula'||n.type==='derivative'
const variable=s=>typeof s==='string'&&/^[A-Za-z_]\w{0,47}$/.test(s)&&
 !['t','pi','prototype'].includes(s)&&!Object.hasOwn(functions,s)&&!Object.hasOwn(Object.prototype,s)
export function getBlockInputs(node){
 if(!node||!Object.hasOwn(blockTypes,node.type))return []
 if(!isFormula(node))return [...blockTypes[node.type].inputs]
 const refs=new Set()
 for(const s of String(node.expr??'').match(token)||[]){
  if(variable(s)&&!(node.type==='derivative'&&s===node.name))refs.add(s)
 }
 return [...refs]
}
export function renameBlockReference(expression,from,to){
 return String(expression??'').replace(token,s=>s===from&&variable(from)?to:s)
}

function cleanNode(spec,index,step){
 const {id,type,name}=spec||{}
 if(typeof id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(id)||id==='prototype'||Object.hasOwn(Object.prototype,id))
  throw Error('Identificador de bloque no válido · '+(index+1))
 if(typeof type!=='string'||!Object.hasOwn(blockTypes,type))throw Error('Tipo de bloque desconocido · '+id)
 if(!variable(name))throw Error('Nombre de variable no válido · '+id)
 const {x=30+230*(index%3),y=32+156*Math.floor(index/3),unit=''}=spec
 if(![x,y].every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6))throw Error('Posición no válida · '+name)
 if(typeof unit!=='string')throw Error('Unidad no válida · '+name)
 const node={id,type,name,unit:unit.trim(),x,y}
 for(const [key,p] of Object.entries(blockTypes[type].params)){
  const value=spec[key]===undefined?p.default:spec[key]
  if(key==='expr'){
   if(typeof value!=='string'||!value.trim()||value.length>384)throw Error('Revisa la expresión · '+name)
   node.expr=value.trim()
  }else node[key]=numeric(value,name+' · '+p.label)
 }
 // Preserve a legacy formula's (normally unused) initial value on round trip.
 if(type==='formula'&&spec.start!==undefined)node.start=numeric(spec.start,name)
 if(type==='limit'&&node.min>node.max)throw Error('El mínimo supera al máximo · '+name)
 if(type==='sine'&&node.frequency<0)throw Error('Frecuencia negativa · '+name)
 if(type==='lowpass'||type==='highpass'){
  if(node.cutoff<=0)throw Error('El corte debe ser positivo · '+name)
  // Stability interval of classical RK4 on the negative real axis.
  if(2*Math.PI*node.cutoff*step>=2.785293563405282)
   throw Error('Reduce el paso o la frecuencia de corte para estabilizar el filtro · '+name)
 }
 return node
}

function diagram(raw,step){
 if(!Array.isArray(raw?.nodes)||!raw.nodes.length||raw.nodes.length>48||
  !Array.isArray(raw.edges)||raw.edges.length>48*48)throw Error('Se requiere un diagrama de 1 a 48 bloques con conexiones.')
 const names=new Set(),byId=new Map(),nodes=[],edges=[]
 for(const spec of raw.nodes){
  const node=cleanNode(spec,nodes.length,step)
  if(byId.has(node.id))throw Error('Identificador de bloque repetido · '+node.id)
  if(names.has(node.name))throw Error('Variable repetida · '+node.name)
  const ports=getBlockInputs(node)
  byId.set(node.id,{node,ports,values:Array(ports.length).fill(null)})
  names.add(node.name);nodes.push(node)
 }
 for(const edge of raw.edges){
  const {from,to,port}=edge||{},source=byId.get(from)?.node,target=byId.get(to)
  if(!source||!target)throw Error('Una conexión apunta a un bloque inexistente.')
  if(source.type==='output')throw Error('Una salida final no puede alimentar otro bloque · '+source.name)
  if(!Number.isInteger(port)||port<0||port>=target.ports.length)throw Error('Puerto no válido · '+target.node.name)
  if(target.values[port]!==null)throw Error('Entrada ya conectada · '+target.node.name+' · '+target.ports[port])
  if(isFormula(target.node)&&target.ports[port]!==source.name)
   throw Error(target.node.name+' · La expresión requiere una conexión desde '+target.ports[port])
  target.values[port]=source.name
  edges.push({from,to,port})
 }
 const memory=[]
 const variables=nodes.map(n=>{
  const {type,name,unit}=n,{ports,values}=byId.get(n.id)
  const missing=values.indexOf(null)
  if(missing!==-1)throw Error('Falta conectar · '+name+' · '+ports[missing])
  const [a,b]=values
  const output=expr=>({name,unit,role:'output',start:type==='formula'?n.start??0:0,expr})
  const state=expr=>({name,unit,role:'state',start:n.start,expr})
  switch(type){
   case 'input':case 'parameter':return {name,unit,role:type,start:n.start,expr:''}
   case 'sine':return output(n.offset+' + '+n.amplitude+' * sin(2 * pi * '+n.frequency+' * t)')
   case 'gain':return output(n.gain+' * '+a)
   case 'sum':return output(a+' + '+b)
   case 'subtract':return output(a+' - '+b)
   case 'product':return output(a+' * '+b)
   case 'divide':return output(a+' / '+b)
   case 'limit':return output('min('+n.max+', max('+n.min+', '+a+'))')
   case 'integrator':return state(a)
   case 'lowpass':return state('2 * pi * '+n.cutoff+' * ('+a+' - '+name+')')
   case 'highpass':{
    // y = u - z, where z is the low-pass memory. The direct u path must
    // remain visible to the algebraic loop checker, unlike an integrator.
    const base='_mem_'+name.slice(0,39)
    let aux=base
    for(let i=1;names.has(aux);i++)aux=base+'_'+i
    names.add(aux)
    memory.push({...state('2 * pi * '+n.cutoff+' * ('+a+' - '+aux+')'),name:aux})
    return output(a+' - '+aux)
   }
   case 'output':return output(a)
   case 'formula':return output(n.expr)
   case 'derivative':return state(n.expr)
  }
 })
 return {blocks:{nodes,edges},variables:[...variables,...memory]}
}

export function compileGraph(raw){
 if(raw?.version!==1)throw Error('Se requiere un modelo versión 1.')
 const name=String(raw.name||'').trim(),step=raw.step
 if(!name||name.length>90||/[\0-\x1f]/.test(name))throw Error('Indica el nombre del modelo.')
 if(!Number.isFinite(step)||step<.0001||step>1)throw Error('Paso admitido de 0,0001 a 1 s.')
 const source=raw.blocks===undefined?raw:diagram(raw.blocks,step)
 if(!Array.isArray(source.variables)||!source.variables.length||source.variables.length>48)
  throw Error('Se requieren de 1 a 48 variables, incluidas las memorias de los filtros.')
 const names=new Map()
 const variables=Array.from(source.variables,(spec,i)=>{
  const {name,role}=spec||{}
  if(!variable(name))throw Error('Identificador no válido · '+String(name).slice(0,32))
  if(names.has(name))throw Error('Variable repetida · '+name)
  if(!['input','output','parameter','state'].includes(role))throw Error('Tipo de variable desconocido.')
  names.set(name,i)
  const unit=String(spec.unit||'').trim()
  if(unit.length>28||/[<>"'&\x00-\x1f]/.test(unit))throw Error('Unidad no válida · '+name)
  return {name,role,unit,start:numeric(spec.start??0,name),expr:role==='output'||role==='state'?String(spec.expr||'').trim():''}
 })
 const model={version:1,name,step,variables}
 if(source.blocks){
  model.blocks=source.blocks
  // Match the FMU reader's bounded resources/easytwin.json metadata entry.
  // A dense graph with very long IDs can exceed it even with 48 signals.
  if(new TextEncoder().encode(JSON.stringify(model)).length>128*1024)
   throw Error('El diagrama supera los 128 KiB admitidos por la FMU. Acorta los identificadores o simplifica las conexiones.')
 }
 const state=[],output=[],eq=new Map(),order=[],pending=new Set()
 for(const [i,s] of variables.entries()){
  if(s.role==='state')state.push(i)
  if(s.role==='output'||s.role==='state'){
   try{eq.set(s.name,parse(s.expr,names))}catch(e){throw Error(s.name+' · '+e.message)}
  }
 }
 function visit(n){
  const i=names.get(n)
  if(variables[i].role!=='output'||order.includes(n))return
  if(pending.has(n))throw Error('Lazo algebraico · '+[...pending,n].join(' → '))
  pending.add(n)
  for(const other of eq.get(n).inputs)visit(other)
  pending.delete(n);order.push(n);output.push(i)
 }
 variables.forEach(v=>visit(v.name))
 return {model,state,output,eq,order,names}
}

export function compileBlocks(blocks,step){
 const {model,eq,output}=compileGraph({version:1,name:'Diagrama',step,blocks})
 // Check the initial algebraic values even when called outside the runtime.
 const initial=Float64Array.from(model.variables,v=>v.start)
 for(const i of output){
  const name=model.variables[i].name
  initial[i]=numeric(eq.get(name).run(initial,0),name)
 }
 return {blocks:model.blocks,variables:model.variables}
}

// Preserve the table's variable order, state equations and original text.
// Derived signals remain usable by other blocks, unlike final output sinks.
export function toBlocks(raw){
 const {model}=compileGraph(raw)
 if(model.blocks)return model.blocks
 const ids=new Map(model.variables.map((v,i)=>[v.name,'n'+(i+1)]))
 const rows=[0,0,0],edges=[]
 const nodes=model.variables.map(({name,role,unit,start,expr})=>{
  const col=role==='state'?1:role==='output'?2:0
  const type=col===1?'derivative':col===2?'formula':role
  const id=ids.get(name)
  const node={id,type,name,unit,start,x:[30,260,500][col],y:32+156*rows[col]++}
  if(col)node.expr=expr
  getBlockInputs(node).forEach((ref,port)=>edges.push({from:ids.get(ref),to:id,port}))
  return node
 })
 return {nodes,edges}
}

const demo={
 nodes:[
  {id:'u',type:'input',name:'entrada',unit:'',x:30,y:110,start:1},
  {id:'lp',type:'lowpass',name:'paso_bajo',unit:'',x:260,y:32,cutoff:.5,start:0},
  {id:'hp',type:'highpass',name:'paso_alto',unit:'',x:260,y:188,cutoff:.5,start:0},
  {id:'out_lp',type:'output',name:'baja',unit:'',x:500,y:32},
  {id:'out_hp',type:'output',name:'alta',unit:'',x:500,y:188}
 ],
 edges:[
  {from:'u',to:'lp',port:0},{from:'u',to:'hp',port:0},
  {from:'lp',to:'out_lp',port:0},{from:'hp',to:'out_hp',port:0}
 ]
}
export const filterDemo={version:1,name:'Filtros de primer orden',step:.005,...compileBlocks(demo,.005)}
