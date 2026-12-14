// The token menu links the creator page for accounts with creator access:
// the Cognito `creators` or `owners` group in the access token. The menu
// itself is checked in tests/e2e/signin.e2e.ts.
import { describe, expect, it } from 'vitest'
import { groupsInToken, hasCreatorAccess } from '../src/cloud/auth'

const token = (claims: Record<string, unknown>) => `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y`

describe('creator access', () => {
  it('reads the groups from a token, and only creators and owners count', () => {
    expect(groupsInToken(token({ 'cognito:groups': ['creators'] }))).toEqual(['creators'])
    expect(groupsInToken(token({}))).toEqual([])
    expect(groupsInToken('not a token')).toEqual([])
    expect(hasCreatorAccess(['creators'])).toBe(true)
    expect(hasCreatorAccess(['owners'])).toBe(true)
    expect(hasCreatorAccess(['editors'])).toBe(true)
    expect(hasCreatorAccess(['players'])).toBe(false)
    expect(hasCreatorAccess([])).toBe(false)
  })
})
