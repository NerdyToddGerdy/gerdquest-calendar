// The signed-in request helper both API clients (saves, commerce) are built on.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const token = vi.hoisted(() => ({ value: 'tok' as string | null }))
const sent = vi.hoisted(() => ({ calls: [] as [string, RequestInit][], reply: new Response(null, { status: 204 }) }))
vi.mock('../src/cloud/auth', () => ({ accessToken: async () => token.value }))
vi.mock('../src/cloud/net', async (orig) => ({
  ...(await orig<typeof import('../src/cloud/net')>()),
  netFetch: async (url: string, init: RequestInit) => (sent.calls.push([url, init]), sent.reply),
}))

const { ApiError, SignedOut, signedInRequest } = await import('../src/cloud/request')
const cfg = { apiUrl: 'https://saves.test', authUrl: 'https://auth.test', clientId: 'c', region: 'us-east-1' }
const reply = (status: number, body?: unknown) => (sent.reply = new Response(body === undefined ? null : JSON.stringify(body), { status }))

beforeEach(() => {
  token.value = 'tok'
  sent.calls = []
  reply(204)
})

describe('signedInRequest', () => {
  it('sends the token, JSON body, If-Match rev and init options to base + path', async () => {
    await signedInRequest(cfg, 'https://api.test', 'commerce', { cache: 'no-store' })('PUT', '/v1/x', { body: { a: 1 }, rev: 3 })
    const [url, init] = sent.calls[0]
    expect(url).toBe('https://api.test/v1/x')
    expect(init).toMatchObject({ method: 'PUT', cache: 'no-store', body: '{"a":1}' })
    expect(init.headers).toEqual({ authorization: 'Bearer tok', 'content-type': 'application/json', 'if-match': '"3"' })
  })

  it('sends no body or content type for a bare request', async () => {
    await signedInRequest(cfg, 'https://api.test', 'saves')('GET', '/v1/y')
    expect(sent.calls[0][1].body).toBeUndefined()
    expect(sent.calls[0][1].headers).toEqual({ authorization: 'Bearer tok' })
  })

  it('throws SignedOut with no token (sending nothing) and on a 401', async () => {
    const call = signedInRequest(cfg, 'https://api.test', 'saves')
    token.value = null
    await expect(call('GET', '/v1/y')).rejects.toBeInstanceOf(SignedOut)
    expect(sent.calls).toHaveLength(0)
    token.value = 'tok'
    reply(401)
    await expect(call('GET', '/v1/y')).rejects.toBeInstanceOf(SignedOut)
  })

  it('turns an error status into an ApiError with the code and detail, unless allowed', async () => {
    const call = signedInRequest(cfg, 'https://api.test', 'commerce')
    reply(403, { error: 'not_owned', detail: 'buy it first' })
    const e = await call('GET', '/v1/z').catch((x: unknown) => x)
    expect(e).toBeInstanceOf(ApiError)
    expect(e).toMatchObject({ api: 'commerce', status: 403, code: 'not_owned', message: 'buy it first' })
    reply(404)
    expect((await call('GET', '/v1/z', { allow: [404] })).status).toBe(404)
    reply(500)
    await expect(call('GET', '/v1/z')).rejects.toMatchObject({ status: 500, code: undefined, message: 'commerce API 500' })
  })
})
