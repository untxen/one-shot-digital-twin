// Exercise the real isolation service worker and WASM under a Pages-style
// project path. Loopback only, no internet or dist output needed.
const {chromium}=require('playwright')
const {build}=require('esbuild')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs/promises')
const {createServer}=require('node:http')
const prefix='/one-shot-digital-twin/'
const dir=path.resolve(__dirname,'../..')
const tools=require('../../assets/nvidia/effectors/index.json')
const remoteDir=process.env.EASYTWIN_REMOTE_ZIPS
;(async()=>{
 const output=await build({
  absWorkingDir:dir,entryPoints:{'usd-effector':'src/physical/usd-effector.js','usd-worker':'src/openusd/usd-worker.js',fflate:'fflate'},
  write:false,outdir:'dist',entryNames:'[name]',format:'esm',target:'es2022',
  platform:'browser',splitting:true,bundle:true,external:['node:*']
 })
 const bundles=new Map(output.outputFiles.map(f=>[path.basename(f.path),Buffer.from(f.contents)]))
 const errors=[]
 const server=createServer(async(req,res)=>{
  try{
   const url=req.url.split('?')[0],file=url.slice(prefix.length)
   const send=(type,body)=>{res.setHeader('content-type',type);res.end(body)}
   if(url.startsWith(prefix)&&req.method==='GET'){
    if(!file)return send('text/html','<!doctype html><link rel="icon" href="data:,"><title>OpenUSD</title>')
    if(file==='isolation.js')return send('text/javascript',await fs.readFile(path.join(dir,'src/editor/isolation.js')))
    if(bundles.has(file))return send('text/javascript',bundles.get(file))
    if(/^openusd_pxr_wasm\.(js|wasm)$/.test(file))
     return send(file.endsWith('wasm')?'application/wasm':'text/javascript',await fs.readFile(path.join(dir,'node_modules/@openusd-wasm/core/dist',file)))
    if(/^effectors\/[a-z0-9-]+\.zip$/.test(file)){
     const name=path.basename(file,'.zip')
     const root=tools[name]?.remote?remoteDir:path.join(dir,'assets/nvidia/effectors')
     return send('application/zip',await fs.readFile(path.join(root,name+'.zip')))
    }
   }
   errors.push('Unexpected request '+url)
  }catch(err){errors.push(err.message)}
  res.writeHead(404);res.end()
 })
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']})
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const c=await browser.newContext()
  const p=await c.newPage()
  p.on('pageerror',err=>errors.push(err.message))
  p.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  const base='http://127.0.0.1:'+server.address().port+prefix
  await p.goto(base+'?panel=station')
  assert.equal(await p.evaluate(()=>crossOriginIsolated),false)
  await p.evaluate(async()=>{
   await navigator.serviceWorker.register('./isolation.js',{scope:'./'})
   await navigator.serviceWorker.ready
  })
  await p.waitForFunction(()=>navigator.serviceWorker.controller!==null)
  await p.reload()
  assert.ok(await p.evaluate(()=>crossOriginIsolated&&!!SharedArrayBuffer))
  const ids=Object.keys(tools).filter(id=>!tools[id].remote||remoteDir)
  for(const id of process.argv.length>2?process.argv.slice(2):ids){
   const counts=await p.evaluate(async ({id,root})=>{
    const {loadUSDTool,cloneUSDTool,releaseUSDTool}=await import('./usd-effector.js')
    await loadUSDTool(id,root?async()=>{
     const {unzipSync}=await import('./fflate.js')
     const res=await fetch('./effectors/'+id+'.zip')
     return {files:unzipSync(new Uint8Array(await res.arrayBuffer())),path:root}
    }:undefined)
    const group=cloneUSDTool(id)
    const result={meshes:0,joints:0,materials:0}
    group.traverse(o=>{
     if(o.isMesh){
      result.meshes++
      for(const m of [o.material].flat())if(m.userData.path)result.materials++
     }
     if(o.userData.joint)result.joints++
    })
    releaseUSDTool(group)
    return result
   },{id,root:tools[id].remote&&tools[id].root})
   assert.ok(counts.meshes>0&&counts.joints>0&&counts.materials>0)
   console.log(id,counts)
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close();server.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
