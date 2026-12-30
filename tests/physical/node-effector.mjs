// Browser-worker adapter for the real OpenUSD module. Give each WASM worker
// an independent process, as terminating a worker_thread with live Emscripten
// pthreads can crash Node 24 on Windows. Fixtures stay offline.
import '../openusd/node-usd.mjs'
import {readFile} from 'node:fs/promises'
import {fork} from 'node:child_process'

if(!process.argv.includes('--usd-worker')){
 const originalFetch=globalThis.fetch
 globalThis.crossOriginIsolated=true
 globalThis.Worker=class{
  constructor(url){
   if(!url.pathname.endsWith('/usd-worker.js'))throw Error('Unexpected worker '+url)
   this.worker=fork(new URL(import.meta.url),['--usd-worker'],{
    windowsHide:true,serialization:'advanced',
    execArgv:['--disable-wasm-trap-handler','--no-wasm-tier-up','--liftoff-only']
   })
   this.worker.on('message',data=>{
    this.worker.unref();this.worker.channel?.unref()
    this.onmessage({data})
   })
   this.worker.on('error',error=>this.onerror(error))
   this.worker.on('exit',code=>{if(!this.done)this.onerror(Error('Worker exited early · '+code))})
  }
  postMessage(data){this.worker.ref();this.worker.channel?.ref();this.worker.send(data)}
  terminate(){this.done=true;this.worker.kill()}
 }
 globalThis.fetch=async (url,...args)=>{
  if(!/^\.\/effectors\/[a-z0-9-]+\.zip$/.test(String(url)))return originalFetch(url,...args)
  return new Response(await readFile(new URL('../../assets/nvidia/'+url,import.meta.url)))
 }
}else{
 // Match the dedicated web worker's compute limit. In Node the Emscripten
 // runtime queries os.cpus() instead of navigator.hardwareConcurrency.
 const os=(await import('node:os')).default
 const cpus=os.cpus()
 os.cpus=()=>cpus.slice(0,1)
 globalThis.self={postMessage:data=>process.send(data)}
 await import('../../src/openusd/usd-worker.js')
 process.on('disconnect',()=>process.exit(0))
 process.on('message',data=>self.onmessage({data}))
}
