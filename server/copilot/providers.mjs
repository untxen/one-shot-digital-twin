import {Codex} from './codex.mjs'

// Process-local profiles. No configuration files, environment credentials,
// request logs or public references to the entries kept in this map.
const configured=new Map([['codex',{model:''}]])
const engines=['codex','nvidia','remote']
const modelID=id=>typeof id==='string'&&/^[a-zA-Z0-9._:/@+-]{1,150}$/.test(id)
const modelTimeout=25000,visionTimeout=110000

// Only explicitly authored messages may cross the local HTTP boundary.
export class VisionError extends Error {
 constructor(lang,es,en,status=400){
  super(lang==='en'?en:es)
  this.status=status
 }
}
function validateEngine(engine,lang){
 if(!engines.includes(engine))throw new VisionError(lang,'Motor de visión no admitido.','Unsupported vision engine.')
}
function checkModel(engine,model,lang){
 if(!modelID(model)&&!(engine==='codex'&&model===''))
  throw new VisionError(lang,'Indica un identificador de modelo válido.','Enter a valid model ID.')
 return model
}
export function selectedModel(engine,model,lang){
 validateEngine(engine,lang)
 const profile=configured.get(engine)
 if(!profile)throw new VisionError(lang,'Configura el motor de visión antes de usarlo.','Configure the vision engine before using it.',409)
 return checkModel(engine,model===undefined?profile.model:model,lang)
}

function connection({engine,base,apiKey},lang){
 const current=configured.get(engine)
 if(base===undefined)base=current?.base
 // Compare the exact strings before parsing or removing a trailing slash.
 // Even another path on the same host must receive its own explicit key.
 if(apiKey===undefined)apiKey=base===current?.base?current?.apiKey||'':''
 if(typeof apiKey!=='string'||apiKey.length>4096||/[^\x21-\x7e]/.test(apiKey))
  throw new VisionError(lang,'La clave de API no es válida.','Invalid API key.')
 const invalid=new VisionError(lang,
  'Usa una URL base HTTPS sin usuario, consulta ni fragmento. HTTP solo se admite en localhost o 127.0.0.1.',
  'Use an HTTPS base URL without credentials, query or fragment. HTTP is allowed only on localhost or 127.0.0.1.')
 if(typeof base!=='string'||base.length>2048||/[\s\\?#@\x00-\x1f\x7f]/.test(base)||!/^https?:\/\/[^/]/i.test(base))throw invalid
 let url
 try{url=new URL(base)}catch{throw invalid}
 if(url.username||url.password||!url.hostname)throw invalid
 if(url.protocol==='http:'&&!/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?(?:\/|$)/i.test(base))throw invalid
 return {base,apiKey}
}
function snapshot(){
 const profiles={}
 for(const [engine,{base,model,apiKey}] of configured){
  profiles[engine]=engine==='codex'?{model}:{base,model,hasKey:!!apiKey}
 }
 return {profiles}
}

async function codexModels(signal,lang){
 const cli=new Codex([],null,()=>{},false,true)
 const {promise,reject}=Promise.withResolvers()
 const abort=()=>reject(signal.reason)
 signal?.addEventListener('abort',abort,{once:true})
 const timer=setTimeout(()=>reject(new VisionError(lang,'Codex tardó demasiado en listar modelos.','Codex timed out while listing models.',504)),modelTimeout)
 try{
  const all=await Promise.race([cli.start(),promise])
  return all.filter(m=>m.vision).map(m=>m.id)
 }catch(e){
  signal?.throwIfAborted()
  if(e instanceof VisionError)throw e
  throw new VisionError(lang,'No se pudo consultar Codex. Comprueba la instalación y la sesión.',
   'Could not reach Codex. Check the installation and sign-in.',502)
 }finally{
  clearTimeout(timer)
  signal?.removeEventListener('abort',abort)
  cli.close()
 }
}

// Read the decoded body with a cap, including responses without Content-Length.
async function readJSON(response,limit,lang){
 const invalid=new VisionError(lang,'El servicio devolvió datos inesperados.','The service returned unexpected data.',502)
 const parts=[]
 let bytes=0
 for await(const part of response.body){
  bytes+=part.byteLength
  if(bytes>limit)throw invalid
  parts.push(part)
 }
 try{return JSON.parse(Buffer.concat(parts).toString('utf8'))}catch{throw invalid}
}
async function request({base,apiKey},signal,lang,chat){
 const timeout=AbortSignal.timeout(chat?visionTimeout:modelTimeout)
 const combined=signal?AbortSignal.any([signal,timeout]):timeout
 const headers={Accept:'application/json'}
 if(apiKey)headers.Authorization='Bearer '+apiKey
 if(chat)headers['Content-Type']='application/json'
 const url=base.replace(/\/+$/,'')+(chat?'/chat/completions':'/models')
 try{
  const response=await fetch(url,{
   method:chat?'POST':'GET',headers,body:chat?JSON.stringify(chat):undefined,
   redirect:'error',credentials:'omit',signal:combined
  })
  if(!response.ok){
   await response.body?.cancel()
   const status=response.status
   if(status===401||status===403)throw new VisionError(lang,
    'Acceso denegado. Revisa la clave de API y los permisos del modelo.',
    'Access denied. Check the API key and model permissions.',502)
   throw new VisionError(lang,'El servicio rechazó la petición (HTTP '+status+'). Revisa la URL base y el modelo.',
    'The service rejected the request (HTTP '+status+'). Check the base URL and model.',502)
  }
  const data=await readJSON(response,chat?262144:2097152,lang)
  combined.throwIfAborted()
  return data
 }catch(e){
  signal?.throwIfAborted()
  if(timeout.aborted)throw new VisionError(lang,'El servicio no respondió a tiempo.','The service timed out.',504)
  if(e instanceof VisionError)throw e
  throw new VisionError(lang,'No se pudo conectar al servicio. Revisa la URL base y la conexión.',
   'Could not reach the service. Check the base URL and connection.',502)
 }
}

export async function profileAction(input,signal){
 signal?.throwIfAborted()
 const {engine,action,model,language:lang}=input
 if(action==='list')return snapshot()
 validateEngine(engine,lang)
 if(action==='delete'){
  if(engine==='codex')configured.set(engine,{model:''})
  else configured.delete(engine)
  return snapshot()
 }
 if(action==='save'){
  checkModel(engine,model,lang)
  const profile=engine==='codex'?{model}:{...connection(input,lang),model}
  configured.set(engine,profile)
  return snapshot()
 }
 if(action!=='models')throw new VisionError(lang,'Acción de perfil no válida.','Invalid profile action.')
 let ids
 if(engine==='codex')ids=await codexModels(signal,lang)
 else{
  const profile=connection(input,lang)
  const data=await request(profile,signal,lang)
  if(!Array.isArray(data?.data))throw new VisionError(lang,'El servicio no devolvió una lista de modelos.',
   'The service did not return a model list.',502)
  ids=data.data.map(entry=>entry?.id).filter(id=>!profile.apiKey||typeof id==='string'&&!id.includes(profile.apiKey))
 }
 return {models:[...new Set(ids.filter(modelID))]}
}

export async function chatVision({engine,model,instructions,image,prompt,signal,language}){
 // NVIDIA Cosmos Reasoner accepts the image before the text instruction.
 // https://docs.nvidia.com/nim/cosmos/4.1.0/reasoning.html
 const profile=configured.get(engine)
 const data=await request(profile,signal,language,{
  model,max_tokens:4096,stream:false,messages:[
   {role:'system',content:instructions},
   {role:'user',content:[{type:'image_url',image_url:{url:image}},{type:'text',text:prompt.trim()}]}
  ]
 })
 const choice=data?.choices?.[0],message=choice?.message
 if(!Array.isArray(data?.choices)||data.choices.length!==1||typeof message?.content!=='string'||
    message.tool_calls?.length||message.function_call||choice.finish_reason==='length'||
    profile.apiKey.length>=8&&message.content.includes(profile.apiKey))
  throw new VisionError(language,'Se esperaba una respuesta de texto completa del modelo.',
   'Expected a complete text response from the model.',502)
 return message.content
}
