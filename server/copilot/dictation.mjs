import {spawn} from 'node:child_process'
import {win32} from 'node:path'

// 16 kHz, mono, signed little-endian 16-bit samples. No WAV header.
const minBytes=8000,maxBytes=960000
class DictationError extends Error{
 constructor(status,message){super(message);this.status=status}
}
function checkSize(size){
 if(size>maxBytes)throw new DictationError(413,'El dictado admite hasta 30 segundos.')
 if(size<minBytes)throw new DictationError(400,'Habla al menos un cuarto de segundo antes de terminar el dictado.')
 if(size%2)throw new DictationError(400,'La muestra PCM de 16 bits está incompleta.')
}

// The command is constant. Only raw audio bytes cross stdin. SAPI receives a
// memory stream, never the default input device. Process multiple utterances
// through the end of the stream, including pauses between sentences.
const speechScript=String.raw`
$ErrorActionPreference = 'Stop'
try {
 Add-Type -AssemblyName System.Speech
 $available = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
 $lang = $available | Where-Object { $_.Culture.Name -eq $env:EASYTWIN_DICTATION } | Select-Object -First 1
 if ($null -eq $lang -and $env:EASYTWIN_DICTATION -eq 'en-US') {
  $lang = $available | Where-Object { $_.Culture.TwoLetterISOLanguageName -eq 'en' } | Select-Object -First 1
 }
 if ($null -eq $lang) { exit 2 }
 $recognizer = [System.Speech.Recognition.SpeechRecognitionEngine]::new($lang)
 $recognizer.LoadGrammar([System.Speech.Recognition.DictationGrammar]::new())
 $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000,
  [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
  [System.Speech.AudioFormat.AudioChannel]::Mono)
 $pcm = [System.IO.MemoryStream]::new()
 [Console]::OpenStandardInput().CopyTo($pcm)
 $pcm.Position = 0
 $recognizer.SetInputToAudioStream($pcm, $format)
 $words = [System.Collections.Generic.List[string]]::new()
 Register-ObjectEvent -InputObject $recognizer -EventName SpeechRecognized -SourceIdentifier phrase | Out-Null
 Register-ObjectEvent -InputObject $recognizer -EventName RecognizeCompleted -SourceIdentifier finish | Out-Null
 $recognizer.RecognizeAsync([System.Speech.Recognition.RecognizeMode]::Multiple)
 do {
  $e = Wait-Event -Timeout 40
  if ($null -eq $e) { exit 4 }
  Remove-Event -EventIdentifier $e.EventIdentifier
  if ($e.SourceIdentifier -eq 'phrase') { $words.Add($e.SourceEventArgs.Result.Text) }
 } until ($e.SourceIdentifier -eq 'finish')
 if ($e.SourceEventArgs.Error -or $e.SourceEventArgs.Cancelled) { exit 3 }
 $bytes = [System.Text.Encoding]::UTF8.GetBytes(($words -join ' '))
 [Console]::OpenStandardOutput().Write($bytes, 0, $bytes.Length)
} catch { exit 3 }
finally {
 if ($recognizer) { $recognizer.Dispose() }
 if ($pcm) { $pcm.Dispose() }
}
`
const unavailable=en=>new DictationError(503,en?'Could not start local dictation. Check English speech recognition in Windows or type your question.':'No se pudo iniciar el dictado local de Windows. Comprueba el reconocimiento de voz en español (España) o escribe la pregunta.')
const timeout=()=>new DictationError(504,'El dictado local tardó demasiado. Prueba con una frase más corta.')
let recognizing=false
export async function recognize(pcmBuffer,signal,language='es'){
 const english=language==='en'
 if(!Buffer.isBuffer(pcmBuffer))throw new DictationError(400,'Se esperaba audio PCM sin cabecera.')
 checkSize(pcmBuffer.length)
 if(process.platform!=='win32')throw unavailable(english)
 if(recognizing)throw new DictationError(429,'Ya hay un dictado en curso. Espera a que termine.')
 signal?.throwIfAborted()
 recognizing=true
 try{
  const exe=win32.join(process.env.SystemRoot||'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe')
  return await new Promise((resolve,reject)=>{
   const proc=spawn(exe,['-NoLogo','-NoProfile','-NonInteractive','-Command',speechScript],{
    shell:false,windowsHide:true,stdio:['pipe','pipe','ignore'],
    env:{...process.env,EASYTWIN_DICTATION:english?'en-US':'es-ES'}
   })
   let size=0,expired=false,failed=false
   const output=[]
   const abort=()=>proc.kill()
   const timer=setTimeout(()=>{expired=true;abort()},45000)
   signal?.addEventListener('abort',abort,{once:true})
   proc.on('error',()=>{failed=true})
   // A missing recognizer can close stdin before Node finishes sending PCM.
   proc.stdin.on('error',()=>{})
   proc.stdout.on('data',part=>{
    size+=part.length
    if(size>65536){failed=true;abort();return}
    output.push(part)
   })
   proc.on('close',code=>{
    clearTimeout(timer)
    signal?.removeEventListener('abort',abort)
    if(signal?.aborted)return reject(signal.reason)
    if(expired||code===4)return reject(timeout())
    if(code===2)return reject(new DictationError(503,english?'Install English speech recognition in Windows or type your question.':'Instala el reconocimiento de voz de español (España) en Windows o escribe la pregunta.'))
    if(failed||code!==0)return reject(unavailable(english))
    const text=Buffer.concat(output).toString('utf8').trim()
    if(!text)return reject(new DictationError(422,'Windows no distinguió ninguna frase. Acércate al micrófono o escribe la pregunta.'))
    resolve({text,engine:english?'Windows · System.Speech en':'Windows · System.Speech es-ES'})
   })
   proc.stdin.end(pcmBuffer)
  })
 }finally{recognizing=false}
}

function readPcm(req){
 if(req.headers['content-length']!==undefined)checkSize(Number(req.headers['content-length']))
 return new Promise((resolve,reject)=>{
  const chunks=[]
  let bytes=0
  const timer=setTimeout(()=>finish(new DictationError(408,'No se recibió el audio a tiempo.')),12000)
  function finish(error){
   clearTimeout(timer)
   req.off('data',data);req.off('end',end);req.off('aborted',aborted)
   if(error)reject(error)
   else resolve(Buffer.concat(chunks,bytes))
  }
  function data(chunk){
   bytes+=chunk.length
   if(bytes>maxBytes)return finish(new DictationError(413,'El dictado admite hasta 30 segundos.'))
   chunks.push(chunk)
  }
  function end(){
   try{checkSize(bytes)}catch(e){return finish(e)}
   finish()
  }
  function aborted(){finish(new DictationError(400,'Se interrumpió el envío de audio.'))}
  req.on('data',data);req.once('end',end);req.once('aborted',aborted)
 })
}

// This route is intentionally independent of the editor's MCP pairing and
// CORS options. The public website and the shared visitor server cannot use it.
let busy=false
export async function dictate(req,res,port,decode=recognize){
 const reply=(status,body)=>{
  if(res.destroyed||res.writableEnded)return
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
   'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'})
  res.end(JSON.stringify(body))
 }
 const fail=(status,error)=>{req.resume();reply(status,{error})}
 const host='127.0.0.1:'+port
 if(req.headers.host!==host||req.headers.origin!=='http://'+host)
  return fail(403,'El dictado está disponible solo en el editor local de este equipo.')
 if(req.method!=='POST'){res.setHeader('Allow','POST');return fail(405,'Usa POST para enviar el dictado.')}
 if(req.headers['content-type']?.toLowerCase()!=='application/octet-stream'||req.headers['content-encoding'])
  return fail(415,'Envía audio PCM S16LE mono a 16 kHz como application/octet-stream.')
 if(busy)return fail(429,'Ya hay un dictado en curso. Espera a que termine.')
 busy=true
 const controller=new AbortController()
 const abort=()=>controller.abort()
 res.once('close',abort)
 try{
  const pcm=await readPcm(req)
  // The client sends exactly one supported language. Keep legacy requests
  // in Spanish and never forward a raw header to a speech recognizer.
  const {text,engine}=await decode(pcm,controller.signal,req.headers['accept-language']==='en'?'en':'es')
  reply(200,{text,engine})
 }catch(e){
  if(e instanceof DictationError)fail(e.status,e.message)
  else fail(500,'No se pudo procesar el dictado local. Puedes escribir la pregunta.')
 }finally{res.off('close',abort);busy=false}
}
