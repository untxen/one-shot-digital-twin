// OpenUSD WASM 0.0.17 passes /C:/... to worker_threads. Normalize its worker path
// for the Node test process only. Leave installed modules and browser code intact.
import {registerHooks} from 'node:module'
if(process.platform==='win32'){
 registerHooks({load(url,context,next){
  const res=next(url,context)
  if(!url.endsWith('/openusd_pxr.js'))return res
  return {...res,source:Buffer.from(res.source).toString().replace('return decodeURIComponent(url.pathname);','return decodeURIComponent(url.pathname).replace(/^\\/([A-Za-z]:)/,"$1");')}
 }})
}
