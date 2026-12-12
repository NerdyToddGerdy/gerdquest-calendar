import { describe, expect, it, vi } from 'vitest'
import { analyticsDisabled, createTracker, progressEvents, type TrackerEnv } from '../src/analytics'

const URL_ = 'https://abc.execute-api.us-east-1.amazonaws.com/'

function setup(over: Partial<TrackerEnv> = {}, nav: TrackerEnv['navigator'] = {}) {
  const sent: { url: string; body: string }[] = []
  const store = new Map<string, string>()
  const sendBeacon = vi.fn((url: string, data?: BodyInit | null) => {
    void (data as Blob).text().then((body) => sent.push({ url, body }))
    return true
  })
  const t = createTracker({
    url: URL_,
    dev: false,
    hostname: 'nerdytoddgerdy.github.io',
    navigator: { sendBeacon, ...nav },
    storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) },
    now: () => new Date(2026, 11, 1, 9),
    ...over,
  })
  return { t, sent, sendBeacon, store }
}
const flush = () => new Promise((r) => setTimeout(r, 0))

describe('analytics client', () => {
  it('sends an anonymous event to /v1/events by beacon', async () => {
    const { t, sent } = setup()
    t.track({ event: 'page_completed', campaign: 'verdant', week: 2 })
    await flush()
    expect(sent).toEqual([{ url: 'https://abc.execute-api.us-east-1.amazonaws.com/v1/events', body: '{"event":"page_completed","campaign":"verdant","week":2}' }])
  })

  it('carries no personal data: only the event fields', async () => {
    const { t, sent } = setup()
    t.trackVisit()
    t.track({ event: 'signed_in' })
    await flush()
    for (const s of sent) expect(Object.keys(JSON.parse(s.body)).every((k) => ['event', 'campaign', 'week', 'days'].includes(k))).toBe(true)
    expect(JSON.stringify(sent)).not.toMatch(/@|token|email|name|note/i)
  })

  it('falls back to fetch keepalive when the beacon is refused', () => {
    const fetch = vi.fn(() => Promise.resolve(new Response()))
    const { t } = setup({ fetch: fetch as unknown as typeof globalThis.fetch }, { sendBeacon: () => false })
    t.track({ event: 'signed_in' })
    expect(fetch).toHaveBeenCalledOnce()
    expect((fetch.mock.calls[0] as unknown[])[1]).toMatchObject({ method: 'POST', keepalive: true, credentials: 'omit' })
  })

  it('never throws, even when everything fails', () => {
    const { t } = setup({ fetch: (() => Promise.reject(new Error('x'))) as unknown as typeof fetch }, {
      sendBeacon: () => {
        throw new Error('boom')
      },
    })
    expect(() => t.track({ event: 'visit' })).not.toThrow()
  })

  it('counts one visit per local day per browser', async () => {
    const { t, sent, store } = setup()
    t.trackVisit()
    t.trackVisit()
    await flush()
    expect(sent).toHaveLength(1)
    expect(store.get('gerdquest.analytics.visit')).toBe('2026-12-01')
  })

  it.each([
    ['no URL', { url: undefined }, {}],
    ['a dev build', { dev: true }, {}],
    ['localhost', { hostname: 'localhost' }, {}],
    ['Do Not Track', {}, { doNotTrack: '1' }],
    ['Global Privacy Control', {}, { globalPrivacyControl: true }],
  ])('sends nothing with %s', async (_n, over, nav) => {
    const { t, sendBeacon } = setup(over as Partial<TrackerEnv>, nav)
    t.track({ event: 'visit' })
    t.trackVisit()
    await flush()
    expect(sendBeacon).not.toHaveBeenCalled()
    expect(t.enabled).toBe(false)
  })

  it('is on for an ordinary browser on the live site', () => {
    expect(analyticsDisabled({ url: URL_, dev: false, hostname: 'nerdytoddgerdy.github.io', navigator: { doNotTrack: '0' } })).toBe(false)
  })
})

describe('analytics opt-out', () => {
  it('stops track and trackVisit while opted out, and resumes when cleared', async () => {
    let out = true
    const { t, sent } = setup({ optedOut: () => out })
    t.track({ event: 'signed_in' })
    t.trackVisit()
    await flush()
    expect(sent).toEqual([])
    out = false
    t.trackVisit()
    t.track({ event: 'signed_in' })
    await flush()
    expect(sent.map((s) => JSON.parse(s.body).event)).toEqual(['visit', 'signed_in'])
  })

  it('does not burn the day visit while opted out', async () => {
    let out = true
    const { t, sent, store } = setup({ optedOut: () => out })
    t.trackVisit()
    expect(store.size).toBe(0)
    out = false
    t.trackVisit()
    await flush()
    expect(sent).toHaveLength(1)
  })
})

describe('progressEvents', () => {
  const run = (dayIndex: number, finished = false) => ({ campaignId: 'verdant', dayIndex, finished })
  it('counts nothing when no page turned', () => {
    expect(progressEvents(run(3), run(3))).toEqual([])
  })
  it('counts a turned page by its week', () => {
    expect(progressEvents(run(7), run(8))).toEqual([{ event: 'page_completed', campaign: 'verdant', week: 2 }])
  })
  it('counts each page when several turn at once', () => {
    expect(progressEvents(run(5), run(8)).map((e) => (e as { week: number }).week)).toEqual([1, 1, 2])
  })
  it('counts the finish once, with the last page', () => {
    expect(progressEvents(run(9), run(10, true))).toEqual([
      { event: 'page_completed', campaign: 'verdant', week: 2 },
      { event: 'campaign_finished', campaign: 'verdant' },
    ])
    expect(progressEvents(run(10, true), run(10, true))).toEqual([])
  })
  it('counts a rating once, the first time a finished run gets stars', () => {
    const done = run(10, true)
    expect(progressEvents(done, { ...done, rating: 4 })).toEqual([{ event: 'campaign_rated', campaign: 'verdant', stars: 4 }])
    expect(progressEvents({ ...done, rating: 4 }, { ...done, rating: 2 })).toEqual([])
    expect(progressEvents({ ...done, rating: 4 }, { ...done, rating: 4 })).toEqual([])
  })
})
