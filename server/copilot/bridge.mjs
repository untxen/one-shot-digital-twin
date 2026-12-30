import {randomBytes,randomInt,randomUUID} from 'node:crypto'
import {Codex,findCli} from './codex.mjs'
import {Claude} from './claude.mjs'
import {mcpTools,createMCP} from '../../src/copilot/mcp.js'
const secret=()=>randomBytes(32).toString('base64url')
const sessions=new Map()
const site=process.env.AXIS_SITE_ORIGIN||null
let pin,expires,tries
export function pairCode(){
 pin=String(randomInt(10000000,100000000));expires=Date.now()+10*60000;tries=0
 console.log('Código temporal para vincular la web privada de Axis (10 min, un uso) · '+pin)
 return pin
}
const providers=[{id:'codex',name:'Codex'},{id:'claude',name:'Claude Code'}]
function session(origin,port,provider,walk,safety){
 const key=secret(),jobs=new Map()
 const s={key,origin,stream:null,external:null,walk,safety}
 const tools=safety?[]:walk?mcpTools.filter(t=>t.name==='axis_inspect'):mcpTools
 const emit=event=>{if(s.stream&&!s.stream.destroyed)s.stream.write(JSON.stringify(event)+'\n')}
 const rpc=createMCP((command,params)=>new Promise((resolve,reject)=>{
  if(walk&&command!=='scene.info')return reject(Error('Paseo de solo lectura.'))
  if(!s.stream||s.stream.destroyed)return reject(Error('La pestaña no está conectada.'))
  if(jobs.size>=12)return reject(Error('Hay demasiadas operaciones pendientes.'))
  const id=randomUUID()
  const t=setTimeout(()=>{jobs.delete(id);reject(Error('Tiempo agotado en la escena. Revisa el resultado antes de repetir.'))},180000)
  jobs.set(id,(value,error)=>{clearTimeout(t);jobs.delete(id);if(error)reject(Error(error));else resolve(value)})
  emit({type:'call',id,command,params})
 }))
 s.rpc=async m=>{
  if(safety)return {jsonrpc:'2.0',id:m?.id??null,error:{code:-32601,message:'La revisión de seguridad no dispone de herramientas.'}}
  if(walk&&m?.method==='tools/call'&&m?.params?.name!=='axis_inspect')
   return {jsonrpc:'2.0',id:m.id??null,error:{code:-32602,message:'Paseo de solo lectura. Usa axis_inspect.'}}
  const out=await rpc(m)
  if(walk&&out?.result){
   if(m.method==='tools/list')out.result.tools=tools
   if(m.method==='initialize')out.result.instructions='Paseo de solo lectura. Usa axis_inspect para consultar la instantánea del visor.'
  }
  return out
 }
 s.result=data=>jobs.get(data.id)?.(data.value,data.error)
 s.ai=provider==='claude'?new Claude(tools,port,emit,walk,safety):new Codex(tools,async(name,args)=>{
  const reply=await s.rpc({jsonrpc:'2.0',id:randomUUID(),method:'tools/call',params:{name,arguments:args}})
  if(reply.error)throw Error(reply.error.message)
  return reply.result
 },emit,walk,safety)
 const ping=setInterval(()=>emit({type:'ping'}),15000)
 const expiry=setTimeout(()=>{if(!s.stream)s.close()},20000)
 s.close=()=>{
  if(!sessions.delete(key))return
  clearInterval(ping);clearTimeout(expiry);s.external=null
  for(const cb of jobs.values())cb(null,'Conexión cerrada')
  s.ai.close();s.stream?.end()
 }
 sessions.set(key,s);return s
}
async function json(req){
 let size=0;const chunks=[]
 for await(const buf of req){size+=buf.length;if(size>2000000)throw Error('Superado el límite de 2 MB.');chunks.push(buf)}
 return JSON.parse(Buffer.concat(chunks).toString()||'{}')
}
// Only called from the separate loopback connector after native consent.
// The web client never gets an external MCP token or a private CLI token.
export function openEditorSession(origin,port){
 if(sessions.size>=8)throw Error('Too many sessions')
 const s=session(origin,port,'codex',false,false)
 return {key:s.key,close:s.close,alive:()=>sessions.has(s.key)}
}
export async function bridge(req,res,port,desktopSession=false){
 const {origin,authorization}=req.headers,local='http://127.0.0.1:'+port,endpoint=req.url
 const mcp=endpoint==='/mcp',remote=!!site&&origin===site
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Type','application/json; charset=utf-8')
 const reply=(status,data)=>{res.statusCode=status;res.end(data==null?undefined:JSON.stringify(data))}
 const fail=(status,error)=>reply(status,{error})
 if(desktopSession){
  if(!['/api/stream','/api/ask','/api/stop','/api/result','/api/reset','/api/disconnect','/api/models'].includes(endpoint))return fail(403,'Ruta no autorizada.')
 }else if(mcp?origin&&origin!==local:origin!==local&&!remote)return fail(403,'Origen no autorizado.')
 if(endpoint==='/api/providers'&&origin!==local)return fail(403,'Solo desde el equipo local.')
 if(remote){
  res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin')
  res.setHeader('Access-Control-Allow-Private-Network','true')
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization')
  if(req.method==='OPTIONS')return reply(204)
 }
 if(req.method!=='POST'){res.setHeader('Allow','POST');return reply(405)}
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return fail(415,'Se requiere application/json.')
 const key=authorization?.startsWith('Bearer ')?authorization.slice(7):''
 try{
  if(mcp){
   // The private CLI bearer is scoped to one live process. Never return it
   // from /api/access or allow it to authenticate any /api/ endpoint.
   const s=key&&[...sessions.values()].find(x=>x.external===key||x.ai.mcpKey===key)
   if(!s){res.setHeader('WWW-Authenticate','Bearer');return fail(401,'Activa el acceso MCP en la pestaña correspondiente.')}
   const version=req.headers['mcp-protocol-version']
   if(version&&!['2025-03-26','2025-06-18','2025-11-25'].includes(version))return fail(400,'Versión MCP no compatible.')
   let data
   try{data=await json(req)}catch{return reply(400,{jsonrpc:'2.0',id:null,error:{code:-32700,message:'JSON inválido'}})}
   if(s.external!==key&&(s.ai.mcpKey!==key||data?.method==='tools/call'&&!s.ai.running))return fail(401,'La consulta ha terminado.')
   const out=await s.rpc(data);return reply(out?200:202,out)
  }
  const b=await json(req)
  if(endpoint==='/api/providers')return reply(200,{providers:providers.map(p=>({...p,available:!!findCli(p.id)}))})
  if(endpoint==='/api/connect'){
   const {provider='codex',walk=false,safety=false}=b
   if(!providers.some(p=>p.id===provider)||typeof walk!=='boolean'||typeof safety!=='boolean'||walk&&safety)return fail(400,'Proveedor o modo de Copilot no válido.')
   if(walk&&remote)return fail(403,'Abre el paseo individual en el editor local.')
   if(safety&&remote)return fail(403,'Abre Seguridad en el editor local.')
   if(remote){
    if(!pin||Date.now()>expires||tries++>=5||b.code!==pin)return fail(403,'Código inválido o caducado. Genera otro en Axis local.')
    pin=null
   }
   if(sessions.size>=8)return fail(429,'Cierra alguna de las pestañas conectadas.')
   return reply(200,{key:session(origin,port,provider,walk,safety).key,...(safety?{safety:true,provider}:{})})
  }
  const s=sessions.get(key)
  if(!s||s.origin!==origin)return fail(401,'Vuelve a conectar la pestaña.')
  if(s.safety){
   if(!['/api/stream','/api/models','/api/ask','/api/stop','/api/disconnect'].includes(endpoint))
    return fail(403,'Sesión de revisión sin herramientas.')
   if(endpoint==='/api/ask'){
    if(s.requested||!s.stream||typeof b.text!=='string'||b.text.length>22000||Object.keys(b).some(k=>!['text','model','effort'].includes(k)))
     return fail(400,'La revisión admite una única consulta de texto de hasta 22 000 caracteres.')
    s.requested=true
   }
  }
  switch(endpoint){
   case '/api/stream':
    if(s.stream)return fail(409,'La pestaña ya está abierta.')
    s.stream=res
    res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','X-Content-Type-Options':'nosniff'})
    res.write('{"type":"ready"}\n')
    res.once('close',s.close);return
   case '/api/result':s.result(b);break
   case '/api/models':return reply(200,{models:await s.ai.start()})
   case '/api/ask':await s.ai.ask(b);break
   case '/api/stop':await s.ai.stop();break
   case '/api/reset':s.ai.reset();break
   case '/api/access':
    if(s.walk)return fail(403,'El paseo no admite acceso MCP externo.')
    s.external=b.enable?secret():null
    return reply(200,{url:local+'/mcp',token:s.external})
   case '/api/pair':if(!site)return fail(400,'Configura AXIS_SITE_ORIGIN antes de iniciar el servidor.');if(!remote)return reply(200,{code:pairCode()});return fail(403,'Solo desde el equipo local.')
   case '/api/disconnect':s.close();break
   default:return fail(404,'Ruta no disponible.')
  }
  reply(200,{ok:true})
 }catch(e){if(!res.headersSent)fail(400,String(e.message).slice(0,600));else res.end()}
}
