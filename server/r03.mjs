import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline'

const local=rel=>fileURLToPath(new URL('../'+rel,import.meta.url))
const python=process.env.EASYTWIN_GPU_PYTHON||local('.r03/py312/'+(process.platform==='win32'?'Scripts/python.exe':'bin/python'))
let child,pending,idle
function finish(reply){
 const current=pending
 if(!current)return
 pending=null
 clearTimeout(current.timeout)
 current.resolve(reply)
 idle=setTimeout(closeR03,2*60*1000)
 idle.unref()
}
export function closeR03(){
 const proc=child
 child=null
 if(proc)proc.kill()
 finish({ok:false,error:'R03 GPU worker stopped'})
 clearTimeout(idle)
}
function start(){
 const proc=spawn(python,['-u','-X','utf8',local('tools/physical-ai/worker.py')],{
  cwd:local('tools/physical-ai/'),env:{...process.env,PYTHONUTF8:'1',PYTHONNOUSERSITE:'1'},
  windowsHide:true,stdio:['pipe','pipe','inherit']
 })
 child=proc
 createInterface({input:proc.stdout}).on('line',line=>{
  if(child!==proc)return
  try{finish(JSON.parse(line))}catch{closeR03()}
 })
 const died=()=>{if(child===proc)closeR03()}
 proc.on('error',died);proc.stdin.on('error',died);proc.on('exit',died)
}
function run(operation,data){
 if(pending)return {ok:false,error:'R03 GPU busy'}
 if(!existsSync(python))return {ok:false,error:'R03_NOT_INSTALLED'}
 clearTimeout(idle)
 if(!child)start()
 return new Promise(resolve=>{
  pending={resolve,timeout:setTimeout(closeR03,operation==='plan'?300000:120000)}
  child.stdin.write(JSON.stringify({operation,data})+'\n')
 })
}
export async function r03API(req,res,port){
 const respond=(code,body)=>{
  if(res.destroyed)return
  res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
  res.end(JSON.stringify(body))
 }
 if(req.method!=='POST'||req.headers.origin!=='http://127.0.0.1:'+port||
    req.headers['content-type']!=='application/json'||req.headers['x-easytwin']!=='R03')
  return respond(403,{ok:false,error:'Local editor only'})
 const op=req.url.slice('/api/r03/'.length)
 if(!['status','vision','plan'].includes(op))return respond(404,{ok:false,error:'Unknown operation'})
 const chunks=[]
 let bytes=0
 try{
  for await(const part of req){
   bytes+=part.length
   if(bytes>(op==='vision'?4000000:65536))return respond(413,{ok:false,error:'Payload too large'})
   chunks.push(part)
  }
  const data=JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error()
  if(op==='vision'&&(typeof data.prompt!=='string'||data.prompt.length>500||typeof data.image!=='string'))throw Error()
  const reply=await run(op,data)
  respond(reply.ok?200:503,reply)
 }catch{respond(400,{ok:false,error:'Invalid local R03 request'})}
}
