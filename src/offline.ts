// Offline play (issue #94): registers the service worker the build writes as
// sw.js (scripts/sw-template.js) and says when a new version is waiting. The
// worker caches each campaign file the game fetches (see App's month look-ahead).
//
// Production builds only (__OFFLINE__); dev and tests never register a worker.
// Saves stay in localStorage and are never touched here.
import { useSyncExternalStore } from 'react'

declare const __OFFLINE__: boolean

// sw.js sits at the site root, next to assets/. Kept in a variable: Vite
// rewrites `new URL(literal, import.meta.url)` into a bundled asset.
const here = import.meta.url

const enabled = () => __OFFLINE__ && typeof navigator !== 'undefined' && 'serviceWorker' in navigator

let waiting: ServiceWorker | null = null
const listeners = new Set<() => void>()

function setWaiting(w: ServiceWorker | null) {
  waiting = w
  for (const l of listeners) l()
}

/**
 * Campaign files this page loaded without the worker (on a first visit the
 * game loads its packs while the worker is still installing), as absolute
 * URLs under `base`. Read from resource timing entries: `workerStart` is 0
 * when no worker handled the request.
 */
export function packsFetched(entries: readonly { name: string; workerStart?: number }[], base: string): string[] {
  const prefix = new URL('packs/', base).href
  return [...new Set(entries.filter((e) => !e.workerStart).map((e) => e.name.split('#')[0]).filter((url) => url.startsWith(prefix)))]
}

/** Start offline support. Safe to call once at startup. */
export function registerOffline(): void {
  if (!enabled()) return
  const sw = navigator.serviceWorker
  // First visit: once the new worker takes over, fetch the packs loaded without
  // it again, through it, so it keeps them (the browser's HTTP cache answers;
  // nothing is downloaded twice). Buffered, so packs already loaded count, and
  // observed, so one still loading when the worker takes over counts too.
  if (!sw.controller && typeof PerformanceObserver !== 'undefined') {
    sw.addEventListener(
      'controllerchange',
      () => {
        const base = new URL('../', here).href
        const done = new Set<string>()
        const observer = new PerformanceObserver((list) => {
          for (const url of packsFetched(list.getEntries() as PerformanceResourceTiming[], base)) {
            if (done.has(url)) continue
            done.add(url)
            void fetch(url).catch(() => {})
          }
        })
        try {
          observer.observe({ type: 'resource', buffered: true })
        } catch {
          /* no resource timing: packs are kept from the next visit on, as before */
        }
        // Anything started before the takeover has finished long before this.
        setTimeout(() => observer.disconnect(), 60_000)
      },
      { once: true },
    )
  }
  const start = async () => {
    try {
      const reg = await sw.register(new URL('../sw.js', here), { updateViaCache: 'none' })
      // A worker that finishes installing while an older one controls the page is an update.
      const track = (w: ServiceWorker) =>
        w.addEventListener('statechange', () => {
          if (w.state === 'installed' && sw.controller) setWaiting(w)
        })
      if (reg.waiting && sw.controller) setWaiting(reg.waiting)
      if (reg.installing) track(reg.installing)
      reg.addEventListener('updatefound', () => reg.installing && track(reg.installing))
      // A desk left open for days still hears about new versions.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {})
      })
    } catch {
      // No offline support (private mode, blocked, old browser): the game works as before.
    }
  }
  if (document.readyState === 'complete') void start()
  else window.addEventListener('load', () => void start(), { once: true })
}

/** Switch to the waiting version and reload once it has taken over. */
export function applyUpdate(): void {
  if (!waiting || !enabled()) return
  navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true })
  waiting.postMessage({ type: 'SKIP_WAITING' })
}


const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** True while a new version is installed and waiting for a reload. */
export function useUpdateReady(): boolean {
  return useSyncExternalStore(subscribe, () => waiting !== null, () => false)
}
