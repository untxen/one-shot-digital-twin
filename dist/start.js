async function start() {
  // A hosting origin can serve multiple independent projects. Limit the
  // service worker to the subdirectory containing this script.
  try {
    const scope = new URL('./', import.meta.url)
    const marker = 'axis-isolation-v2:' + scope.pathname
    if (window.crossOriginIsolated) sessionStorage.removeItem(marker)
    else if (window.top === window && location.protocol === 'https:' &&
      'serviceWorker' in navigator && !sessionStorage.getItem(marker)) {
      const ready = async () => {
        const worker = new URL('./isolation.js', scope)
        await navigator.serviceWorker.register(worker, {scope: scope.href})
        const ours = () => navigator.serviceWorker.controller?.scriptURL === worker.href
        if (!ours()) await new Promise(resolve => {
          const check = () => {
            if (ours()) {
              navigator.serviceWorker.removeEventListener('controllerchange', check)
              resolve()
            }
          }
          navigator.serviceWorker.addEventListener('controllerchange', check)
          check()
        })
        return true
      }
      if (await Promise.race([ready(), new Promise(r => setTimeout(() => r(false), 5000))])) {
        sessionStorage.setItem(marker, '1')
        location.reload()
        return
      }
    }
  } catch {
    // When storage or workers are disabled, the editor has a compatibility reader.
  }
  await import('./main.js?v=1.0.0-r18')
}
start().catch(e=>{
  console.error(e)
  const message=document.createElement('main')
  message.textContent='Easy Twin could not load. Reload the page to try again.'
  document.body.replaceChildren(message)
}).finally(()=>document.documentElement.removeAttribute('data-starting'))
