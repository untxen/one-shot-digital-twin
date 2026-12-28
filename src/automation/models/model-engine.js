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
const numeric=(n,name)=>{
 if(!Number.isFinite(n)||Math.abs(n)>1e100)throw Error(name+' fuera de rango. Revisa las ecuaciones y el paso.')
 return n
}
export function compileModel(raw){
 if(raw?.version!==1||!Array.isArray(raw.variables)||!raw.variables.length||raw.variables.length>48)
  throw Error('Se requiere un modelo versión 1 con 1 a 48 variables.')
 const name=String(raw.name||'').trim(),step=raw.step
 if(!name||name.length>90||/[\0-\x1f]/.test(name))throw Error('Indica el nombre del modelo.')
 if(!Number.isFinite(step)||step<.0001||step>1)throw Error('Paso admitido de 0,0001 a 1 s.')
 const names=new Map()
 const variables=raw.variables.map((spec,i)=>{
  const {name,role}=spec||{}
  if(typeof name!=='string'||!/^[A-Za-z_]\w{0,47}$/.test(name)||['t','pi','prototype'].includes(name)||Object.hasOwn(functions,name)||Object.hasOwn(Object.prototype,name))throw Error('Identificador no válido · '+String(name).slice(0,32))
  if(names.has(name))throw Error('Variable repetida · '+name)
  if(!['input','output','parameter','state'].includes(role))throw Error('Tipo de variable desconocido.')
  names.set(name,i)
  const unit=String(spec.unit||'').trim()
  if(unit.length>28||/[<>"'&\x00-\x1f]/.test(unit))throw Error('Unidad no válida · '+name)
  return {name,role,unit,start:numeric(spec.start??0,name),expr:role==='output'||role==='state'?String(spec.expr||'').trim():''}
 })
 const model={version:1,name,step,variables}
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
 const fn=variables.map(s=>eq.get(s.name)?.run)
 function evaluate(v,t,indices,dst){
  for(const i of indices)dst[i]=numeric(fn[i](v,t),variables[i].name)
 }
 const row=()=>new Float64Array(variables.length)
 const tmp=row(),k1=row(),k2=row(),k3=row(),k4=row()
 let values,time
 function read(){
  return {time,values:Object.fromEntries(variables.map((s,i)=>[s.name,values[i]]))}
 }
 function set(p,initial=false){
  if(typeof p!=='object'||!p||Array.isArray(p))throw Error('Las entradas deben ser un objeto.')
  const v=values.slice()
  for(const [key,value] of Object.entries(p)){
   const i=names.get(key),role=variables[i]?.role
   if(role!=='input'&&!(initial&&role==='parameter'))throw Error('Entrada desconocida o de solo lectura · '+key)
   v[i]=numeric(value,key)
  }
  evaluate(v,time,output,v)
  values=v
 }
 function reset(params={}){
  const prev=values,at=time
  time=0;values=Float64Array.from(variables,v=>v.start)
  try{set(params,true)}catch(e){values=prev;time=at;throw e}
  return read()
 }
 // Runge–Kutta with the outputs recomputed at all four stages, zero-order
 // hold on inputs and exact final partial step at a communication point.
 function advance(dt=step,inputs={},history=null){
  if(!Number.isFinite(dt)||dt<0||dt>60||dt/step>10000)throw Error('Usa un intervalo de hasta 60 s y 10 000 pasos.')
  const saved=values,at=time
  try{
   set(inputs)
   const n=Math.ceil(dt/step-1e-10),stride=Math.max(1,Math.ceil(n/500)),samples=[]
   for(let j=0;j<n;j++){
    const h=Math.min(step,dt-j*step),t=at+j*step
    if(state.length){
     evaluate(values,t,state,k1)
     for(const [from,to,scale] of [[k1,k2,.5],[k2,k3,.5],[k3,k4,1]]){
      tmp.set(values)
      for(const i of state)tmp[i]+=h*scale*from[i]
      evaluate(tmp,t+h*scale,output,tmp)
      evaluate(tmp,t+h*scale,state,to)
     }
     for(const i of state)values[i]=numeric(values[i]+h*(k1[i]+2*k2[i]+2*k3[i]+k4[i])/6,variables[i].name)
    }
    evaluate(values,t+h,output,values)
    if(history&&j+1<n&&(j+1)%stride===0){
     time=t+h
     samples.push(read())
    }
   }
   time=at+dt
   if(history)history.push(...samples)
   return read()
  }catch(e){time=at;values=saved;throw e}
 }
 reset()
 return {model,order,emitC:n=>eq.get(n)?.c,advance,read,reset}
}
