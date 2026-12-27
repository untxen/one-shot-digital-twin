import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {existsSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline'

const dir=fileURLToPath(new URL('./',import.meta.url))
const bundled=join(dirname(process.execPath),'../../python/python.exe')
const python=process.env.AXIS_PYTHON||(existsSync(bundled)?bundled:process.platform==='win32'?'python':'python3')
const active=new Map()
function reader(id){
 const child=spawn(python,['-u',join(dir,'signals.py')],{cwd:dir,stdio:['pipe','pipe','ignore'],windowsHide:true})
 let task,expiry
 function close(){
  if(!active.delete(id))return
  clearTimeout(expiry)
  if(task){clearTimeout(task.timer);task.reject(Error('Sesión de lectura cerrada. Comprueba Python y los conectores locales.'));task=null}
  child.stdin.end()
  setTimeout(()=>{if(child.exitCode===null)child.kill()},4000).unref()
 }
 child.on('error',close);child.on('exit',close);child.stdin.on('error',close)
 createInterface({input:child.stdout}).on('line',line=>{
  if(!task)return
  let data
  try{data=JSON.parse(line)}catch{return close()}
  clearTimeout(task.timer);const current=task;task=null
  if(data.error)current.reject(Error(data.error))
  else current.resolve(data)
 })
 const session={close,request(input){
  if(task)throw Error('Espera a que termine la lectura actual.')
  clearTimeout(expiry);expiry=setTimeout(close,90000).unref()
  return new Promise((resolve,reject)=>{
   task={resolve,reject,timer:setTimeout(close,15000).unref()}
   child.stdin.write(JSON.stringify(input)+'\n')
  })
 }}
 active.set(id,session)
 return session
}
export async function telemetry(req,res,port){
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Type','application/json; charset=utf-8')
 const reply=(status,data)=>{res.statusCode=status;res.end(JSON.stringify(data))}
 if(req.headers.origin!=='http://127.0.0.1:'+port||req.method!=='POST'||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(403,{error:'Solo se permite la aplicación local.'})
 try{
  let size=0;const bufs=[]
  for await(const buf of req){size+=buf.length;if(size>65536)throw Error('Demasiados datos.');bufs.push(buf)}
  const data=JSON.parse(Buffer.concat(bufs).toString())
  const {op,profile,node,sources,offset}=data
  if(op==='open'){
   if(!['mqtt','modbus','logix','ads','opcua'].includes(profile?.protocol)||!profile.address?.trim())throw Error('Perfil incompleto.')
   if(active.size>=8)throw Error('Máximo de ocho sesiones por servicio.')
   const id=randomUUID(),s=reader(id)
   try{await s.request({op,profile});return reply(200,{id})}catch(e){s.close();throw e}
  }
  const session=active.get(req.headers.authorization?.replace(/^Bearer /,''))
  if(!session)return reply(401,{error:'Vuelve a conectar el perfil.'})
  if(op==='close'){session.close();return reply(200,{closed:true})}
  if(op==='browse')return reply(200,await session.request({op,node,offset}))
  if(op==='read'&&Array.isArray(sources)&&sources.length<=64&&sources.every(k=>typeof k==='string'&&k.length>0&&k.length<=1024))return reply(200,await session.request({op,sources}))
  throw Error('Se admiten hasta 64 señales de lectura por perfil.')
 }catch(err){reply(400,{error:err.message})}
}
