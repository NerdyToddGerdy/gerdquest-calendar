// Offline play (issue #94): registers the service worker the build writes as
// sw.js (scripts/sw-template.js), says when a new version is waiting, and asks
// the worker to keep the desk's campaign packs on this device.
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

/** Start offline support. Safe to call once at startup. */
export function registerOffline(): void {
  if (!enabled()) return
  const sw = navigator.serviceWorker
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

/** Ask the worker to fetch every pack file of these campaigns now, so they play offline. */
export function cacheCampaigns(ids: string[]): void {
  if (!enabled() || ids.length === 0) return
  navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ type: 'CACHE_PACKS', campaigns: ids })).catch(() => {})
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

/** True while a new version is installed and waiting for a reload. */
export function useUpdateReady(): boolean {
  return useSyncExternalStore(subscribe, () => waiting !== null, () => false)
}
