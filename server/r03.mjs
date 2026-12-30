import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline'

const local=rel=>fileURLToPath(new URL('../'+rel,import.meta.url))
const python=process.env.EASYTWIN_GPU_PYTHON||local('.r03/py312/'+(process.platform==='win32'?'Scripts/python.exe':'bin/python'))
export const r03Available=()=>existsSync(python)&&existsSync(local('tools/physical-ai/worker.py'))
const limits=Object.freeze({status:2048,vision:4000000,plan:65536,replan:65536})
export const r03Operations=Object.freeze(Object.keys(limits))

const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
const only=(v,names)=>Object.keys(v).every(k=>names.includes(k))
const number=(v,max)=>Number.isFinite(v)&&Math.abs(v)<=max
const vector=(v,n=3,max=30)=>Array.isArray(v)&&v.length===n&&v.every(x=>number(x,max))
function obstacle(v){
 return object(v)&&only(v,['center','size','yaw'])&&vector(v.center)&&vector(v.size)&&
  v.size.every(x=>x>0)&&(!Object.hasOwn(v,'yaw')||number(v.yaw,360))
}
// Both callers share the same bounded input schema. Python also checks
// decoded frame dimensions, model output and simulated joint limits.
function valid(op,v){
 if(!object(v))return false
 if(op==='status')return Object.keys(v).length===0
 if(op==='vision'){
  if(!only(v,['image','prompt','task'])||(Object.hasOwn(v,'task')&&v.task!=='describe')||
     typeof v.image!=='string'||typeof v.prompt!=='string'||
     !v.prompt.trim()||v.prompt.length>500||v.prompt.includes('<|')||v.prompt.includes('|>'))return false
  const prefix=/^data:image\/(?:png|jpeg);base64,/.exec(v.image)
  if(!prefix)return false
  const encoded=v.image.slice(prefix[0].length)
  return encoded.length%4===0&&/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded)
 }
 if(!Array.isArray(v.obstacles)||v.obstacles.length<1||v.obstacles.length>64||!v.obstacles.every(obstacle))return false
 if(op==='replan'){
  const arm=v.model==='arm',axes=arm?5:6,limit=arm?110:360
  return (arm||v.model==='r03')&&only(v,['model','q','goalQ','obstacles'])&&
   vector(v.q,axes,limit)&&vector(v.goalQ,axes,limit)
 }
 return op==='plan'&&only(v,['q','pick','place','yaw','placeYaw','obstacles'])&&
  vector(v.q,6,360)&&vector(v.pick)&&vector(v.place)&&number(v.yaw,180)&&number(v.placeYaw,180)
}
export async function readR03(req,op){
 if(!r03Operations.includes(op))return {status:404}
 const chunks=[]
 let bytes=0
 if(Number(req.headers['content-length'])>limits[op])return {status:413}
 for await(const part of req){
  if((bytes+=part.length)>limits[op])return {status:413}
  chunks.push(part)
 }
 try{
  const data=JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if(valid(op,data))return {data}
 }catch{}
 return {status:400}
}
let child,pending,idle
function finish(reply){
 const current=pending
 if(!current)return
 pending=null
 current.signal?.removeEventListener('abort',closeR03)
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
export function runR03(operation,data,signal){
 if(signal?.aborted)return {ok:false,error:'R03 GPU worker stopped'}
 if(pending)return {ok:false,error:'R03 GPU busy'}
 if(!r03Available())return {ok:false,error:'R03_NOT_INSTALLED'}
 clearTimeout(idle)
 if(!child)start()
 return new Promise(resolve=>{
  pending={resolve,signal,timeout:setTimeout(closeR03,['plan','replan'].includes(operation)?300000:120000)}
  signal?.addEventListener('abort',closeR03,{once:true})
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
 try{
  const {status,data}=await readR03(req,op)
  if(status)return respond(status,{ok:false,error:status===404?'Unknown operation':status===413?'Payload too large':'Invalid local R03 request'})
  const cancel=new AbortController()
  res.once('close',()=>cancel.abort())
  const reply=await runR03(op,data,cancel.signal)
  respond(reply.ok?200:503,reply)
 }catch{respond(400,{ok:false,error:'Invalid local R03 request'})}
}
