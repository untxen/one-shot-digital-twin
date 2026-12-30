// The link starts a fixed local application. No URL parameters, user data,
// session ID or credentials are passed through the OS protocol handler.
export const webCodex=globalThis.location?.origin==='https://untxen.github.io'&&location.pathname.startsWith('/one-shot-digital-twin/')
export const connectorBase='http://127.0.0.1:4296'
export const connectorGuide='https://github.com/untxen/one-shot-digital-twin/blob/main/docs/CODEX-WEB.md'
const english=()=>document.documentElement.lang==='en'
const t=(es,en)=>english()?en:es
const expired=()=>t('La conexión ha caducado. Pulsa «Conectar mi Codex».','Connection expired. Click “Connect my Codex”.')
const offline=()=>t('Permite abrir Easy Twin y acceder al equipo local. Si es la primera vez, instala el conector de Windows.','Allow Easy Twin to open and access this computer. Install the Windows connector once if needed.')
function send(path,data,key,signal){
 if(!webCodex)throw Error('Easy Twin')
 return fetch(connectorBase+'/api/'+path,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
  referrerPolicy:'no-referrer',targetAddressSpace:'loopback',signal,
  headers:{'Content-Type':'application/json','X-Easy-Twin':'codex-web',...(key?{Authorization:'Bearer '+key}:{})},
  body:JSON.stringify(data)})
}
export async function connectWebCodex(scope,signal){
 if(!webCodex||window.top!==window.self)throw Error(t('Abre Easy Twin en su propia pestaña.','Open Easy Twin in its own tab.'))
 const data={scope,language:english()?'en':'es'}
 const limit=AbortSignal.timeout(105000)
 const stop=signal?AbortSignal.any([signal,limit]):limit
 let r,started=0
 while(!r){
  try{r=await send('connect',data,'',stop)}
  catch(e){
   if(stop.aborted)throw Error(t('Conexión cancelada o caducada.','Connection canceled or timed out.'))
   if(!started){
    started=Date.now()
    const launch=document.createElement('a')
    launch.href='easytwin-codex://open'
    launch.click()
   }
   if(Date.now()-started>12000)throw Error(offline())
   await new Promise(resolve=>setTimeout(resolve,650))
  }
 }
 if(r.status===403)throw Error(t('Conexión no autorizada.','Connection was not authorized.'))
 if(r.status===429)throw Error(t('Revisa la autorización en Windows o vuelve a intentarlo en unos segundos.','Check the Windows permission dialog or retry in a few seconds.'))
 if(scope==='r03'&&r.status===400)throw Error(t('Actualiza el conector de Easy Twin en este PC para usar R03.','Update the Easy Twin connector on this PC to use R03.'))
 if(scope==='r03'&&r.status===503)throw Error('R03_NOT_INSTALLED')
 if(r.status===503)throw Error(t('No se encontró Codex. Abre Codex e inicia sesión en este equipo.','Codex was not found. Open Codex and sign in on this PC.'))
 const value=r.ok?await r.json():{}
 if(value.scope!==scope||!/^[a-zA-Z0-9_-]{43}$/.test(value.key||''))throw Error(offline())
 return value
}
// R03 has its own capability. Never reuse the editor or vision credentials.
export function createWebGPU(){
 let key=''
 function disconnect(){
  const previous=key
  key=''
  if(previous)send('disconnect',{},previous,AbortSignal.timeout(2500)).catch(()=>{})
 }
 return {
  get linked(){return !!key},
  disconnect,
  async connect(signal){
   if(key)return
   const session=await connectWebCodex('r03',signal)
   key=session.key
   if(signal.aborted){disconnect();signal.throwIfAborted()}
  },
  async request(op,data,signal){
   if(!key)throw Error('R03_SESSION_EXPIRED')
   const current=key
   let r
   try{r=await send('r03/'+op,data,current,signal)}
   catch(e){signal?.throwIfAborted()}
   if(!r||r.status===401||r.status===403||current!==key){
    if(current===key)key=''
    throw Error('R03_SESSION_EXPIRED')
   }
   if(r.status===429)throw Error('R03_GPU_BUSY')
   const reply=await r.json().catch(()=>({}))
   if(!r.ok||!reply.ok)throw Error(reply.error||'R03_INVALID_REQUEST')
   return reply
  }
 }
}
let visionKey=''
export const visionLinked=()=>!!visionKey
export async function linkVision(signal){
 const {key}=await connectWebCodex('vision',signal)
 visionKey=key
}
export function unlinkVision(){
 const key=visionKey
 visionKey=''
 if(key)send('disconnect',{},key,AbortSignal.timeout(2500)).catch(()=>{})
}
export async function webVision(path,data,signal){
 if(!visionKey)throw Error(expired())
 const key=visionKey
 let r
 try{r=await send(path,data,key,signal)}
 catch(e){
  signal?.throwIfAborted()
  if(key===visionKey)visionKey=''
  throw Error(expired())
 }
 if(r.status===401||r.status===403){
  if(key===visionKey)visionKey=''
  throw Error(expired())
 }
 if(r.status===429)throw Error(t('Espera a que termine la consulta.','Wait for the current request to finish.'))
 const out=await r.json().catch(()=>({}))
 if(!r.ok)throw Error(out.error||t('Comprueba tu sesión de Codex en el equipo.','Check your Codex sign-in on this PC.'))
 return out
}
