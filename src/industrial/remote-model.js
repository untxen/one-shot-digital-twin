// Easy Twin's HTTP interface for a model running on another machine.
// The browser exchanges typed JSON only. FMU execution belongs to the host.
const roles=['input','output','parameter']
const types=['Real','Integer','Boolean']
const maxBytes=2*1024*1024
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x)
const safeName=x=>typeof x==='string'&&x.length>0&&x.length<=512&&x.trim()===x&&!/[\x00-\x1f\x7f]/.test(x)

export function modelAddress(text){
 let url
 try{url=new URL(text)}catch{throw Error('Indica la URL base del servidor del modelo, incluido https://.')}
 if(typeof text!=='string'||text.length>2048||/[?#@\\\s]/.test(text)||url.username||url.password)
  throw Error('Usa una URL base sin credenciales, espacios ni parámetros.')
 const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname)
 if(url.protocol!=='https:'&&!(local&&url.protocol==='http:'))
  throw Error('Usa HTTPS para el modelo remoto. HTTP solo está disponible en este equipo.')
 if(/\.fmu\/?$/i.test(url.pathname))throw Error('Indica la URL del servicio que ejecuta el modelo. Para abrir un archivo usa Modelos FMI.')
 return url.href.replace(/\/+$/,'')
}

function description(model){
 if(!plain(model)||!safeName(model.name)||!Array.isArray(model.variables)||!model.variables.length||model.variables.length>5000)
  throw Error('El servidor debe publicar el nombre y entre 1 y 5000 variables en /model.')
 const names=new Set()
 const variables=model.variables.map(v=>{
  if(!plain(v)||!safeName(v.name)||names.has(v.name)||!types.includes(v.type)||!roles.includes(v.causality))
   throw Error('Revisa los nombres únicos, tipos escalares y funciones de las variables de /model.')
  names.add(v.name)
  return {name:v.name,type:v.type,causality:v.causality,unit:typeof v.unit==='string'?v.unit.slice(0,64):'',description:typeof v.description==='string'?v.description.slice(0,500):''}
 })
 return {name:model.name,fmiVersion:typeof model.fmiVersion==='string'?model.fmiVersion.slice(0,60):'',writable:model.writable===true,variables}
}

function valid(type,value){
 return type==='Boolean'?typeof value==='boolean':type==='Integer'?Number.isSafeInteger(value):Number.isFinite(value)
}

function parseInput(variable,text){
 const t=String(text).trim().replace(',','.')
 const value=variable.type==='Boolean'?({true:true,false:false,1:true,0:false})[t]:
  /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(t)?Number(t):NaN
 if(!valid(variable.type,value))throw Error(variable.type==='Boolean'?'Introduce 1 o 0.':variable.type==='Integer'?'Introduce un número entero.':'Introduce un número finito.')
 return value
}

async function readJSON(r){
 if(!r.ok){
  r.body?.cancel().catch(()=>{})
  if(r.status===401||r.status===403)throw Error('Acceso denegado. Revisa el token y el origen permitido por el servidor.')
  if(r.status===400)throw Error('El modelo rechazó la petición. Revisa el nombre y el tipo de la entrada.')
  if(r.status===422)throw Error('Valor de entrada fuera del intervalo admitido por el modelo (HTTP 422).')
  if(r.status===404)throw Error('Ruta desconocida. Comprueba la URL base y las rutas /model y /values.')
  if(r.status===405)throw Error('El simulador no permite cambios en las entradas.')
  throw Error('El servidor del modelo respondió con HTTP '+r.status+'.')
 }
 if(!/^application\/json(?:\s*;|$)/i.test(r.headers.get('content-type')||'')){
  r.body?.cancel().catch(()=>{})
  throw Error('El servidor del modelo debe responder con JSON.')
 }
 const reader=r.body?.getReader()
 if(!reader)throw Error('Respuesta vacía del modelo.')
 let bytes=0,text=''
 const decoder=new TextDecoder()
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  bytes+=value.byteLength
  if(bytes>maxBytes){reader.cancel().catch(()=>{});throw Error('El mensaje del modelo supera los 2 MiB.')}
  text+=decoder.decode(value,{stream:true})
 }
 try{return JSON.parse(text+decoder.decode())}catch{throw Error('El modelo devolvió JSON incompleto o no válido.')}
}

export function remoteModel(address,token=''){
 const base=modelAddress(address),stop=new AbortController()
 token=token.trim()
 if(token&&!/^[a-zA-Z0-9._~+\/-]{1,4096}={0,2}$/.test(token))throw Error('Escribe solo el token, sin el prefijo Bearer.')
 let model,sample,index
 async function request(path,body){
  const headers={Accept:'application/json'}
  if(token)headers.Authorization='Bearer '+token
  if(body)headers['Content-Type']='application/json'
  const signal=AbortSignal.any([stop.signal,AbortSignal.timeout(8500)])
  try{
   const response=await fetch(base+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,
    signal,mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'})
   const reply=await readJSON(response)
   if(path==='/model'&&token.length>=12&&JSON.stringify(reply).includes(token))throw Error('El servicio incluyó la credencial en su catálogo. Revisa el servidor antes de conectarte.')
   return reply
  }catch(e){
   if(stop.signal.aborted)throw Error('Se cerró la conexión del modelo.')
   if(signal.aborted)throw Error('El modelo no respondió a tiempo.')
   if(e instanceof TypeError)throw Error('No se pudo consultar el modelo. Comprueba la dirección, HTTPS y el permiso CORS para este editor.')
   throw e
  }
 }
 function receive(reply){
  if(!plain(reply)||!Number.isFinite(reply.time)||!plain(reply.values))throw Error('Se esperaban time y values en la respuesta del modelo.')
  const values=Object.create(null),stamp=Date.now()
  for(const {name,type} of model.variables){
   values[name]=!Object.hasOwn(reply.values,name)?{error:'Sin muestra'}:valid(type,reply.values[name])?
    {value:reply.values[name],stamp,modelTime:reply.time}:{error:'Dato incompatible con '+type}
  }
  sample={time:reply.time,values}
  return values
 }
 function metadata(offset=0){
  if(!model||!sample||stop.signal.aborted)throw Error('Conecta el modelo remoto en Señales.')
  if(!Number.isSafeInteger(offset)||offset<0)throw Error('Posición inválida en el catálogo del modelo.')
  const {name,fmiVersion,writable,variables}=model
  return {name,fmiVersion,writable,offset,total:variables.length,time:sample.time,variables:variables.slice(offset,offset+100)}
 }
 async function read(){return receive(await request('/values'))}
 return {
  async connect(){
   model=description(await request('/model'))
   index=new Map(model.variables.map(v=>[v.name,v]))
   await read()
   return metadata()
  },
  metadata,read,
  variable:name=>index?.get(name),
  get sample(){return sample},
  get writable(){return !!model?.writable&&!stop.signal.aborted},
  async write(name,text){
   const v=index?.get(name)
   if(!model?.writable||v?.causality!=='input'||stop.signal.aborted)throw Error('Solo se pueden ajustar entradas de un simulador que admita escritura.')
   return receive(await request('/inputs',{values:{[name]:parseInput(v,text)}}))
  },
  close(){stop.abort();token='';model=sample=index=null}
 }
}
