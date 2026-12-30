import {spawnSync} from 'node:child_process'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createInterface} from 'node:readline/promises'

// Per-user URL association. The fixed command contains no URL placeholders.
// Node starts only the Easy Twin connector. Browser data arrives over HTTP.
const root=fileURLToPath(new URL('../../',import.meta.url))
const script=join(root,'server','start-web-codex.mjs')
const key='HKCU\\Software\\Classes\\easytwin-codex'
const handler=key+'\\shell\\open\\command'
const command='"'+process.execPath+'" "'+script+'"'
const label='URL:Easy Twin Codex'
const [mode,accept]=process.argv.slice(2)
function reg(...args){
 const result=spawnSync(join(process.env.SystemRoot,'System32','reg.exe'),args,{encoding:'utf8',windowsHide:true})
 if(result.error)throw result.error
 if(result.status!==0&&args[0]!=='query')throw Error('Windows no ha podido actualizar la asociación.')
 return result.status===0?result.stdout:null
}
function read(place,name){
 const out=reg('query',place,...(name?['/v',name]:['/ve']))
 return out?.match(/REG_SZ\s+([^\r\n]+)/)?.[1]?.trim()
}
const owner='EasyTwin.WebCodex.2'
function state(){
 if(reg('query',key)===null){
  if(reg('query','HKCR\\easytwin-codex')!==null)throw Error('El protocolo ya pertenece a otra aplicación.')
  return false
 }
 const current=read(handler)
 if(read(key,'Owner')!==owner||!current?.endsWith('" "'+script+'"')||read(key)!==label)
  throw Error('El enlace ya pertenece a otra copia o aplicación. No se ha modificado.')
 return current
}
async function run(){
 if(process.platform!=='win32'||!['install','remove','status'].includes(mode))throw Error('Se requiere Windows.')
 const old=state()
 if(mode==='status'){
  console.log(old||'Sin registrar.')
  if(old!==command)process.exitCode=2
  return
 }
 const remove=mode==='remove'
 if(remove&&!old){console.log('Sin registrar.');return}
 if(!remove&&(!existsSync(script)||command.includes('%')||root.startsWith('\\\\')||Number(process.versions.node.split('.')[0])<24))
  throw Error('Usa Node.js 24+ y una copia local de Easy Twin en una ruta sin el signo de porcentaje.')
 console.log('Easy Twin · Codex en este equipo\n'+root)
 console.log(remove?'Se quitará el enlace de Windows para esta copia.':'El botón web abrirá el conector bajo demanda. Solo acepta solicitudes de https://untxen.github.io con autorización por sesión. No se inicia con Windows.')
 if(accept!=='confirmed'){
  const rl=createInterface({input:process.stdin,output:process.stdout})
  const answer=await rl.question(remove?'¿Quitar el enlace? [S/N] ':'¿Registrar el enlace para este usuario? [S/N] ')
  rl.close()
  if(answer.trim().toUpperCase()!=='S')return
 }
 if(state()!==old)throw Error('La asociación cambió durante la operación.')
 if(remove){
  reg('delete',key,'/f')
  console.log('Enlace retirado. Cierra las sesiones activas desde la web.')
  return
 }
 reg('add',key,'/ve','/t','REG_SZ','/d',label,'/f')
 reg('add',key,'/v','Owner','/t','REG_SZ','/d',owner,'/f')
 reg('add',handler,'/ve','/t','REG_SZ','/d',command,'/f')
 reg('add',key,'/v','URL Protocol','/t','REG_SZ','/d','','/f')
 if(state()!==command)throw Error('No se pudo verificar el enlace de Windows.')
 console.log('Conector registrado para este usuario. Conserva la carpeta en su ubicación.')
}
run().catch(e=>{console.error(e.message);process.exitCode=1})
