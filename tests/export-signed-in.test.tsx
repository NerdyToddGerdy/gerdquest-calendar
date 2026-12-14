// Signed-in players' saves live in their account, so save export and import
// are offered only to signed-out players (owner's call, 2026-12-14).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

let signedIn = true
vi.mock('../src/cloud', async (importOriginal) => ({ ...(await importOriginal<typeof import('../src/cloud')>()), useSignedIn: () => signedIn }))

const { Settings } = await import('../src/ui/Settings')
const html = () => renderToStaticMarkup(<Settings sound onToggleSound={() => {}} campaigns={2} onImport={() => {}} onExportAll={() => {}} onClose={() => {}} />)

describe('save export and import', () => {
  it('signed in: Settings offers neither, and says the account keeps the saves', () => {
    signedIn = true
    const out = html()
    for (const label of ['Export all campaigns', 'Import a save…', 'Export on that campaign']) expect(out).not.toContain(label)
    expect(out).toContain('saved to your account')
  })

  it('signed out: Settings offers both', () => {
    signedIn = false
    const out = html()
    for (const label of ['Export all campaigns', 'Import a save…']) expect(out).toContain(label)
    expect(out).not.toContain('saved to your account')
  })
})
