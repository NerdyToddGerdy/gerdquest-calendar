// GerdQuest Calendar service worker (offline play, issue #94). The build fills
// in the placeholders (scripts/offline.ts) and writes this as sw.js at the
// site root. No third-party requests, no analytics, nothing about saves:
// saves stay in localStorage and never pass through here.
//
// - Pages (navigations): network first, so an online player always gets the
//   latest build; offline, the cached copy of the page.
// - The app shell (scripts, styles, fonts, icons): precached at install, then
//   cache first (names are content-hashed, or change with VERSION).
// - Campaign packs (packs/...): content-hashed, so cache first; cached the
//   first time they're fetched, or ahead of time when the page asks.
const VERSION = __VERSION__
const PRECACHE = __PRECACHE__
const PACKS = __PACKS__

const SHELL = `gq-shell-${VERSION}`
const PACK_CACHE = 'gq-packs'
const SCOPE = self.registration.scope
const SHELL_SET = new Set(PRECACHE)
const abs = (rel) => new URL(rel, SCOPE).href

/** Path relative to the scope, without query or hash ('' for the scope itself). */
const relative = (url) => url.slice(SCOPE.length).split(/[?#]/)[0]

/** The cached file a page request maps to: play/ → play/index.html. */
const pageFile = (rel) => (rel === '' || rel.endsWith('/') ? `${rel}index.html` : rel)

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE.map(abs))))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Old builds' shells go, and so do pack files this build doesn't list.
      for (const key of await caches.keys()) if (key.startsWith('gq-shell-') && key !== SHELL) await caches.delete(key)
      const packs = await caches.open(PACK_CACHE)
      const known = new Set(PACKS.map(abs))
      for (const req of await packs.keys()) if (!known.has(req.url)) await packs.delete(req)
      // Take over the page that installed us, so its pack fetches are cached on the first visit.
      await self.clients.claim()
    })(),
  )
})

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName)
  const hit = await cache.match(request, { ignoreSearch: true })
  if (hit) return hit
  const res = await fetch(request)
  if (res.ok) await cache.put(request, res.clone())
  return res
}

async function page(request, rel) {
  try {
    return await fetch(request)
  } catch (err) {
    const cache = await caches.open(SHELL)
    const hit = (await cache.match(abs(pageFile(rel)))) ?? (await cache.match(abs(`${rel}/index.html`)))
    if (hit) return hit
    throw err
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return
  const rel = relative(request.url)
  if (request.mode === 'navigate') event.respondWith(page(request, rel))
  else if (rel.startsWith('packs/')) event.respondWith(cacheFirst(request, PACK_CACHE))
  else if (SHELL_SET.has(rel)) event.respondWith(cacheFirst(request, SHELL))
})

self.addEventListener('message', (event) => {
  const msg = event.data
  if (msg?.type === 'SKIP_WAITING') self.skipWaiting()
  // Pre-fetch every pack file of these campaigns, so they play offline before they're opened.
  if (msg?.type === 'CACHE_PACKS' && Array.isArray(msg.campaigns)) {
    const wanted = PACKS.filter((p) => msg.campaigns.some((id) => typeof id === 'string' && p.startsWith(`packs/${id}/`)))
    event.waitUntil(
      caches.open(PACK_CACHE).then(async (cache) => {
        for (const p of wanted) if (!(await cache.match(abs(p)))) await cache.add(abs(p)).catch(() => {})
      }),
    )
  }
})
