import {compileGraph,numeric} from './model-blocks.js'

export function compileModel(raw){
 const {model,names,state,output,order,eq}=compileGraph(raw)
 const {variables,step}=model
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
