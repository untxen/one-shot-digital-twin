import {askVision,hasVision} from './copilot/physical.mjs'
import {profileAction,VisionError} from './copilot/providers.mjs'
let busy=false

// The same-origin settings endpoint is separate from the exposure endpoint.
// A workflow can choose a model, but cannot supply a URL or credentials.
export async function physicalAPI(req,res,port){
 function send(status,data){
  if(res.destroyed)return
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'})
  res.end(JSON.stringify(data))
 }
 const settings=req.url==='/api/physical/profiles'
 if(req.method==='GET'&&!settings)return send(200,{physical:true,codex:hasVision()})
 if(req.method!=='POST'||req.headers.origin!=='http://127.0.0.1:'+port||
    !/^application\/json(?:;\s*charset=utf-8)?$/i.test(req.headers['content-type'])||req.headers['x-easy-twin']!=='physical')
  return send(403,{error:'Utiliza la ventana local de Physical AI.'})
 const cancel=new AbortController()
 res.once('close',()=>cancel.abort())
 let active=false,language='es'
 try{
  let size=0,parts=[]
  for await (const part of req){
   size+=part.length
   if(size>(settings?16384:720000))return send(413,{error:'Petición demasiado grande.'})
   parts.push(part)
  }
  let body
  try{body=JSON.parse(Buffer.concat(parts).toString())}catch{}
  if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{error:'JSON no válido.'})
  language=body.language==='en'?'en':'es'
  if(settings&&body.action==='list')return send(200,await profileAction(body,cancel.signal))
  if(busy)throw new VisionError(language,'Ya hay una consulta en curso. Espera a que termine.','Wait for the current request to finish.',429)
  busy=active=true
  if(settings)return send(200,await profileAction(body,cancel.signal))
  if(Object.hasOwn(body,'base')||Object.hasOwn(body,'apiKey'))
   throw new VisionError(language,'Configura la conexión desde los perfiles.','Configure the connection in the profile settings.')
  const {image,prompt,engine,model}=body
  send(200,await askVision({image,prompt,engine,model,signal:cancel.signal,language}))
 }catch(e){
  if(cancel.signal.aborted)return
  // Never echo raw network, model or CLI errors (they may include inputs).
  const safe=e instanceof VisionError?e:new VisionError(language,
   'No se pudo completar la consulta. Comprueba el motor y la sesión.',
   'Could not complete the request. Check the engine and sign-in.',502)
  send(safe.status,{error:safe.message})
 }finally{if(active)busy=false}
}
