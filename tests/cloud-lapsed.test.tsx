// A sign-in that runs out (#2): the device remembers whose it was, hides that
// account's desk behind a "You've been signed out" screen, and gives it back
// only to the same account. A sign-out the player chooses is not a lapse.
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

class MemoryStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemoryStorage())
vi.stubGlobal('sessionStorage', new MemoryStorage())

const net = vi.hoisted(() => ({ replies: [] as (Response | Error)[] }))
vi.mock('../src/cloud/net', async (orig) => ({
  ...(await orig<typeof import('../src/cloud/net')>()),
  netFetch: async () => {
    const r = net.replies.shift() ?? new Response(null, { status: 500 })
    if (r instanceof Error) throw r
    return r
  },
}))
vi.stubGlobal('fetch', async () => new Response(null, { status: 200 }))

const auth = await import('../src/cloud/auth')
const { settleLapsed } = await import('../src/cloud/lapsed')
const { SignedOut } = await import('../src/ui/SignedOut')
const cfg = { apiUrl: 'https://saves.test', authUrl: 'https://auth.test', clientId: 'client1', region: 'us-east-1' }
const b64url = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const idToken = (sub: string, email: string) => `x.${b64url({ sub, email })}.y`
/** A session whose access token has run out, so the next call refreshes it. */
const stale = (sub = 'sub-1', email = 'wren@example.test') => ({ accessToken: 'old', idToken: idToken(sub, email), refreshToken: 'refresh', expiresAt: Date.now() - 1000 })

beforeEach(() => {
  ;(localStorage as unknown as MemoryStorage).clear()
  net.replies = []
})

describe('a sign-in that runs out', () => {
  it('signs out and remembers whose it was when the refresh token is refused', async () => {
    auth.adoptSession(stale())
    net.replies.push(new Response('{"error":"invalid_grant"}', { status: 400 }))
    await expect(auth.accessToken(cfg)).rejects.toBeInstanceOf(auth.SignInError)
    expect(auth.isSignedIn()).toBe(false)
    expect(auth.lapsedAccount()).toEqual({ email: 'wren@example.test', sub: 'sub-1' })
  })

  it('is not a lapse when the sign-in service is down or unreachable: still signed in', async () => {
    auth.adoptSession(stale())
    net.replies.push(new Response(null, { status: 503 }))
    await expect(auth.accessToken(cfg)).rejects.toBeInstanceOf(auth.SignInError)
    expect(auth.isSignedIn()).toBe(true)
    expect(auth.lapsedAccount()).toBeNull()
  })

  it('is not a lapse when the player signs out', async () => {
    auth.adoptSession(stale())
    await auth.signOut(cfg)
    expect(auth.isSignedIn()).toBe(false)
    expect(auth.lapsedAccount()).toBeNull()
  })
})

describe('signing in again', () => {
  const lapse = async (sub: string) => {
    auth.adoptSession(stale(sub))
    net.replies.push(new Response(null, { status: 400 }))
    await auth.accessToken(cfg).catch(() => {})
  }
  const desk = () => {
    const calls: string[] = []
    return { calls, reset: () => void calls.push('reset'), clear: () => void calls.push('clear') }
  }

  it('the same account keeps its desk (and its sync ledger, so unsent play goes up)', async () => {
    await lapse('sub-1')
    const d = desk()
    expect(settleLapsed('sub-1', d)).toBe('same')
    expect(d.calls).toEqual([])
    expect(auth.lapsedAccount()).toBeNull()
  })

  it('a different account does not inherit it: the desk and ledger are cleared first', async () => {
    await lapse('sub-1')
    const d = desk()
    expect(settleLapsed('sub-2', d)).toBe('other')
    expect(d.calls).toEqual(['reset', 'clear'])
    expect(auth.lapsedAccount()).toBeNull()
  })

  it('does nothing when no sign-in had run out', () => {
    const d = desk()
    expect(settleLapsed('sub-1', d)).toBeNull()
    expect(d.calls).toEqual([])
  })
})

describe('the signed-out screen', () => {
  it('says so as an alert, names the account and offers to sign in again', () => {
    const html = renderToStaticMarkup(<SignedOut email="wren@example.test" onSignIn={() => {}} onLeave={() => {}} />)
    expect(html).toContain('role="alert"')
    expect(html).toContain('You’ve been signed out')
    expect(html).toContain('<strong>wren@example.test</strong>')
    expect(html).toContain('>Sign in again</button>')
    // Leaving the account's desk behind takes a second, explained step.
    expect(html).toContain('Play without an account instead')
    expect(html).not.toContain('Remove them and play without an account')
  })

  it('still reads well when the email is unknown', () => {
    const html = renderToStaticMarkup(<SignedOut email="" onSignIn={() => {}} onLeave={() => {}} />)
    expect(html).toContain('Your sign-in ran out on this device.')
  })
})
