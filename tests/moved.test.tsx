// The move to the game's own address (ADR 0008): the carry link, and the
// notice and prompt either side of it.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { carryLink, hostOf } from '../src/moved'
import { decodeSave, encodeSave } from '../src/saveCode'
import { CarriedOver, MovedNotice } from '../src/ui/Moved'

describe('carry link', () => {
  it('puts the save code after the #, where browsers never send it to a server', async () => {
    const code = await encodeSave({ hello: 'world' })
    const link = new URL(carryLink('https://calendar.nerdygerdy.net/play/', code))
    expect(link.origin + link.pathname + link.search).toBe('https://calendar.nerdygerdy.net/play/')
    expect(link.hash).toBe(`#carry=${code}`)
    expect(JSON.parse(await decodeSave(link.hash.slice('#carry='.length)))).toEqual({ hello: 'world' })
  })

  it('is read once and taken out of the address bar', async () => {
    vi.resetModules()
    const { takeCarried } = await import('../src/moved')
    const replaceState = vi.fn()
    const loc = { hash: '#carry=GQC2.abc.12345678', pathname: '/play/', search: '?x=1' }
    expect(takeCarried(loc, { replaceState, state: null })).toBe('GQC2.abc.12345678')
    expect(replaceState).toHaveBeenCalledWith(null, '', '/play/?x=1')
    // React may run the initializer twice: the same answer, without touching the address again.
    expect(takeCarried({ ...loc, hash: '' }, { replaceState, state: null })).toBe('GQC2.abc.12345678')
    expect(replaceState).toHaveBeenCalledTimes(1)
  })

  it('ignores other fragments', async () => {
    vi.resetModules()
    const { takeCarried } = await import('../src/moved')
    const replaceState = vi.fn()
    expect(takeCarried({ hash: '#top', pathname: '/', search: '' }, { replaceState, state: null })).toBeNull()
    expect(replaceState).not.toHaveBeenCalled()
  })

  it('names the new address by host', () => expect(hostOf('https://calendar.nerdygerdy.net/play/')).toBe('calendar.nerdygerdy.net'))
})

describe('moved notice (old address)', () => {
  const notice = (campaigns: number, signedIn = false) =>
    renderToStaticMarkup(<MovedNotice movedTo="https://calendar.nerdygerdy.net/play/" campaigns={campaigns} payload={() => ({})} signedIn={signedIn} onClose={() => {}} />)

  it('offers to take the campaigns along, never via a server', () => {
    const html = notice(3)
    expect(html).toContain('now lives at <strong>calendar.nerdygerdy.net</strong>')
    expect(html).toContain('Your 3 campaigns are kept in this browser')
    expect(html).toContain('never sent to any server')
    expect(html).toContain('Take my campaigns to calendar.nerdygerdy.net')
  })

  it('just points the way with an empty desk, and mentions the account when signed in', () => {
    const html = notice(0, true)
    expect(html).toContain('Go to calendar.nerdygerdy.net')
    expect(html).toContain('signing in there brings them back')
  })
})

describe('carried over (new address)', () => {
  it('asks before importing', () => {
    const html = renderToStaticMarkup(<CarriedOver code="GQC2.x.y" onImport={async () => 'done'} onClose={() => {}} />)
    expect(html).toContain('Bring your campaigns over?')
    expect(html).toContain('Bring them over')
    expect(html).toContain('No, start fresh')
  })
})
