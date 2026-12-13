// Anonymous usage counts (#21). Each call sends one tiny event to our own AWS
// endpoint, which adds 1 to a daily counter. Nothing identifies the player: no
// id, no cookie, no name, no note text; the server stores no IP or user agent.
// Fire-and-forget: it never blocks play, never throws, never retries or queues.
//
// Off when: no VITE_ANALYTICS_URL is set, on localhost / dev builds, or when
// the browser says Do Not Track or Global Privacy Control, or the player
// turned it off in Settings ("Don't count my play").
import type { AnalyticsEvent } from '@gerdquest/api-types/analytics'
import { localISO } from '@questender/engine/calendar'
import { readString, removeKey, writeString } from './storage'
import { inPlaytest } from './playtestMode'

export type { AnalyticsEvent }

/**
 * The anonymous counts a change to one run earns: a page_completed for each
 * page it moved past (campaign id and the page's week only), a
 * campaign_finished when it just reached the end of its last page, and a
 * campaign_rated the first time the finished run is given stars (changing
 * them later counts nothing more).
 */
export function progressEvents(before: { campaignId: string; dayIndex: number; finished: boolean; rating?: number }, after: typeof before): AnalyticsEvent[] {
  if (before.campaignId !== after.campaignId) return []
  const out: AnalyticsEvent[] = []
  for (let i = before.dayIndex; i < after.dayIndex; i++) out.push({ event: 'page_completed', campaign: after.campaignId, week: Math.min(60, Math.floor(i / 7) + 1) })
  if (after.finished && !before.finished) out.push({ event: 'campaign_finished', campaign: after.campaignId })
  if (after.rating && !before.rating) out.push({ event: 'campaign_rated', campaign: after.campaignId, stars: after.rating })
  return out
}

const VISIT_KEY = 'gerdquest.analytics.visit'
const OPT_OUT_KEY = 'gerdquest.analytics.optOut'

/** True when the player turned the counts off in Settings on this browser. */
export function readAnalyticsOptOut(): boolean {
  return readString(OPT_OUT_KEY) === '1'
}

/** Turn the anonymous counts off (or back on) for this browser; takes effect at once. */
export function setAnalyticsOptOut(optOut: boolean): void {
  if (optOut) writeString(OPT_OUT_KEY, '1')
  else removeKey(OPT_OUT_KEY)
}

export interface TrackerEnv {
  url: string | undefined
  dev: boolean
  hostname: string
  navigator: { doNotTrack?: string | null; globalPrivacyControl?: boolean; sendBeacon?: (url: string, data?: BodyInit | null) => boolean }
  fetch?: typeof fetch
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  now?: () => Date
  /** Checked at send time; defaults to the Settings switch in localStorage. */
  optedOut?: () => boolean
}

/** True when this browser or build must send nothing. */
export function analyticsDisabled(env: Pick<TrackerEnv, 'url' | 'dev' | 'hostname' | 'navigator'>): boolean {
  if (!env.url || env.dev) return true
  if (/^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(env.hostname)) return true
  const nav = env.navigator
  return nav.doNotTrack === '1' || nav.doNotTrack === 'yes' || nav.globalPrivacyControl === true
}


export function createTracker(env: TrackerEnv) {
  const off = analyticsDisabled(env)
  const endpoint = env.url ? `${env.url.replace(/\/+$/, '')}/v1/events` : ''

  const blocked = () => off || (env.optedOut ?? readAnalyticsOptOut)()

  function track(event: AnalyticsEvent): void {
    if (blocked()) return
    try {
      const body = JSON.stringify(event)
      // text/plain keeps this a "simple" request: no CORS preflight, nothing extra sent.
      const blob = new Blob([body], { type: 'text/plain;charset=UTF-8' })
      if (env.navigator.sendBeacon?.(endpoint, blob)) return
      void env.fetch?.(endpoint, { method: 'POST', body, headers: { 'content-type': 'text/plain;charset=UTF-8' }, keepalive: true, credentials: 'omit', mode: 'cors' }).catch(() => {})
    } catch {
      /* analytics must never get in the way of play */
    }
  }

  /** The daily visit: at most once per local day per browser. The only thing remembered is that day's date. */
  function trackVisit(): void {
    if (blocked()) return
    try {
      const today = localISO((env.now ?? (() => new Date()))())
      if (env.storage?.getItem(VISIT_KEY) === today) return
      env.storage?.setItem(VISIT_KEY, today)
      track({ event: 'visit' })
    } catch {
      /* ignore */
    }
  }

  return { track, trackVisit, enabled: !off }
}

const nav = typeof navigator === 'undefined' ? ({} as Navigator) : navigator
const live = createTracker({
  // Nothing counted from the play-test frame: a creator trying a draft isn't a player.
  url: inPlaytest() ? undefined : (import.meta.env.VITE_ANALYTICS_URL as string | undefined),
  dev: import.meta.env.DEV,
  hostname: typeof location === 'undefined' ? '' : location.hostname,
  navigator: {
    doNotTrack: nav.doNotTrack ?? (typeof window === 'undefined' ? undefined : (window as { doNotTrack?: string }).doNotTrack),
    globalPrivacyControl: (nav as { globalPrivacyControl?: boolean }).globalPrivacyControl,
    sendBeacon: nav.sendBeacon?.bind(nav),
  },
  fetch: typeof fetch === 'undefined' ? undefined : fetch.bind(globalThis),
  storage: (() => {
    try {
      return localStorage
    } catch {
      return undefined
    }
  })(),
})

/** True when this build and browser would send counts (ignoring the Settings switch). */
export const analyticsAvailable = live.enabled
export const track = live.track
export const trackVisit = live.trackVisit
