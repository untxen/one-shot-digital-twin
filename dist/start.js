async function start(){
 try{
  if(!crossOriginIsolated&&window.top===window&&'serviceWorker' in navigator&&location.protocol==='https:'&&!sessionStorage.getItem('axis-isolation')){
   sessionStorage.setItem('axis-isolation','1')
   const ready=async()=>{
    await navigator.serviceWorker.register('./isolation.js')
    await navigator.serviceWorker.ready
    if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}))
    return true
   }
   if(await Promise.race([ready(),new Promise(r=>setTimeout(()=>r(false),2200))])){location.reload();return}
  }
 }catch{}
 await import('./main.js')
}
start()
