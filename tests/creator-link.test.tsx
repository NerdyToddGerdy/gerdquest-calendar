// Settings → Account links the creator page for accounts with creator access
// (the Cognito `creators` or `owners` group in the access token).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { groupsInToken, hasCreatorAccess } from '../src/cloud/auth'

const view = vi.hoisted(() => ({ creator: false }))
vi.mock('../src/cloud', () => ({
  account: {},
  useAccount: () => ({ available: true, email: 'maker@example.test', sync: { phase: 'idle', lastSync: null }, google: 'none', canLink: false, creator: view.creator }),
}))
const { AccountSection } = await import('../src/ui/AccountSection')

const token = (claims: Record<string, unknown>) => `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y`

describe('creator page link', () => {
  it('reads the groups from a token, and only creators and owners count', () => {
    expect(groupsInToken(token({ 'cognito:groups': ['creators'] }))).toEqual(['creators'])
    expect(groupsInToken(token({}))).toEqual([])
    expect(groupsInToken('not a token')).toEqual([])
    expect(hasCreatorAccess(['creators'])).toBe(true)
    expect(hasCreatorAccess(['owners'])).toBe(true)
    expect(hasCreatorAccess(['players'])).toBe(false)
    expect(hasCreatorAccess([])).toBe(false)
  })

  it('shows the link in Settings → Account only with creator access', () => {
    view.creator = true
    expect(renderToStaticMarkup(<AccountSection />)).toContain('<a href="../create/">open the creator page</a>')
    view.creator = false
    expect(renderToStaticMarkup(<AccountSection />)).not.toContain('creator page')
  })
})
