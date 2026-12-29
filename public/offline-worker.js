// The build injects the list of versioned local assets.
const files = __SIFT_STATIC_FILES__
const prefix = 'sift-offline-' + self.registration.scope + '-'
const cacheName = prefix + '__SIFT_CACHE_NAME__'

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    await cache.addAll(files.map(file => new URL(file,self.registration.scope)))
    await self.skipWaiting()
  })())
})
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return
  const index = new URL('./index.html', self.registration.scope).href
  const requested = new URL(event.request.url)
  const appRoot = new URL(self.registration.scope)
  const navigation = event.request.mode === 'navigate' && (requested.pathname === appRoot.pathname || requested.pathname === new URL(index).pathname)
  if (!navigation && !files.some(file => new URL(file,appRoot).href === requested.href)) return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    if (navigation) {
      try {
        const fresh = await fetch(event.request,{cache:'no-store'})
        if (fresh.ok) await cache.put(index,fresh.clone())
        return fresh
      } catch {
        return (await cache.match(index,{ignoreVary:true})) || Response.error()
      }
    }
    return (await cache.match(requested.href,{ignoreVary:true})) || fetch(event.request)
  })())
})
