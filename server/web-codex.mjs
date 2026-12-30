import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {execFile} from 'node:child_process'
import {join} from 'node:path'
import {bridge,openEditorSession} from './copilot/bridge.mjs'
import {askVision,hasVision} from './copilot/physical.mjs'
import {VisionError,profileAction} from './copilot/providers.mjs'
import {r03Available,r03Operations,readR03,runR03} from './r03.mjs'

const origin='https://untxen.github.io'
const port=4296,sessionTTL=30*60000,standby=120000
const editorPaths=['/api/stream','/api/ask','/api/models','/api/result','/api/stop','/api/reset','/api/disconnect']
const visionPaths=['/api/physical','/api/models','/api/disconnect']
const r03Paths=r03Operations.map(op=>'/api/r03/'+op)
const allowed={editor:editorPaths,vision:visionPaths,r03:[...r03Paths,'/api/disconnect']}
const routes=new Set(['/api/connect',...editorPaths,...visionPaths,...r03Paths])
const gpuError={status:'R03_STATUS_FAILED',vision:'R03_VISION_FAILED',plan:'R03_PLAN_FAILED',replan:'R03_REPLAN_FAILED'}

// Keep exceptions and Python diagnostics (which can include local paths)
// off the public origin. A successful status probe can contain two failures.
function publicStatus(data){
 const result={}
 for(const [section,flag,op] of [['vision','ok','vision'],['planning','available','plan']]){
  const info=data?.[section],ok=info?.[flag]===true
  const safe=result[section]={[flag]:ok}
  if(!ok){safe.error=gpuError[op];continue}
  for(const key of ['gpu','version','model','backend']){
   if(typeof info[key]==='string'&&/^[\w .()+-]{1,120}$/.test(info[key]))safe[key]=info[key]
  }
  if(typeof info.loaded==='boolean')safe.loaded=info.loaded
 }
 return result
}

// Only fixed messages reach the OS. Never run a command, URL or model name
// received from a webpage. Closing the window or timing out denies access.
function confirmOnDesktop(scope,language,signal){
 if(process.platform!=='win32')return Promise.resolve(false)
 const en=language==='en',r03=scope==='r03'
 const action=r03?
  (en?'Use Cosmos for simulated wrist images and cuRobo for R03 and sample arm paths and detours on this PC. No cloud, Codex, editor access or physical robot control.':'Usar Cosmos para imágenes simuladas y cuRobo para trayectorias y desvíos de R03 y el brazo de ejemplo en este PC. Sin nube, Codex, acceso al editor ni control de un robot físico.'):
  scope==='vision'?
  (en?'Send the simulated wrist camera images and prompts to Codex for analysis. No editor tools.':'Enviar a Codex las fotos simuladas de la cámara y tus instrucciones para analizarlas. Sin herramientas de edición.'):
  (en?'Use Codex for chat, attached images and editing the open Easy Twin scene.':'Usar Codex para conversar, analizar imágenes adjuntas y editar la escena abierta de Easy Twin.')
 const title=r03?'Easy Twin · R03 · GPU':'Easy Twin · Codex'
 const question=r03?
  (en?'Allow this website to use the local GPU for robot simulation?':'¿Permitir a esta web usar la GPU local para simular robots?'):
  (en?'Allow this website to use Codex on this PC?':'¿Permitir a esta web usar Codex en este PC?')
 const message=[question,origin,'',action,'',
  en?'Only approve a connection you just requested.':'Acepta solo si acabas de solicitar la conexión.',
  ...r03?[]:[en?'This uses your Codex quota.':'Consume cuota de Codex.'],
  en?'Access expires after 30 minutes of inactivity.':'El acceso caduca tras 30 minutos de inactividad.'].join('\r\n')
 const script="Add-Type -AssemblyName System.Windows.Forms; $r=[System.Windows.Forms.MessageBox]::Show('"+message+"','"+title+"','YesNo','Question','Button2','DefaultDesktopOnly'); if ($r -ne 'Yes'){exit 1}"
 const exe=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
 return new Promise(done=>execFile(exe,['-NoProfile','-NonInteractive','-Command',script],
  {windowsHide:true,timeout:85000,signal},err=>done(!err)))
}

export function createConnector({approve=confirmOnDesktop,available=hasVision,vision=askVision,
 gpuAvailable=r03Available,gpu=runR03,now=Date.now,onIdle}={}){
 const grants=new Map()
 let prompting=false,blockedUntil=0,activity=now(),busy=false,gpuBusy=false
 function revoke(key){
  const g=grants.get(key)
  if(g){grants.delete(key);g.close?.();g.cancel?.abort();activity=now()}
 }
 function expire(){
  for(const [key,g] of grants)if(now()>=g.expires||g.alive&&!g.alive())revoke(key)
 }
 const server=createServer({requestTimeout:30000,headersTimeout:12000},async(req,res)=>{
  const {headers:h,method,url}=req
  const localPort=req.socket.localPort
  const send=(status,body)=>{
   if(!res.destroyed&&!res.headersSent)res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'}).end(body?JSON.stringify(body):undefined)
  }
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  if(h.host!=='127.0.0.1:'+localPort||h.origin!==origin||!routes.has(url))return send(403)
  res.setHeader('Access-Control-Allow-Origin',origin)
  res.setHeader('Vary','Origin')
  res.setHeader('Access-Control-Allow-Private-Network','true')
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization, X-Easy-Twin')
  if(method==='OPTIONS')return send(204)
  if(method!=='POST'||!/^application\/json(?:;\s*charset=utf-8)?$/i.test(h['content-type']||''))return send(403)
  const key=h.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1]
  const connecting=url==='/api/connect'
  expire()
  const grant=grants.get(key)
  if(!connecting){
   if(!grant)return send(401,{error:r03Paths.includes(url)?'R03_SESSION_EXPIRED':'Sesión finalizada. Vuelve a conectar Codex.'})
   if(!allowed[grant.scope].includes(url))return send(403)
   if(grant.scope==='r03'&&h['x-easy-twin']!=='codex-web')return send(403)
   grant.expires=now()+sessionTTL
   if(url==='/api/disconnect'){revoke(key);return send(200,{ok:true})}
   if(grant.scope==='editor')return bridge(req,res,localPort,true)
  }
  if(h['x-easy-twin']!=='codex-web')return send(403)
  const cancel=new AbortController()
  res.once('close',()=>cancel.abort())
  // A GPU grant never enters the Codex dispatcher. Disconnecting revokes
  // just this grant, cancels its worker and discards any in-flight result.
  if(!connecting&&grant.scope==='r03'){
   const op=url.slice('/api/r03/'.length)
   const fail=(status,error)=>send(status,{ok:false,error})
   const revoked=()=>cancel.signal.aborted||grants.get(key)!==grant||now()>=grant.expires
   let ownsWorker=false
   try{
    const {status,data}=await readR03(req,op)
    if(status)return fail(status,'R03_INVALID_REQUEST')
    if(revoked())return fail(401,'R03_SESSION_EXPIRED')
    if(gpuBusy)return fail(429,'R03_GPU_BUSY')
    gpuBusy=ownsWorker=true
    grant.cancel=cancel
    const reply=await gpu(op,data,cancel.signal)
    if(revoked())return fail(401,'R03_SESSION_EXPIRED')
    if(reply?.ok!==true){
     if(reply?.error==='R03 GPU busy')return fail(429,'R03_GPU_BUSY')
     return fail(503,reply?.error==='R03_NOT_INSTALLED'?'R03_NOT_INSTALLED':gpuError[op])
    }
    return send(200,{ok:true,data:op==='status'?publicStatus(reply.data):reply.data,ms:reply.ms})
   }catch{
    return revoked()?fail(401,'R03_SESSION_EXPIRED'):fail(503,gpuError[op])
   }finally{
    if(ownsWorker){grant.cancel=null;gpuBusy=false}
   }
  }
  let locked=false,consenting=false
  try{
   let length=0,chunks=[]
   for await (const chunk of req){
    if((length+=chunk.length)>(url==='/api/physical'?720000:2048))return send(413)
    chunks.push(chunk)
   }
   let data
   try{data=JSON.parse(Buffer.concat(chunks).toString())}catch{}
   if(!data||typeof data!=='object'||Array.isArray(data))return send(400)
   const language=data.language==='en'?'en':'es'
   if(connecting){
    const scope=data.scope
    if(typeof scope!=='string'||!Object.hasOwn(allowed,scope)||Object.keys(data).some(k=>!['scope','language'].includes(k)))return send(400)
    if(prompting||now()<blockedUntil||grants.size>=6)return send(429)
    if(!(scope==='r03'?gpuAvailable():available()))return send(503,{reason:'missing'})
    prompting=consenting=true
    const accepted=await approve(scope,language,cancel.signal)
    if(!accepted||cancel.signal.aborted){blockedUntil=now()+5000;return send(403,{reason:'denied'})}
    const session=scope==='editor'?openEditorSession(origin,localPort):{key:randomBytes(32).toString('base64url')}
    grants.set(session.key,{...session,scope,expires:now()+sessionTTL})
    activity=now()
    return send(200,{key:session.key,scope})
   }
   if(grants.get(key)!==grant)return send(401)
   if(busy)return send(429)
   busy=locked=true
   grant.cancel=cancel
   if(url==='/api/models')return send(200,await profileAction({action:'models',engine:'codex',language},cancel.signal))
   if(data.engine!=='codex'||Object.keys(data).some(k=>!['engine','prompt','model','language','image'].includes(k)))return send(400)
   const {image,prompt,model}=data
   return send(200,await vision({engine:'codex',image,prompt,model,language,signal:cancel.signal}))
  }catch(e){
   if(e instanceof VisionError)return send(e.status||400,{error:e.message})
   return send(502)
  }finally{
   if(consenting)prompting=false
   if(locked){grant.cancel=null;busy=false}
  }
 })
 const timer=setInterval(()=>{
  expire()
  if(!grants.size&&!prompting&&!busy&&!gpuBusy&&now()-activity>standby)onIdle?.(server)
 },5000)
 timer.unref()
 server.on('close',()=>{clearInterval(timer);for(const key of grants.keys())revoke(key)})
 return server
}

if(import.meta.main){
 const server=createConnector({onIdle:s=>s.close()})
 server.on('error',e=>{if(e.code!=='EADDRINUSE')process.exitCode=1})
 server.listen(port,'127.0.0.1')
}
