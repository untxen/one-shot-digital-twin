// Add isolation only to this project's own document and workers. Query
// parameters are kept on the request, so deep links work on project Pages.
const isolatedPaths = new Set(
  ['', 'index.html', 'usd-worker.js', 'cpu-worker.js', 'openusd_pxr_wasm.js']
    .map(name => new URL(name, self.registration.scope).pathname)
)
self.addEventListener('install', e => e.waitUntil(self.skipWaiting()))
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  const request = e.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || !isolatedPaths.has(url.pathname)) return
  e.respondWith(fetch(request).then(response => {
    if (!response.ok || response.redirected) return response
    const headers = new Headers(response.headers)
    headers.set('Cross-Origin-Opener-Policy', 'same-origin')
    headers.set('Cross-Origin-Embedder-Policy', 'require-corp')
    headers.set('Cross-Origin-Resource-Policy', 'same-origin')
    return new Response(response.body, {
      status: response.status, statusText: response.statusText, headers
    })
  }))
})
