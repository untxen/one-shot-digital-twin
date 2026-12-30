import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createReadStream} from 'node:fs'
import {lstat,mkdir,open,readdir,rmdir,unlink} from 'node:fs/promises'
import {join,resolve,win32} from 'node:path'
import {fileURLToPath} from 'node:url'
import {inflateRawSync} from 'node:zlib'
import {recognize} from './dictation.mjs'

const directory=fileURLToPath(new URL('../../.speech',import.meta.url))
const model='ggml-small-q5_1.bin'
// whisper.cpp b5907, x64 CPU. The model and runtime are optional local files,
// never web assets. Pin every file, including the two upstream licenses.
const files={
 'ggml-base.dll':'8d39c07aa87336605b9f635a620dca54717a05ee469a0a8360a98548c13f79f0',
 'ggml-cpu-alderlake.dll':'ad8f82b0844638d32ae3430164253c2959c6ced3df91dfe537bf4a4659a78192',
 'ggml-cpu-cannonlake.dll':'ee77279108cabd969f343d59e1b276cd4865e253fd9a95ff2964a3ffc8deb1e1',
 'ggml-cpu-cascadelake.dll':'5fc36128c3fd4bdd9695a15a6fb107f0ddae8dfdfff5ebeb2c164cb86fab6c44',
 'ggml-cpu-haswell.dll':'4f73242546d21ac9d969d7f0b65b59425b6735f200a282217e4bcdb1241b7412',
 'ggml-cpu-icelake.dll':'0c81fb0c1eb667d16704db6769746452204765948e0acccf5a4ac0c24d48de87',
 'ggml-cpu-sandybridge.dll':'7359322839c10611644a5f4905ae2bf94727f0d75199f7952c0156bbc07428a4',
 'ggml-cpu-skylakex.dll':'1677c24c9dfc47e78af1a23151c39d7275198bc6195c6d3c6b303ab845527d48',
 'ggml-cpu-sse42.dll':'12750ca1f363f89aac65897eec07e263f529fd4935d0ee12922663c7904b95e2',
 'ggml-cpu-x64.dll':'c693e520294a5c4c664676d32a5adbd4dd4afc737abd7f722299833d46807ad1',
 'ggml-small-q5_1.bin':'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb',
 'ggml.dll':'854b3c776bf7b5dfe12dc64206a81fece241582d49adff87346b934e1f006361',
 'whisper-cli.exe':'5d6dfed3346283b7deda6059540903c9fcffb438bdb9691dbbef8703215e74ab',
 'whisper.dll':'9b97c86cc0980bf630c673916b2ab7a3f8f591bc8ed59361210d21d111b61e79',
 'whisper.LICENSE':'b5d65a59060e68c4ff940e1eddfa6f94b2d68fdf58ed7f4dd57721c997e35e9d',
 'whispercpp.LICENSE':'94f29bbed6a22c35b992c5c6ebf0e7c92f13b836b90f36f461c9cf2f0f1d010d'
}
async function verify(folder,signal){
 const root=await lstat(folder)
 if(!root.isDirectory()||root.isSymbolicLink())throw Error('La carpeta de dictado debe ser un directorio local.')
 const entries=await readdir(folder,{withFileTypes:true})
 if(entries.length!==Object.keys(files).length||entries.some(e=>!e.isFile()||!Object.hasOwn(files,e.name)))
  throw Error('La carpeta de dictado tiene archivos adicionales o incompletos.')
 for(const [name,sha] of Object.entries(files)){
  signal?.throwIfAborted()
  const file=join(folder,name)
  const stat=await lstat(file)
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size>190085487)throw Error('Archivo de dictado inesperado.')
  const digest=createHash('sha256')
  for await(const part of createReadStream(file,{signal,highWaterMark:1024*1024}))digest.update(part)
  if(digest.digest('hex')!==sha)throw Error('El archivo '+name+' no coincide con la versión esperada.')
 }
}

export function pcmWave(pcm){
 const wav=Buffer.alloc(44+pcm.length)
 wav.write('RIFF',0);wav.writeUInt32LE(36+pcm.length,4)
 wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16)
 wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
 wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28)
 wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34)
 wav.write('data',36);wav.writeUInt32LE(pcm.length,40)
 pcm.copy(wav,44)
 return wav
}

async function whisper(pcm,signal,lang){
 await verify(directory,signal)
 signal?.throwIfAborted()
 const root=process.env.SystemRoot||'C:\\Windows'
 // In b5907, "-otxt -of -" directs the text to stdout, while "-f -"
 // reads the WAV from stdin. Neither stream has a path on disk.
 const args=['-m',join(directory,model),'-ng','-t','3','-l',lang,'-nt','-np','-otxt','-of','-','-f','-']
 return new Promise((resolve,reject)=>{
  const child=spawn(join(directory,'whisper-cli.exe'),args,{
   cwd:directory,shell:false,windowsHide:true,stdio:['pipe','pipe','ignore'],
   env:{SystemRoot:root,WINDIR:root,PATH:win32.join(root,'System32'),OMP_NUM_THREADS:'3'}
  })
  const chunks=[]
  let failed=false,size=0
  const abort=()=>{failed=true;child.kill()}
  const timer=setTimeout(abort,60000)
  signal?.addEventListener('abort',abort,{once:true})
  child.on('error',()=>{failed=true})
  child.stdin.on('error',()=>{failed=true})
  child.stdout.on('data',part=>{
   size+=part.length
   if(size>65536)return abort()
   chunks.push(part)
  })
  child.on('close',code=>{
   clearTimeout(timer)
   signal?.removeEventListener('abort',abort)
   if(signal?.aborted)return reject(signal.reason)
   const text=Buffer.concat(chunks).toString('utf8').replace(/\[BLANK_AUDIO\]/ig,' ').replace(/\s+/g,' ').trim()
   if(failed||code!==0||!text)return reject(Error('Whisper no pudo transcribir el audio.'))
   resolve({text,engine:'Whisper.cpp · small-q5_1 '+lang})
  })
  child.stdin.end(pcmWave(pcm))
 })
}

export async function localDictation(pcm,signal,language='es'){
 const lang=language==='en'?'en':'es'
 signal?.throwIfAborted()
 if(process.platform==='win32'&&process.arch==='x64'){
  try{return await whisper(pcm,signal,lang)}
  catch{signal?.throwIfAborted()}
 }
 return recognize(pcm,signal,lang)
}

// Optional, explicitly invoked installation. The HTTP server never downloads
// a model. Only this pinned CPU archive and the listed release files are used.
const archiveSHA='ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b'
const downloads=[
 [model,190085487,'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin'],
 ['whispercpp.LICENSE',1078,'https://raw.githubusercontent.com/ggml-org/whisper.cpp/b5907/LICENSE'],
 ['whisper.LICENSE',1063,'https://raw.githubusercontent.com/openai/whisper/main/LICENSE']
]
// The pinned archive uses deflated local records with inline lengths.
// Never pass an archive-provided path to a file operation.
export function extractRuntime(zip){
 if(createHash('sha256').update(zip).digest('hex')!==archiveSHA)throw Error('El ZIP de whisper.cpp no coincide con la versión esperada.')
 const needed=new Set(Object.keys(files).filter(name=>/\.(dll|exe)$/.test(name)))
 const runtime=new Map()
 for(let offset=0;zip.readUInt32LE(offset)===0x04034b50;){
  if(zip.readUInt16LE(offset+6)!==0||zip.readUInt16LE(offset+8)!==8)throw Error('El formato del ZIP no coincide.')
  const len=zip.readUInt16LE(offset+26)
  const entry=zip.toString('utf8',offset+30,offset+30+len)
  const start=offset+30+len+zip.readUInt16LE(offset+28)
  offset=start+zip.readUInt32LE(offset+18)
  if(!entry.startsWith('Release/'))continue
  const name=entry.slice('Release/'.length)
  if(!needed.delete(name))continue
  const data=inflateRawSync(zip.subarray(start,offset),{maxOutputLength:2097152})
  if(createHash('sha256').update(data).digest('hex')!==files[name])throw Error('Archivo inesperado en el ZIP de whisper.cpp.')
  runtime.set(name,data)
 }
 if(needed.size)throw Error('Faltan bibliotecas de whisper.cpp.')
 return runtime
}

async function* download(url,length){
 const signal=AbortSignal.timeout(20*60*1000)
 let target=new URL(url)
 for(let hop=0;hop<6;hop++){
  const allowed=['github.com','githubusercontent.com','huggingface.co','hf.co']
  if(target.protocol!=='https:'||target.port||target.username||target.password||
     !allowed.some(d=>target.hostname===d||target.hostname.endsWith('.'+d)))throw Error('Redirección de descarga inesperada.')
  const response=await fetch(target,{redirect:'manual',signal,credentials:'omit'})
  if([301,302,303,307,308].includes(response.status)&&response.headers.has('location')){
   await response.body?.cancel()
   target=new URL(response.headers.get('location'),target)
   continue
  }
  if(response.status!==200){await response.body?.cancel();throw Error('Descarga no disponible. Código HTTP '+response.status+'.')}
  let received=0
  for await(const part of response.body){
   received+=part.length
   if(received>length)throw Error('Descarga mayor de lo previsto.')
   yield part
  }
  if(received!==length)throw Error('Descarga incompleta.')
  return
 }
 throw Error('Demasiadas redirecciones.')
}

async function install(){
 if(process.platform!=='win32'||process.arch!=='x64')throw Error('El motor opcional requiere Windows y Node.js x64.')
 if(Number(process.versions.node.split('.')[0])<22)throw Error('Necesitas Node.js 22 o posterior.')
 try{await mkdir(directory)}
 catch(e){
  if(e.code!=='EEXIST')throw Error('No se pudo crear .speech junto al editor.')
  try{await verify(directory)}
  catch{throw Error('Ya existe una carpeta .speech diferente o incompleta. Se ha conservado intacta. Revisa su contenido y renómbrala antes de repetir la instalación.')}
  console.log('La instalación de Whisper ya está completa y verificada.')
  return
 }
 const created=new Map()
 async function save(name,parts){
  const target=join(directory,name)
  const handle=await open(target,'wx')
  try{
   created.set(target,await handle.stat({bigint:true}))
   const hash=createHash('sha256')
   for await(const part of parts){hash.update(part);await handle.writeFile(part)}
   if(hash.digest('hex')!==files[name])throw Error('El archivo '+name+' no coincide con la versión esperada.')
  }finally{await handle.close()}
 }
 try{
  console.log('Descargando whisper.cpp para CPU desde GitHub…')
  const pieces=[]
  for await(const part of download('https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip',9168428))pieces.push(part)
  const runtime=extractRuntime(Buffer.concat(pieces))
  for(const [name,size,url] of downloads){
   console.log('Descargando y verificando '+name+'…')
   await save(name,download(url,size))
  }
  for(const [name,data] of runtime)await save(name,[data])
  await verify(directory)
  console.log('Dictado preparado. Abre el paseo individual en el editor local y pulsa V.')
 }catch(e){
  // Only remove files we created, provided they still have the same identity.
  for(const [target,original] of created){
   try{
    const now=await lstat(target,{bigint:true})
    if(now.isFile()&&now.dev===original.dev&&now.ino===original.ino)await unlink(target)
   }catch{}
  }
  try{await rmdir(directory)}catch{}
  throw e
 }
}
if(process.argv[2]==='--install'&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 install().catch(e=>{
  console.error('No se pudo preparar el dictado. '+(e.message==='fetch failed'?'Comprueba tu conexión con GitHub y Hugging Face.':e.message))
  process.exitCode=1
 })
}
