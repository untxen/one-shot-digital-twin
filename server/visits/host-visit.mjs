// Only the local editor imports this module. The public endpoint is always a
// separate, ephemeral visitor server, never a proxy to Codex or the editor.
import {fork,spawn} from 'node:child_process'
import {createHash,timingSafeEqual} from 'node:crypto'
import {createReadStream,constants} from 'node:fs'
import {access,lstat,stat} from 'node:fs/promises'
import {delimiter,dirname,isAbsolute,join} from 'node:path'
import {createInterface} from 'node:readline'
import {fileURLToPath} from 'node:url'
import {quickOrigin,startVisit} from './visita.mjs'

const modulePath=fileURLToPath(import.meta.url)
const twoHours=2*60*60*1000
// Windows x64, Cloudflare 2026.12.2, verified against the signed distribution.
const bundledHash='6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264'
const errors={
 missing:'Instala cloudflared en este equipo o usa la copia que incluye el conector de Cloudflare.',
 mismatch:'No se pudo verificar el conector de Cloudflare incluido. Vuelve a descomprimir la copia original.',
 failed:'No se pudo abrir la conexión de Cloudflare. Comprueba la red e inténtalo de nuevo.',
 expired:'La invitación ha caducado.',
 timeout:'Cloudflare no devolvió el enlace a tiempo. Prueba de nuevo.',
 closed:'Se ha cerrado la visita.',
 busy:'Otra pestaña de este equipo está compartiendo una visita.'
}
class VisitError extends Error{
 constructor(status,key){super(errors[key]||errors.failed);this.status=status}
}

// No executable, URL, arguments or directory can be passed by the browser.
export async function connectorFile({folder=join(dirname(modulePath),'../../host'),platform=process.platform,path=process.env.PATH||''}={}){
 if(platform==='win32'){
  const file=join(folder,'cloudflared.exe')
  let info
  try{info=await lstat(file)}catch(e){if(e.code!=='ENOENT')throw Error('mismatch')}
  if(info){
   try{
    const root=await lstat(folder)
    if(!root.isDirectory()||root.isSymbolicLink()||!info.isFile()||info.isSymbolicLink()||info.size>64*1024*1024)throw Error()
    const hash=createHash('sha256')
    for await(const part of createReadStream(file,{highWaterMark:1024*1024}))hash.update(part)
    if(hash.digest('hex')!==bundledHash)throw Error()
   }catch{throw Error('mismatch')}
   return file
  }
 }
 for(const dir of path.split(delimiter)){
  if(!isAbsolute(dir)||platform==='win32'&&!/^[a-z]:[\\/]/i.test(dir))continue
  const file=join(dir,platform==='win32'?'cloudflared.exe':'cloudflared')
  try{
   if(!(await stat(file)).isFile())continue
   await access(file,constants.X_OK)
   return file
  }catch{}
 }
 throw Error('missing')
}

const cleanEnv=()=>Object.fromEntries(Object.entries(process.env)
 .filter(([k])=>/^(PATH|HOME|USERPROFILE|TEMP|TMP|SYSTEMROOT|APPDATA|LOCALAPPDATA|LANG|WINDIR|SSL_CERT_FILE|SSL_CERT_DIR)$/i.test(k)))

// On Windows a forcibly closed terminal may terminate the editor without
// running its exit handlers. A small IPC guard owns the connector and shuts
// it down on parent disconnect as well as on normal, timed or explicit stop.
export async function guard(local,channel=process,resolveFile=connectorFile,launch=spawn){
 let stopped=false,connector,timer
 const send=data=>{if(channel.connected)channel.send(data,err=>{if(err)stop()})}
 function stop(){
  if(stopped)return
  stopped=true
  clearTimeout(timer)
  if(connector?.pid&&connector.exitCode===null&&connector.signalCode===null)connector.kill('SIGKILL')
  if(channel.connected)channel.disconnect()
 }
 channel.once('disconnect',stop)
 for(const event of ['SIGINT','SIGTERM','SIGHUP','exit'])channel.once(event,stop)
 if(!channel.connected||!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(local))return stop()
 timer=setTimeout(stop,twoHours).unref()
 try{
  const file=await resolveFile()
  if(stopped||!channel.connected)return stop()
  connector=launch(file,['tunnel','--no-autoupdate','--url',local],{
   cwd:dirname(file),shell:false,windowsHide:true,stdio:['ignore','pipe','pipe'],env:cleanEnv()
  })
  connector.once('error',stop);connector.once('exit',stop)
  let announced=false
  for(const stream of [connector.stdout,connector.stderr]){
   const lines=createInterface({input:stream})
   lines.on('error',stop)
   lines.on('line',line=>{
    if(stopped||announced)return
    const origin=quickOrigin(line)
    if(origin){announced=true;send({origin})}
   })
  }
 }catch(e){
  if(!stopped)send({error:['mismatch','missing'].includes(e.message)?e.message:'failed'})
  stop()
 }
}
if(process.send&&process.argv[1]===modulePath&&process.argv[2]==='--guard')guard(process.argv[3])

function openConnector(local,ready,fail){
 const manager=fork(modulePath,['--guard',local],{
  stdio:['ignore','ignore','ignore','ipc'],windowsHide:true,execArgv:[],env:cleanEnv()
 })
 const ended=new Promise(resolve=>{
  manager.once('error',()=>{resolve();fail('failed')})
  manager.once('exit',()=>{resolve();fail('failed')})
 })
 manager.on('message',message=>{
  const url=message?.origin
  if(typeof url==='string'&&url.length<=110&&quickOrigin(url)===url)ready(url)
  else fail(message?.error==='missing'||message?.error==='mismatch'?message.error:'failed')
 })
 return {close(){if(manager.connected)manager.disconnect();return ended}}
}

const limit=256
function body(req){
 return new Promise((resolve,reject)=>{
  const parts=[]
  let bytes=0
  const done=err=>{
   clearTimeout(timer)
   req.off('data',data);req.off('end',done);req.off('aborted',abort)
   if(err)return reject(err)
   try{
    const value=JSON.parse(Buffer.concat(parts).toString('utf8'))
    if(!value||Object.keys(value).length!==2||!['start','stop','status'].includes(value.action)||
     typeof value.owner!=='string'||!/^[a-f0-9]{64}$/i.test(value.owner))throw Error()
    resolve({action:value.action,owner:Buffer.from(value.owner,'hex')})
   }catch{reject(400)}
  }
  const timer=setTimeout(()=>done(408),5000)
  const abort=()=>done(400)
  function data(part){
   if((bytes+=part.length)>limit)return done(413)
   parts.push(part)
  }
  req.on('data',data);req.once('end',done);req.once('aborted',abort);req.once('error',abort)
 })
}

export function createVisitHost({launch=openConnector,lifetime=twoHours,timeout=60000}={}){
 let current,closed=false
 function end(session,reason=new VisitError(409,'closed')){
  if(!session||session.closed)return session?.closing
  session.closed=true
  clearTimeout(session.timer)
  session.reject(reason)
  session.closing=(async()=>{
   await session.bound
   await Promise.allSettled([session.connector?.close(),session.room?.close()])
   session.owner.fill(0)
   if(current===session)current=null
  })()
  return session.closing
 }
 function begin(owner){
  const s=current={owner,expires:performance.now()+lifetime}
  s.ready=new Promise((resolve,reject)=>{s.resolve=resolve;s.reject=reject})
  s.timer=setTimeout(()=>end(s,new VisitError(504,'timeout')),timeout).unref()
  s.bound=Promise.resolve().then(async()=>{
   if(s.closed)return
   s.room=await startVisit({port:0})
   if(s.closed)return
   s.connector=launch(s.room.local,origin=>{
    if(s.closed||s.active)return
    if(typeof origin!=='string'||origin.length>110||quickOrigin(origin)!==origin){
     end(s,new VisitError(503,'failed'));return
    }
    s.room.useProxy(origin)
    clearTimeout(s.timer)
    s.active=true
    s.timer=setTimeout(()=>end(s,new VisitError(410,'expired')),Math.max(1,s.expires-performance.now())).unref()
    s.resolve()
   },key=>end(s,new VisitError(503,key)))
  }).catch(()=>{end(s,new VisitError(503,'failed'))})
  return s
 }
 async function handle(req,res,port){
  function reply(status,result){
   if(res.destroyed||res.writableEnded)return
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'})
   res.end(JSON.stringify(result))
  }
  function fail(status,error){req.resume();reply(status,{error})}
  const h=req.headers,host='127.0.0.1:'+port
  if(req.url!=='/api/visits'||req.socket.remoteAddress!=='127.0.0.1'||h.host!==host||h.origin!=='http://'+host||
   h['sec-fetch-site']&&h['sec-fetch-site']!=='same-origin'||
   ['host','origin'].some(k=>req.headersDistinct[k]?.length!==1))return fail(403,'Abre el editor local en este PC para compartir la visita.')
  if(req.method!=='POST'){res.setHeader('Allow','POST');return fail(405,'Usa POST.')}
  if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(h['content-type']||'')||
   req.headersDistinct['content-type']?.length!==1||h['content-encoding'])return fail(415,'Se esperaba JSON.')
  if(Number(h['content-length'])>limit)return fail(413,'Solicitud demasiado grande.')
  try{
   const {action,owner}=await body(req)
   if(closed||res.destroyed)return fail(503,errors.closed)
   if(current&&!timingSafeEqual(current.owner,owner))return fail(409,errors.busy)
   if(action==='stop'){await end(current);return reply(200,{active:false})}
   if(action==='start'){
    const existing=current,s=existing||begin(owner)
    const cancel=()=>{if(!existing&&!s.active)end(s)}
    res.once('close',cancel)
    try{await s.ready}finally{res.off('close',cancel)}
    if(s.closed)throw new VisitError(409,'closed')
   }
   const s=current
   if(!s||s.closed)return reply(200,{active:false})
   if(!s.active)return reply(200,{active:false,starting:true})
   reply(200,{active:true,url:s.room.url,invite:s.room.invite,remaining:Math.max(0,Math.ceil((s.expires-performance.now())/1000))})
  }catch(e){
   if(e instanceof VisitError)return fail(e.status,e.message)
   fail([400,408,413].includes(e)?e:500,'No se pudo procesar la solicitud de visita.')
  }
 }
 return {handle,shutdown(){closed=true;return end(current)}}
}
