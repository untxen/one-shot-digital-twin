import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'

const port=process.env.PORT||'4293'
const base='http://127.0.0.1:'+port
const page=base+'/?demo=factory&panel=r03&play=0'
const root=fileURLToPath(new URL('../.r03/',import.meta.url))
if(!process.env.EASYTWIN_GPU_PYTHON&&!existsSync(root+'py312/'+(process.platform==='win32'?'Scripts/python.exe':'bin/python'))){
 console.error('Falta el entorno GPU de R03. Consulta tools/physical-ai/README.md.')
 process.exit(1)
}
async function ready(){
 try{
  const res=await fetch(base+'/api/r03/status',{method:'GET',redirect:'error',signal:AbortSignal.timeout(1200)})
  return res.status===403&&(await res.json()).error==='Local editor only'
 }catch{return false}
}
if(!(await ready())){
 process.env.PORT=port
 await import('./server.mjs')
 for(let i=0;!(await ready());i++){
  if(i>=30)throw Error('Easy Twin · '+page)
  await delay(120)
 }
}
console.log('Easy Twin · R03 · '+page)
if(!process.argv.includes('--no-browser')&&process.platform==='win32')
 spawn('explorer.exe',[page],{windowsHide:true,stdio:'ignore'}).unref()
