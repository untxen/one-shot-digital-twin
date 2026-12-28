import {compileModel} from './model-engine.js'
import {filterDemo} from './model-blocks.js'
const port=(name,role,unit,start,expr='')=>({name,role,unit,start,expr})
export const modelPresets={
 filters:filterDemo,
 tank:{version:1,name:'Depósito de llenado',step:.02,variables:[
  port('caudal','input','L/s',4),
  port('capacidad','parameter','L',62),
  port('perdida','parameter','1/s',.08),
  port('volumen','state','L',6,'max(0, caudal) - perdida * volumen - rebose'),
  port('rebose','output','L/s',0,'max(0, volumen - capacidad) * 10'),
  port('nivel','output','%',0,'min(100, 100 * volumen / capacidad)')
 ]},
 motor:{version:1,name:'Motor de la cinta',step:.01,variables:[
  port('par','input','N.m',2.4),
  port('inercia','parameter','kg.m2',.18),
  port('friccion','parameter','N.m.s',.12),
  port('omega','state','rad/s',0,'(par - friccion * omega) / inercia'),
  port('rpm','output','rpm',0,'omega * 30 / pi'),
  port('potencia','output','W',0,'par * omega')
 ]},
 blank:{version:1,name:'Modelo nuevo',step:.02,variables:[port('u','input','',1),port('y','output','',0,'u')]}
}
export const properties={axis:'Eje del robot',x:'Posición X',y:'Posición Y',z:'Posición Z',rx:'Rotación X · °',ry:'Rotación Y · °',rz:'Rotación Z · °',light:'Intensidad',visible:'Visibilidad'}
export function runtime({signal,find,path,apply,simulating}){
 let engine=compileModel(modelPresets.tank),elapsed=0,mode='paused'
 const links=new Map()
 function configure(model){
  const next=compileModel(model)
  const keep=[...links.values()].filter(r=>next.model.variables.some(n=>n.name===r.port&&n.role===r.role))
  engine=next;links.clear()
  for(const r of keep)links.set(r.port,r)
  return reset()
 }
 function reset(input={}){
  const r=engine.reset(input)
  mode='paused';elapsed=0
  return r
 }
 function bind({port,source,target,property,gain=1,bias=0,remove=false}){
  const role=engine.model.variables.find(n=>n.name===port)?.role
  if(!role||role==='parameter')throw Error('Selecciona una entrada, un estado o una salida.')
  if(remove){links.delete(port);return}
  if(!Number.isFinite(gain)||!Number.isFinite(bias))throw Error('Conversión no válida.')
  if(role==='input'){
   if(!source)throw Error('Elige una variable de Señales.')
   signal(source)
   links.set(port,{port,role,source,gain,bias})
  }else{
   if(!Object.hasOwn(properties,property))throw Error('Indica la propiedad de destino.')
   const o=find(target)
   if(property==='axis'&&!o.userData.joint||property==='light'&&!o.userData.light)throw Error('El objeto no tiene esa propiedad.')
   links.set(port,{port,role,target:path(o),property,gain,bias})
  }
 }
 function advance(seconds,inputs={},connected=simulating(),history=null){
  if(!inputs||typeof inputs!=='object'||Array.isArray(inputs))throw Error('Revisa las entradas.')
  const args={...inputs}
  if(connected)for(const r of links.values())if(r.role==='input'&&!Object.hasOwn(args,r.port)){
   const v=signal(r.source)
   if(v.quality!=='buena'||v.value==null||typeof v.value==='string'&&!v.value.trim())throw Error('Señal '+r.source+' · '+v.quality)
   args[r.port]=Number(v.value)*r.gain+r.bias
  }
  const state=engine.advance(seconds,args,history)
  if(connected)for(const r of links.values())if(r.role!=='input')apply(r,state.values[r.port]*r.gain+r.bias)
  return state
 }
 function run(m){
  if(!['paused','preview','linked'].includes(m))throw Error('Modo de modelo desconocido.')
  mode=m;elapsed=0
 }
 function tick(dt){
  if(mode==='paused'||mode==='linked'&&!simulating()||dt<=0)return
  const h=engine.model.step
  elapsed+=dt
  const n=Math.floor((elapsed+1e-10)/h)
  if(!n)return
  elapsed-=n*h
  try{return advance(n*h,{},mode==='linked')}catch(e){run('paused');throw e}
 }
 return {get model(){return engine.model},get mode(){return mode},read:()=>engine.read(),links,configure,bind,reset,advance,run,tick}
}
