// Separate process and port. The visitor server has no imports from the
// editor bridge, the filesystem API for USD files, or industrial connectors.
import {createServer} from 'node:http'
import {randomBytes,timingSafeEqual} from 'node:crypto'
import {createReadStream,existsSync,readFileSync,readdirSync} from 'node:fs'
import {join,delimiter,isAbsolute,resolve,extname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {parseArgs} from 'node:util'
import {createInterface} from 'node:readline'
import {factoryFrame} from '../../src/visits/peer-state.js'

const root=fileURLToPath(new URL('../../dist/',import.meta.url))
const names=new Set(['index.html','start.js','isolation.js','main.js','voice.js','style.css',
 'axis.svg','inter.woff2','plant.bin','operario.glb','operaria.glb','simready.txt','credits.txt','cpu-worker.js',
 'bvh-worker.js','usd-worker.js','openusd_pxr_wasm.js','openusd_pxr_wasm.wasm'])
for(const name of ['satin','coat','fibre','wall','concrete','wood','lift','jack','liftlabel','jacklabel']){
 for(const map of ['diff','nor_gl','rough'])names.add('pbr-'+name+'-'+map+'.jpg')
}
const types={'.bin':'application/octet-stream','.glb':'model/gltf-binary','.jpg':'image/jpeg','.html':'text/html; charset=utf-8',
 '.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.woff2':'font/woff2','.wasm':'application/wasm','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8'}
const maxBytes=12*1024,ttl=2*60*60*1000,silence=12_000
const maxPcm=8000,voiceExpiry=500
const chatLifetime=5*60_000,chatLimit=40,chatPage=12
const starts=[{x:1.55,y:-8.92,yaw:70,pitch:-9},{x:4.25,y:-8.92,yaw:-70,pitch:-9}]
const protection={
 'Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Embedder-Policy':'require-corp',
 'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff',
 'X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow',
 'Permissions-Policy':'camera=(), microphone=(self), geolocation=()',
 'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self' blob:; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
}
function readAssets(){
 const assets=new Map()
 for(const f of readdirSync(root,{withFileTypes:true})){
  if(f.isFile()&&(names.has(f.name)||/^part-[A-Z0-9]{8}\.js$/.test(f.name)))assets.set('/'+f.name,join(root,f.name))
 }
 for(const name of ['index.html','main.js','start.js','style.css','plant.bin']){
  if(!assets.has('/'+name))throw Error('Falta dist/'+name+'. Genera la aplicación con pnpm build.')
 }
 const index=readFileSync(assets.get('/index.html'),'utf8')
 if(!index.includes('<head>'))throw Error('Plantilla de visita incompatible.')
 // Never flash the editor before the module sets its visitor-only state.
 const html=index.replace('<head>','<head><meta name="easy-twin-visit" content="1"><style>body:not(.visitMode){visibility:hidden!important}</style>')
 return {html,assets}
}
function originURL(text){
 let u
 try{u=new URL(text)}catch{throw Error('Indica el origen HTTPS completo.')}
 if(u.protocol!=='https:'||u.username||u.password||!/^https:\/\/[a-z\d.-]+(?::\d+)?\/?$/i.test(text))
  throw Error('Usa un origen HTTPS sin credenciales, ruta, parámetros ni fragmento.')
 return u
}
function bucket(now,perSecond,burst){
 let t=now(),n=burst
 return time=>{
  n=Math.min(burst,n+(time-t)*perSecond/1000);t=time
  if(n<1)return false
  n--
  return true
 }
}
function cleanName(value){
 if(typeof value!=='string'||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(value))return null
 const text=value.normalize('NFC').trim().replace(/ +/g,' ')
 if([...text].length>28)return null
 return /^\p{Cf}*$/u.test(text)?'':text
}
function chatText(value){
 if(typeof value!=='string'||/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(value))return ''
 const text=value.normalize('NFC').trim()
 return [...text].length<=280&&!/^[\p{Cf}\s]*$/u.test(text)?text:''
}
function valid(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||typeof value.id!=='string'||
   !/^[a-zA-Z0-9_-]{20,72}$/.test(value.id))return false
 const keys=Object.keys(value)
 if(value.leave===true)return keys.length===2
 if('name' in value&&cleanName(value.name)===null)return false
 // Only built-in avatars are selectable. Never accept a model URL or an
 // arbitrary transform. Heights are integral centimetres on the wire.
 if('avatar' in value){
  if(!['robot','male','female'].includes(value.avatar))return false
  if(value.avatar==='robot'){if('height' in value)return false}
  else if(!Number.isInteger(value.height)||value.height<140||value.height>215)return false
 }else if('height' in value)return false
 if('since' in value&&(!Number.isSafeInteger(value.since)||value.since<0))return false
 if(value.join===true)return keys.every(k=>['id','join','name','avatar','height','since'].includes(k))
 if('session' in value&&(!Number.isSafeInteger(value.session)||value.session<1))return false
 const {x,y,yaw,pitch,wave=0,voice=false,audio=''}=value
 if(typeof voice!=='boolean'||typeof audio!=='string')return false
 if(audio){
  if(!voice||audio.length%4||!/^[a-zA-Z\d+/]+={0,2}$/.test(audio))return false
  const bytes=Buffer.byteLength(audio,'base64')
  if(!bytes||bytes%2||bytes>maxPcm)return false
 }
 return keys.every(k=>['id','x','y','yaw','pitch','wave','name','avatar','height','voice','audio','session','since','chat'].includes(k))&&
  [x,y,yaw,pitch].every(Number.isFinite)&&x>=-14.765&&x<=19.765&&Math.abs(y)<=9.765&&
  Math.abs(yaw)<=360&&Math.abs(pitch)<=83&&Number.isInteger(wave)&&wave>=0&&wave<=0xffffffff
}
// Ephemeral mono PCM is relayed to the current peer at most once. Capping the
// queue by playback time as well as age avoids delayed speech after a stall.
function dropAudio(p,until=Infinity){
 if(!p)return
 while(p.queue.length&&p.queue[0].until<=until){
  const {pcm,timer}=p.queue.shift()
  p.bytes-=pcm.length
  clearTimeout(timer)
  pcm.fill(0)
 }
}
function enqueue(p,audio,time){
 const pcm=Buffer.from(audio,'base64')
 while(p.queue.length&&(p.bytes+pcm.length>2*maxPcm||p.queue.length>=12)){
  dropAudio(p,p.queue[0].until)
 }
 const until=time+voiceExpiry
 const timer=setTimeout(()=>dropAudio(p,until),voiceExpiry).unref()
 p.queue.push({pcm,until,timer})
 p.bytes+=pcm.length
}
function drain(p){
 if(!p.queue.length)return ''
 const audio=Buffer.concat(p.queue.map(q=>q.pcm))
 dropAudio(p)
 const encoded=audio.toString('base64')
 audio.fill(0)
 return encoded
}
const link=(origin,secret)=>origin+'/?walk=1#visit='+secret
function equalAuth(header,expected){
 const given=Buffer.from(header||'')
 return given.length===expected.length&&timingSafeEqual(expected,given)
}

// For tests, provide port:0 and an optional monotonic clock. The clock
// controls the real-time invitation timeout and the shared factory timeline.
export async function startVisit({port=4188,origin,now=()=>performance.now()}={}){
 const {html,assets}=readAssets()
 let external=origin?originURL(origin):null
 const secret=randomBytes(32).toString('base64url'),auth=Buffer.from('Bearer '+secret)
 const occupants=new Map(),expires=now()+ttl,roomLimit=bucket(now,60,90)
 const messages=[]
 let local,authority,epoch,session=0,sequence=0
 function leave(id){
  if(!occupants.has(id))return
  // An old in-flight POST must not reach a replacement visitor, even when
  // one of the seats gets reused before the next browser poll.
  messages.length=0
  for(const p of occupants.values()){
   dropAudio(p);p.voice=false;p.sent.clear();p.session=++session
  }
  occupants.delete(id)
 }
 function prune(time){
  while(messages.length&&time-messages[0].at>=chatLifetime)messages.shift()
  for(const [id,p] of occupants){
   if(time-p.at>=silence||time>=expires)leave(id)
   else{
    for(const [mid,at] of p.sent){
     if(time-at<chatLifetime)break
     p.sent.delete(mid)
    }
    if(time-p.at>=voiceExpiry)p.voice=false
    dropAudio(p,time)
   }
  }
 }
 function sendChat(self,peer,chat,time){
  const id=typeof chat?.id==='string'&&/^[\w-]{20,72}$/.test(chat.id)&&!occupants.has(chat.id)?chat.id:''
  if(!id||!Object.keys(chat).every(k=>['id','text','session'].includes(k)))return {id,status:'invalid'}
  if(!peer||chat.session!==peer.session)return {id,status:'alone'}
  if(self.sent.has(id))return {id,status:'ok'}
  const text=chatText(chat.text)
  if(!text)return {id,status:'invalid'}
  if(!self.allowChat(time))return {id,status:'limited'}
  self.sent.set(id,time)
  messages.push({seq:++sequence,id,slot:self.slot,name:self.name,text,at:time})
  if(messages.length>chatLimit)messages.shift()
  return {id,status:'ok'}
 }
 function receive(body,reply){
  const time=now()
  prune(time)
  if(time>=expires)return reply(410)
  let msg
  try{msg=JSON.parse(body)}catch{return reply(400)}
  if(!valid(msg))return reply(400)
  if(!msg.audio&&!('chat' in msg)&&Buffer.byteLength(body)>768)return reply(413)
  const {id}=msg
  if(msg.leave){
   leave(id)
   return reply(200,{left:true})
  }
  let self=occupants.get(id)
  const peer=[...occupants].find(([key])=>key!==id)?.[1]
  if(!self){
   if(occupants.size>=2)return reply(409)
   const slot=peer?.slot===1?2:1
   self={slot,session:++session,sent:new Map(),allowChat:bucket(now,1,4),
    pose:{...starts[slot-1],wave:0},name:'Visitante '+slot,appearance:{avatar:'robot'},
    rate:bucket(now,18,12),voice:false,bytes:0,queue:[]}
   occupants.set(id,self)
   epoch??=time
  }
  if(!self.rate(time))return reply(429)
  if('name' in msg)self.name=cleanName(msg.name)||'Visitante '+self.slot
  if('avatar' in msg)self.appearance=msg.avatar==='robot'?{avatar:'robot'}:{avatar:msg.avatar,height:msg.height}
  if(!msg.join){
   const {x,y,yaw,pitch,wave=self.pose.wave}=msg
   self.pose={x,y,yaw,pitch,wave}
  }
  self.at=time
  self.voice=msg.voice===true&&(msg.session===undefined||msg.session===peer?.session)
  const connected=self.voice&&peer?.voice
  if(!connected){dropAudio(self);dropAudio(peer)}
  else if(msg.audio)enqueue(self,msg.audio,time)
  const result={slot:self.slot,frame:factoryFrame(time-epoch),
   remaining:Math.ceil((expires-time)/1000),
   peer:peer?{slot:peer.slot,session:peer.session,...peer.pose,...peer.appearance,name:peer.name,voice:peer.voice,
    audio:connected?drain(peer):'',age:(time-peer.at)/1000}:null}
  if('chat' in msg)result.chatAck=sendChat(self,peer,msg.chat,time)
  const since=msg.since??0
  if(peer&&messages.length&&messages.at(-1).seq>since){
   result.messages=[]
   for(const {at,...entry} of messages){
    if(entry.seq<=since)continue
    result.messages.push({...entry,age:(time-at)/1000})
    if(result.messages.length===chatPage)break
   }
  }
  if(msg.join){
   result.self={...self.pose,...self.appearance,name:self.name}
   result.invite=external?link(external.origin,secret):null
  }
  reply(200,result)
 }
 const server=createServer({maxHeaderSize:8192,requestTimeout:8000,headersTimeout:8000,
  connectionsCheckingInterval:2000,keepAliveTimeout:5000},(req,res)=>{
  const h=req.headers
  function reply(status,result){
   if(res.writableEnded||res.destroyed)return
   res.writeHead(status,{...protection,'Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8',
    ...(status===429?{'Retry-After':'1'}:{}),...(!req.complete&&status>=400?{Connection:'close'}:{})})
   res.end(JSON.stringify(result||{error:status}))
  }
  // Only an explicitly configured origin may use the proxy. The tunnel can
  // preserve the visitor-facing Host or replace it with our loopback address.
  const direct=h.host===authority,proxied=external&&h.host===external.host
  if(!direct&&!proxied)return reply(403)
  if(h.origin!==undefined&&!(direct&&h.origin===local)&&!(external&&h.origin===external.origin))return reply(403)
  if(now()>=expires)return reply(410)
  if(req.url==='/visit'){
   if(req.method!=='POST')return reply(405)
   if(!h.origin||!equalAuth(h.authorization,auth))return reply(403)
   if(!roomLimit(now()))return reply(429)
   if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(h['content-type']||'')||h['content-encoding'])return reply(415)
   if(Number(h['content-length'])>maxBytes)return reply(413)
   const chunks=[]
   let size=0
   req.on('data',b=>{
    size+=b.length
    if(size>maxBytes){reply(413);return}
    chunks.push(b)
   })
   req.on('error',()=>reply(400))
   req.on('end',()=>{if(size<=maxBytes)receive(Buffer.concat(chunks).toString('utf8'),reply)})
   return
  }
  if(req.method!=='GET'&&req.method!=='HEAD')return reply(404)
  const pathname=req.url.split('?',1)[0],index=pathname==='/'||pathname==='/index.html'
  const path=assets.get(pathname)
  if(!index&&!path)return reply(404)
  res.writeHead(200,{...protection,'Cache-Control':index?'no-store':'no-cache',
   'Content-Type':index?types['.html']:types[extname(path)]})
  if(req.method==='HEAD')return res.end()
  if(index)return res.end(html)
  const stream=createReadStream(path)
  res.on('close',()=>stream.destroy())
  stream.on('error',()=>res.destroy()).pipe(res)
 })
 server.maxConnections=64
 server.listen(port,'127.0.0.1')
 await once(server,'listening')
 authority='127.0.0.1:'+server.address().port
 local='http://'+authority
 const clean=setInterval(()=>prune(now()),2000).unref()
 return {
  local,url:link(local,secret),
  get invite(){return external?link(external.origin,secret):null},
  useProxy(text){
   if(external)throw Error('Ya se configuró el origen del servidor.')
   external=originURL(text)
  },
  async close(){
   clearInterval(clean)
   for(const id of occupants.keys())leave(id)
   if(server.listening)await new Promise(r=>{server.close(r);server.closeAllConnections()})
  }
 }
}

export function quickOrigin(line){
 return line.match(/https:\/\/[a-z\d]+(?:-[a-z\d]+)+\.trycloudflare\.com(?=[\s|/]|$)/i)?.[0]
}
function cloudflared(){
 const name=process.platform==='win32'?'cloudflared.exe':'cloudflared'
 const program=(process.env.PATH||'').split(delimiter).filter(isAbsolute)
  .map(dir=>join(dir,name)).find(candidate=>existsSync(candidate))
 if(!program)throw Error('Falta cloudflared en PATH. Consulta VISITAS.md para instalarlo en el anfitrión o prueba node visita.mjs.')
 return program
}
// The tunnel is always started after a successful bind. In particular, if a
// different program occupies the port it can never be shared accidentally.
function launchTunnel(exe,room,onReady,onExit){
 const env=Object.fromEntries(Object.entries(process.env)
  .filter(([k])=>/^(PATH|HOME|USERPROFILE|TEMP|TMP|SYSTEMROOT|APPDATA|LOCALAPPDATA|LANG|WINDIR|SSL_CERT_FILE|SSL_CERT_DIR)$/i.test(k)))
 const child=spawn(exe,['tunnel','--url',room.local],{stdio:['ignore','pipe','pipe'],windowsHide:true,env})
 const pending=setTimeout(()=>{
  console.error('Cloudflare no ha devuelto un enlace temporal. Comprueba tu conexión y revisa VISITAS.md.')
  onExit(1)
 },60_000)
 for(const stream of [child.stdout,child.stderr]){
  createInterface({input:stream}).on('line',line=>{
   const url=quickOrigin(line)
   if(!url||room.invite)return
   clearTimeout(pending)
   room.useProxy(url)
   onReady()
  })
 }
 child.once('error',()=>{
  console.error('No se pudo ejecutar cloudflared. Comprueba la instalación.')
  clearTimeout(pending);onExit(1)
 })
 child.once('exit',code=>{
  clearTimeout(pending)
  if(!room.invite)console.error('No se creó la invitación. Verifica cloudflared y su configuración según VISITAS.md.')
  onExit(code||0)
 })
 return ()=>{clearTimeout(pending);child.kill()}
}
function showLinks(room){
 console.log('\nPara entrar desde este PC abre el enlace local.\n'+room.url)
 if(room.invite)console.log('\nInvitación por HTTPS. Comparte en privado este enlace completo con una sola persona.\n'+room.invite)
 else console.log('\nSolo en este PC. Abre otra pestaña con el mismo enlace para ver al segundo robot.')
 console.log('\nLa sala dura dos horas como máximo. Pulsa Ctrl+C para terminar la visita antes.')
}
async function main(){
 const {values}=parseArgs({options:{
  quick:{type:'boolean'},origin:{type:'string'},open:{type:'boolean'},help:{type:'boolean'}
 }})
 if(values.help){
  console.log('node visita.mjs [--quick | --origin https://nodo.red.ts.net] [--open]\nSin opciones, solo se puede acceder desde este PC. --quick crea una URL de prueba pública mediante cloudflared. --origin admite un proxy HTTPS configurado previamente. --open abre la pestaña local en Windows.')
  return
 }
 if(values.quick&&values.origin!==undefined)throw Error('Elige --quick o --origin.')
 if(values.origin!==undefined)originURL(values.origin)
 const executable=values.quick?cloudflared():null
 const room=await startVisit({origin:values.origin})
 let tunnel,closing=false
 const timeout=setTimeout(()=>{console.log('La invitación ha caducado.');finish(0)},ttl)
 function finish(code){
  if(closing)return
  closing=true;clearTimeout(timeout)
  tunnel?.()
  process.exitCode=code
  room.close().then(()=>console.log('Sala cerrada.'))
 }
 process.once('SIGINT',()=>finish(0))
 process.once('SIGTERM',()=>finish(0))
 process.once('SIGHUP',()=>finish(0))
 function ready(){
  showLinks(room)
  if(values.open&&process.platform==='win32'){
   const start=spawn(join(process.env.SystemRoot,'explorer.exe'),[room.url],{stdio:'ignore',windowsHide:true})
   start.once('error',()=>console.error('Abre el enlace local indicado en la consola.'))
   start.unref()
  }
 }
 if(executable){
  console.log('Creando un enlace temporal mediante Cloudflare. El acceso a las dos plazas requiere la invitación.')
  tunnel=launchTunnel(executable,room,ready,finish)
 }else ready()
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 main().catch(e=>{
  console.error(e.code==='EADDRINUSE'?'El puerto local 4188 está ocupado. Cierra la visita anterior.':e.message)
  process.exitCode=1
 })
}
