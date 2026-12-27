// Some static hosts discard the _headers file. Apply isolation only to this
// app's entry document and its workers, with no storage or external requests.
self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url)
 if(url.origin!==self.location.origin||req.method!=='GET'||!['/','/index.html','/usd-worker.js','/openusd_pxr_wasm.js'].includes(url.pathname))return
 e.respondWith(fetch(req).then(r=>{
  if(!r.ok||r.redirected)return r
  const headers=new Headers(r.headers)
  headers.set('Cross-Origin-Opener-Policy','same-origin')
  headers.set('Cross-Origin-Embedder-Policy','require-corp')
  headers.set('Cross-Origin-Resource-Policy','same-origin')
  return new Response(r.body,{status:r.status,statusText:r.statusText,headers})
 }))
})
