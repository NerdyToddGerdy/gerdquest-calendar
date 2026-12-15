// "Want to be a creator?" (the game's menu → the studio service → the creator
// page's Admin tab): what a request may carry, the menu's memory of one sent,
// and the dialog. The API is tested in infra/cdk/test/studio.test.ts; the
// whole flow in tests/e2e (signin, studio).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { accountSubSchema, CREATOR_REQUEST_MESSAGE_MAX, decideCreatorRequestSchema, sendCreatorRequestSchema } from '@gerdquest/api-types/studio'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) })
const { creatorRequestSent } = await import('../src/cloud/creatorRequest')
const { CreatorRequestDialog } = await import('../src/ui/CreatorRequest')
const { IncomingRequests } = await import('../src/create/AdminTab')

describe('a creator request', () => {
  it('carries at most a short note: never an address or anything else', () => {
    expect(sendCreatorRequestSchema.safeParse({}).success).toBe(true)
    expect(sendCreatorRequestSchema.parse({ message: '  Puzzles, mostly.  ' })).toEqual({ message: 'Puzzles, mostly.' })
    expect(sendCreatorRequestSchema.safeParse({ message: 'x'.repeat(CREATOR_REQUEST_MESSAGE_MAX + 1) }).success).toBe(false)
    expect(sendCreatorRequestSchema.safeParse({ email: 'someone@example.test' }).success).toBe(false)
  })

  it('is approved or dismissed, by account id', () => {
    expect(decideCreatorRequestSchema.safeParse({ decision: 'approved' }).success).toBe(true)
    expect(decideCreatorRequestSchema.safeParse({ decision: 'maybe' }).success).toBe(false)
    expect(accountSubSchema.safeParse('3f1c2a9e-0000-4000-8000-123456789abc').success).toBe(true)
    expect(accountSubSchema.safeParse('../people').success).toBe(false)
  })

  it('is remembered per account, whatever the case of its address', () => {
    expect(creatorRequestSent('maker@example.test')).toBe(false)
    expect(creatorRequestSent(null)).toBe(false)
    store.set('gerdquest.creatorRequest.maker@example.test', '2026-12-15T10:00:00Z')
    expect(creatorRequestSent('Maker@Example.test')).toBe(true)
    expect(creatorRequestSent('other@example.test')).toBe(false)
  })
})

describe('the request dialog', () => {
  it('says what creators do and what is shared, with an optional bounded note', () => {
    const html = renderToStaticMarkup(<CreatorRequestDialog email="maker@example.test" onClose={() => {}} onSent={() => {}} />)
    expect(html).toContain('Want to be a creator?')
    expect(html).toContain('Creators write campaigns')
    expect(html).toContain('maker@example.test')
    expect(html).toContain(`maxLength="${CREATOR_REQUEST_MESSAGE_MAX}"`)
    expect(html).toMatch(/What would you like to write\? \(optional\)/)
    // Until it knows whether one was already sent, it can't send.
    expect(html).toMatch(/<button type="submit" class="primary" disabled="">Send request<\/button>/)
  })
})

describe('the Admin tab', () => {
  it('has an Incoming requests section that loads the pending ones', () => {
    const studio = { creatorRequests: async () => [], decideCreatorRequest: async () => {} }
    const html = renderToStaticMarkup(<IncomingRequests studio={studio} admin={{ setLevels: async () => ({}) as never }} people={[]} onApproved={() => {}} />)
    expect(html).toContain('Incoming requests')
    expect(html).toContain('Loading requests…')
  })
})
