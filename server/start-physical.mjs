import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'

const port=process.env.PORT||'4288'
const base='http://127.0.0.1:'+port
const page=base+'/physical.html'
async function ready(){
 try{
  const result=await fetch(base+'/api/physical',{signal:AbortSignal.timeout(1400),redirect:'error'})
  return result.ok&&(await result.json()).physical===true
 }catch{return false}
}
const running=await ready()
if(!running){
 process.env.PORT=port
 await import('./server.mjs')
 let wait=0
 while(!await ready()){
  if(wait++>=20)throw Error('Easy Twin · '+page)
  await delay(120)
 }
}
console.log('Physical AI · '+page)
if(!process.argv.includes('--no-browser')&&process.platform==='win32')
 spawn('explorer.exe',[page],{windowsHide:true,stdio:'ignore'}).unref()
