import {randomBytes,randomInt,randomUUID} from 'node:crypto'
import {Codex} from './codex.mjs'
import {mcpTools,createMCP} from './src/mcp.js'
const secret=()=>randomBytes(32).toString('base64url')
const sessions=new Map()
const site=process.env.AXIS_SITE_ORIGIN||null
let pin,expires,tries
export function pairCode(){
 pin=String(randomInt(10000000,100000000));expires=Date.now()+10*60000;tries=0
 console.log('Código temporal para vincular la web privada de Axis (10 min, un uso) · '+pin)
 return pin
}
function session(origin){
 const key=secret(),jobs=new Map()
 const s={key,origin,stream:null,external:null}
 const emit=event=>{if(s.stream&&!s.stream.destroyed)s.stream.write(JSON.stringify(event)+'\n')}
 s.rpc=createMCP((command,params)=>new Promise((resolve,reject)=>{
  if(!s.stream||s.stream.destroyed)return reject(Error('La pestaña no está conectada.'))
  if(jobs.size>=12)return reject(Error('Hay demasiadas operaciones pendientes.'))
  const id=randomUUID()
  const t=setTimeout(()=>{jobs.delete(id);reject(Error('Tiempo agotado en la escena. Revisa el resultado antes de repetir.'))},180000)
  jobs.set(id,(value,error)=>{clearTimeout(t);jobs.delete(id);if(error)reject(Error(error));else resolve(value)})
  emit({type:'call',id,command,params})
 }))
 s.result=data=>jobs.get(data.id)?.(data.value,data.error)
 s.codex=new Codex(mcpTools,async(name,args)=>{
  const reply=await s.rpc({jsonrpc:'2.0',id:randomUUID(),method:'tools/call',params:{name,arguments:args}})
  if(reply.error)throw Error(reply.error.message)
  return reply.result
 },emit)
 const ping=setInterval(()=>emit({type:'ping'}),15000)
 const expiry=setTimeout(()=>{if(!s.stream)s.close()},20000)
 s.close=()=>{
  if(!sessions.delete(key))return
  clearInterval(ping);clearTimeout(expiry);s.external=null
  for(const cb of jobs.values())cb(null,'Conexión cerrada')
  s.codex.close();s.stream?.end()
 }
 sessions.set(key,s);return s
}
async function json(req){
 let size=0;const chunks=[]
 for await(const buf of req){size+=buf.length;if(size>2000000)throw Error('Superado el límite de 2 MB.');chunks.push(buf)}
 return JSON.parse(Buffer.concat(chunks).toString()||'{}')
}
export async function bridge(req,res,port){
 const {origin,authorization}=req.headers,local='http://127.0.0.1:'+port,endpoint=req.url
 const mcp=endpoint==='/mcp',remote=!!site&&origin===site
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Type','application/json; charset=utf-8')
 const reply=(status,data)=>{res.statusCode=status;res.end(data==null?undefined:JSON.stringify(data))}
 const fail=(status,error)=>reply(status,{error})
 if(mcp?origin&&origin!==local:origin!==local&&!remote)return fail(403,'Origen no autorizado.')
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
   const s=key&&[...sessions.values()].find(x=>x.external===key)
   if(!s){res.setHeader('WWW-Authenticate','Bearer');return fail(401,'Activa el acceso MCP en la pestaña correspondiente.')}
   const version=req.headers['mcp-protocol-version']
   if(version&&!['2025-03-26','2025-06-18','2025-11-25'].includes(version))return fail(400,'Versión MCP no compatible.')
   let data
   try{data=await json(req)}catch{return reply(400,{jsonrpc:'2.0',id:null,error:{code:-32700,message:'JSON inválido'}})}
   const out=await s.rpc(data);return reply(out?200:202,out)
  }
  const b=await json(req)
  if(endpoint==='/api/connect'){
   if(remote){
    if(!pin||Date.now()>expires||tries++>=5||b.code!==pin)return fail(403,'Código inválido o caducado. Genera otro en Axis local.')
    pin=null
   }
   if(sessions.size>=8)return fail(429,'Cierra alguna de las pestañas conectadas.')
   return reply(200,{key:session(origin).key})
  }
  const s=sessions.get(key)
  if(!s||s.origin!==origin)return fail(401,'Vuelve a conectar la pestaña.')
  switch(endpoint){
   case '/api/stream':
    if(s.stream)return fail(409,'La pestaña ya está abierta.')
    s.stream=res
    res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8','X-Content-Type-Options':'nosniff'})
    res.write('{"type":"ready"}\n')
    res.once('close',s.close);return
   case '/api/result':s.result(b);break
   case '/api/models':return reply(200,{models:await s.codex.start()})
   case '/api/ask':await s.codex.ask(b);break
   case '/api/stop':await s.codex.stop();break
   case '/api/reset':s.codex.reset();break
   case '/api/access':
    s.external=b.enable?secret():null
    return reply(200,{url:local+'/mcp',token:s.external})
   case '/api/pair':if(!site)return fail(400,'Configura AXIS_SITE_ORIGIN antes de iniciar el servidor.');if(!remote)return reply(200,{code:pairCode()});return fail(403,'Solo desde el equipo local.')
   case '/api/disconnect':s.close();break
   default:return fail(404,'Ruta no disponible.')
  }
  reply(200,{ok:true})
 }catch(e){if(!res.headersSent)fail(400,String(e.message).slice(0,600));else res.end()}
}
