// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { RULES, scan } from '../scripts/scan-secrets.mjs'
import { secretLikeViteVars } from '../vite.config'

// Nothing billable may ship (scripts/scan-secrets.mjs runs on every build).
// Sample keys are assembled at run time so this file never holds one.
const j = (...parts: string[]) => parts.join('')
const SAMPLES: [string, string][] = [
  ['AWS access key ID', j('AKIA', 'Z7QWERTYUIOPASDF')],
  ['Private key', j('-----BEGIN ', 'PRIVATE KEY-----')],
  ['Stripe secret or restricted key', j('sk', '_live_', '4eC39HqLyjWDarjtT1zdp7dc')],
  ['Stripe webhook secret', j('whsec', '_', 'abcdefghijklmnopqrstuvwxyz12')],
  ['Google API key', j('AIza', 'SyD-abcdefghijklmnopqrstuvwxyz01234')],
  ['Google OAuth client secret', j('GOCSPX', '-', 'abcdefghijklmnopqrstuvwx')],
  ['GitHub token', j('ghp', '_', 'abcdefghijklmnopqrstuvwxyz0123456789')],
  ['OpenAI or Anthropic key', j('sk-', 'ant-', 'abcdefghijklmnopqrstuvwxyz0123456789')],
  ['Generic secret assignment', j('client', '_secret', ': "', 'abcdefghijklmnop1234', '"')],
]

describe('built-site secret scan', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gq-secrets-'))
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it.each(SAMPLES)('catches a %s', (rule, sample) => {
    writeFileSync(join(dir, 'bundle.js'), `const x = { ${sample} };`)
    expect(scan([dir]).map((f: { rule: string }) => f.rule)).toContain(rule)
  })

  it('has a rule for every sample and leaves ordinary code alone', () => {
    expect(new Set(SAMPLES.map(([r]) => r)).size).toBeLessThanOrEqual(RULES.length)
    writeFileSync(join(dir, 'bundle.js'), 'const clientId = "gerdquest-dev-web"; const api = "https://example.com/v1/health"; const hash = "9b1f7e453c8f87aeb06dfadd1f6a1ca464e65ab0cab5030cffc954697af58482"')
    expect(scan([dir])).toEqual([])
  })
})

describe('VITE_ variables', () => {
  it('refuses names that look like credentials, since they ship to every player', () => {
    expect(secretLikeViteVars({ VITE_STRIPE_SECRET_KEY: 'x', VITE_API_KEY: 'x', VITE_GOOGLE_CLIENT_SECRET: 'x', VITE_AUTH_TOKEN: 'x', STRIPE_SECRET_KEY: 'x' }).sort()).toEqual([
      'VITE_API_KEY',
      'VITE_AUTH_TOKEN',
      'VITE_GOOGLE_CLIENT_SECRET',
      'VITE_STRIPE_SECRET_KEY',
    ])
    expect(secretLikeViteVars({ VITE_E2E: '1', VITE_SAVES_API_URL: 'x', VITE_USER_POOL_CLIENT_ID: 'x' })).toEqual([])
  })
})
