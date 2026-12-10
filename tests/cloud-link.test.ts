// Signing in for linking (#2): the retry after Google was joined to an email
// account, 'link' sign-ins that keep the session, the Link call itself, and
// sign-out going through Cognito's logout so the next sign-in shows its page.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ACCOUNT_LINKED_MARKER } from '@gerdquest/api-types/account'

class MemoryStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, String(v))
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
const page = { href: 'https://site.test/play/' }
vi.stubGlobal('localStorage', new MemoryStorage())
vi.stubGlobal('sessionStorage', new MemoryStorage())
vi.stubGlobal('location', {
  get href() {
    return page.href
  },
  origin: 'https://site.test',
  pathname: '/play/',
})
vi.stubGlobal('history', { state: null, replaceState: (_: unknown, __: string, url: string) => (page.href = `https://site.test${url}`) })

const net = vi.hoisted(() => ({ calls: [] as [string, RequestInit][], replies: [] as Response[] }))
vi.mock('../src/cloud/net', async (orig) => ({
  ...(await orig<typeof import('../src/cloud/net')>()),
  netFetch: async (url: string, init: RequestInit) => (net.calls.push([url, init]), net.replies.shift() ?? new Response(null, { status: 500 })),
}))

const auth = await import('../src/cloud/auth')
const { finishLink, takeAccountNotice } = await import('../src/cloud/link')
const cfg = { apiUrl: 'https://saves.test', authUrl: 'https://auth.test', clientId: 'client1', region: 'us-east-1' }
const tokens = (n: string) => new Response(JSON.stringify({ access_token: `access-${n}`, id_token: 'x.e30.y', refresh_token: `refresh-${n}`, expires_in: 3600 }), { status: 200 })
const session = (n: string) => ({ accessToken: `access-${n}`, idToken: 'x.e30.y', refreshToken: `refresh-${n}`, expiresAt: Date.now() + 3_600_000 })

beforeEach(() => {
  ;(localStorage as unknown as MemoryStorage).clear()
  ;(sessionStorage as unknown as MemoryStorage).clear()
  net.calls = []
  net.replies = []
  page.href = 'https://site.test/play/'
  auth.takeSignInError()
  auth.takeLinkTokens()
  takeAccountNotice()
})

/** Start a sign-in and come back from Cognito with `params`. */
async function roundTrip(params: Record<string, string>, opts: Parameters<typeof auth.signIn>[2] = {}) {
  let url = ''
  await auth.signIn(cfg, (u) => (url = u), opts)
  const state = new URL(url).searchParams.get('state')!
  page.href = `https://site.test/play/?${new URLSearchParams({ state, ...params })}`
  return new URL(url)
}

describe('signing in', () => {
  it('can go straight to Google, and remembers a link sign-in', async () => {
    const url = await roundTrip({}, { provider: 'Google', purpose: 'link' })
    expect(url.searchParams.get('identity_provider')).toBe('Google')
    expect(JSON.parse(sessionStorage.getItem('gerdquest.auth.pending')!).purpose).toBe('link')
  })

  it('signs in once more, with Google, when Google was just joined to an email account', async () => {
    await roundTrip({ error: 'invalid_request', error_description: `PreSignUp failed with error ${ACCOUNT_LINKED_MARKER}.` })
    let again = ''
    expect(await auth.completeSignIn(cfg, (u) => (again = u))).toBe(false)
    expect(new URL(again).searchParams.get('identity_provider')).toBe('Google')
    expect(auth.takeSignInError()).toBeNull()
    // Only once: a second failure in a row is shown, not retried forever.
    page.href = `https://site.test/play/?error=invalid_request&error_description=${ACCOUNT_LINKED_MARKER}`
    let third = ''
    await auth.completeSignIn(cfg, (u) => (third = u))
    expect(third).toBe('')
    expect(auth.takeSignInError()).toContain(ACCOUNT_LINKED_MARKER)
  })

  it('keeps the session as it is for a link sign-in and hands its tokens over once', async () => {
    auth.adoptSession(session('mine'))
    await roundTrip({ code: 'c1' }, { provider: 'Google', purpose: 'link' })
    net.replies.push(tokens('other'))
    expect(await auth.completeSignIn(cfg)).toBe(false)
    expect(await auth.accessToken(cfg)).toBe('access-mine')
    expect(auth.takeLinkTokens()?.accessToken).toBe('access-other')
    expect(auth.takeLinkTokens()).toBeNull()
  })

  it('signs out through Cognito’s logout, which comes back to the game', () => {
    const url = new URL(auth.logoutUrl(cfg))
    expect(`${url.origin}${url.pathname}`).toBe('https://auth.test/logout')
    expect(Object.fromEntries(url.searchParams)).toEqual({ client_id: 'client1', logout_uri: 'https://site.test/play/' })
  })
})

describe('finishing a link', () => {
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status })
  const run = async () => {
    const synced: string[] = []
    await finishLink(cfg, 'https://identity.test', session('other'), () => synced.push('now'), (ms) => synced.push(`after ${ms}`))
    return synced
  }

  it('links with both access tokens, then syncs now and again as the saves move over', async () => {
    auth.adoptSession(session('mine'))
    net.replies.push(json(200, { result: 'linked', signInAgain: false }))
    expect(await run()).toEqual(['now', 'after 5000', 'after 15000'])
    const [url, init] = net.calls[0]
    expect(url).toBe('https://identity.test/v1/account/link')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer access-mine')
    expect(JSON.parse(String(init.body))).toEqual({ otherAccessToken: 'access-other' })
    expect(takeAccountNotice()?.title).toBe('Accounts linked')
    expect(await auth.accessToken(cfg)).toBe('access-mine')
  })

  it('switches to the email account when the Google one was signed in (it no longer exists)', async () => {
    auth.adoptSession(session('google'))
    net.replies.push(json(200, { result: 'linked', signInAgain: true }))
    await run()
    expect(await auth.accessToken(cfg)).toBe('access-other')
  })

  it('says why, in plain words, when the accounts can’t be linked, and syncs nothing', async () => {
    auth.adoptSession(session('mine'))
    net.replies.push(json(409, { error: 'cannot_link' }))
    expect(await run()).toEqual([])
    expect(takeAccountNotice()).toMatchObject({ title: 'Not linked', text: expect.stringContaining('Two email accounts') })
  })
})
