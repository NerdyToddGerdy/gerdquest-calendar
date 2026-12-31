// @vitest-environment node
// Pack format 6: friends standing in a page's scene, and foes marked as bosses.
// Uses a test-only campaign built from the tutorial's pages.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { campaign, registerCampaign } from '@questender/engine/campaign'
import { KNOWN_IDS, registerContent } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { releasePack } from '@questender/engine/packRelease'
import { PackError, parsePack } from '@questender/engine/packSchema'
import { imageFor } from '@questender/engine/state'
import type { Campaign, EnemyDef, FriendDef } from '@questender/engine/types'
import { Scene } from '../src/ui/Scene'
import { isBoss } from '../src/ui/portraits/uploaded'

vi.mock('../src/ui/imageUrl', () => ({ imageUrl: (key: string) => `https://img.test/${key}`, focusPosition: () => '50% 50%', frameRatio: () => 2 }))

void BUNDLED_CATALOG
const key = (c: string) => `img/${c.repeat(64)}.webp`
const friend = (n: string): FriendDef => ({ id: `fr-${n}`, name: n.toUpperCase(), image: { key: key(n), alt: n } })
const foe = (id: string, boss?: boolean): EnemyDef => ({ id, name: id, text: '', ac: 10, toughness: 1, hits: 12, dmg: 2, image: { key: key('f'), alt: id }, ...(boss ? { boss } : {}) })

const base = structuredClone(campaign('tutorial'))
const pack: Campaign = {
  ...base, id: 'friendtest', title: 'Friend test', tutorial: undefined, packFormat: 6,
  pages: base.pages.map((p, i) => (i === 0 ? { ...p, friends: ['fr-a', 'fr-b'] } : i === base.pages.length - 1 ? { ...p, friends: ['fr-c'] } : p)),
  content: { ...base.content, friends: ['a', 'b', 'c'].map(friend), enemies: [...(base.content?.enemies ?? []), foe('fr-big', true), foe('fr-small')] },
}
registerCampaign(pack)
// A friend in a draft whose picture isn't there yet, and one with the seat at the top of theirs.
registerContent('friendtest-draft', { friends: [{ id: 'fr-bare', name: 'Bare' }, { ...friend('a'), id: 'fr-high', seat: { x: 50, y: 0 } }] })
const problems = (patch: (c: Campaign) => void) => {
  const c = structuredClone(pack)
  patch(c)
  try {
    parsePack(c, KNOWN_IDS, 'friendtest')
    return ''
  } catch (e) {
    return (e as PackError).problems.join('\n')
  }
}
const draw = (actors: Parameters<typeof Scene>[0]['actors']) => renderToStaticMarkup(<Scene scene="inn" icons={[]} found={[]} disabled onFind={() => {}} actors={actors} />)
const heightOf = (html: string, k: string) => Number(new RegExp(`<image href="https://img\\.test/${key(k)}"[^>]* height="([\\d.]+)"`).exec(html)?.[1])

describe('friends and bosses in a pack', () => {
  it('are accepted', () => expect(problems(() => {})).toBe(''))
  it('need format 6', () => expect(problems((c) => { c.packFormat = 5 })).toContain('friends and foes marked as bosses need packFormat 6'))
  it('need a picture, and an id the pack has', () => {
    expect(problems((c) => { delete c.content!.friends![0]!.image })).toMatch(/content\.friends\.0\.image/)
    expect(problems((c) => { c.pages[0]!.friends = ['fr-nobody'] })).toContain('unknown friend "fr-nobody"')
  })
  it('are at most two on a page', () => expect(problems((c) => { c.pages[0]!.friends = ['fr-a', 'fr-b', 'fr-c'] })).toMatch(/pages\.0\.friends/))
  it('can be ridden, from format 7, by the hero of a page they are not also standing on', () => {
    const ride = (c: Campaign) => { c.packFormat = 7; c.pages[1]!.mount = 'fr-b'; c.content!.friends![1]!.seat = { x: 40, y: 30 } }
    expect(problems(ride)).toBe('')
    expect(problems((c) => { ride(c); c.packFormat = 6 })).toContain('riding a friend (mount, seat) needs packFormat 7')
    expect(problems((c) => { ride(c); c.pages[1]!.mount = 'fr-nobody' })).toContain('unknown friend "fr-nobody"')
    expect(problems((c) => { ride(c); c.pages[1]!.friends = ['fr-b'] })).toContain('take them out of the page')
    expect(problems((c) => { ride(c); c.content!.friends![1]!.seat = { x: 140, y: 30 } })).toMatch(/seat/)
  })
  it('can have weather over a page, from format 8', () => {
    const rain = (c: Campaign) => { c.packFormat = 8; c.pages[0]!.weather = 'rain' }
    expect(problems(rain)).toBe('')
    expect(problems((c) => { rain(c); c.packFormat = 7 })).toContain("a page's weather needs packFormat 8")
    expect(problems((c) => { rain(c); c.pages[0]!.weather = 'frogs' as never })).toMatch(/pages\.0\.weather/)
  })
  it('can swap a page\'s picture by what happened earlier, from format 9', () => {
    const img = (n: string) => ({ key: key(n), alt: n })
    const swap = (c: Campaign) => {
      c.packFormat = 9
      c.pages[0]!.steps[0]!.options[0]!.effects = [{ type: 'flag', id: 'fr_wild' }]
      c.pages[1]!.image = img('a')
      c.pages[1]!.imageIf = [{ if: 'fr_wild', ...img('b') }, { if: '!fr_wild', ...img('c') }]
    }
    expect(problems(swap)).toBe('')
    expect(problems((c) => { swap(c); c.packFormat = 8 })).toContain('(imageIf) need packFormat 9')
    expect(problems((c) => { swap(c); delete c.pages[1]!.image })).toContain('pages.1.imageIf: the page needs its own image too')
    expect(problems((c) => { swap(c); c.pages[1]!.imageIf![0]!.if = 'fr_typo' })).toContain('pages.1.imageIf.0.if: no page sets "fr_typo"')
    const day = { ...pack.pages[1]!, image: img('a'), imageIf: [{ if: 'fr_wild', ...img('b') }, { if: `won:${pack.pages[0]!.id}`, ...img('c') }] }
    expect(imageFor({ flags: [] }, day)!.alt).toBe('a')
    expect(imageFor({ flags: ['fr_wild', `won:${pack.pages[0]!.id}`] }, day)!.alt).toBe('b')
    expect(imageFor({ flags: [`won:${pack.pages[0]!.id}`] }, day)!.alt).toBe('c')
  })
  it('stay on the server until a released page names them', () => {
    expect(releasePack(pack, 0).content!.friends!.map((f) => f.id)).toEqual(['fr-a', 'fr-b'])
  })
})

describe('friends and bosses in a scene', () => {
  it('draws friends, turned to the hero, and smaller in a fight', () => {
    const calm = draw({ friends: ['fr-a', 'fr-b'] })
    expect(calm).toContain('scale(-1 1)')
    const fight = draw({ friends: ['fr-a'], foes: ['fr-small'] })
    expect(heightOf(fight, 'a')).toBeLessThan(heightOf(calm, 'a'))
    expect(heightOf(calm, 'b')).toBeGreaterThan(0)
  })
  it('has the hero ride a friend, seated where the friend says, with foes in the air', () => {
    const ground = draw({ hero: 'fr-b', foes: ['fr-small'] })
    const air = draw({ hero: 'fr-b', mount: 'fr-a', foes: ['fr-small'] })
    const y = (html: string, k: string) => Number(new RegExp(`<image href="https://img\\.test/${key(k)}"[^>]* y="([\\d.-]+)"`).exec(html)?.[1])
    // The rider is drawn on top, with the legs faded out at the seat.
    expect(air.indexOf(key('b'))).toBeGreaterThan(air.indexOf(key('a')))
    expect(air).toContain('mask="url(#scene-rider)"')
    expect(y(air, 'b')).toBeLessThan(y(ground, 'b'))
    expect(y(air, 'f')).toBeLessThan(y(ground, 'f'))
  })
  it('keeps the rider in the picture when the seat is at the very top', () => {
    const html = draw({ hero: 'fr-b', mount: 'fr-high' })
    expect(Number(new RegExp(`<image href="https://img\\.test/${key('b')}"[^>]* y="([\\d.-]+)"`).exec(html)?.[1])).toBeGreaterThanOrEqual(0)
  })
  it('stands the hero in the scene when the mount is unknown', () => {
    expect(draw({ hero: 'fr-b', mount: 'fr-nobody' })).toBe(draw({ hero: 'fr-b' }))
  })
  it('keeps everyone on the ground when the ridden friend has no picture', () => {
    expect(draw({ hero: 'fr-b', mount: 'fr-bare', foes: ['fr-small'] })).toBe(draw({ hero: 'fr-b', foes: ['fr-small'] }))
  })
  it('moves characters inside the flip, so moving never turns them round, and hovers those in the air', () => {
    const calm = draw({ hero: 'fr-b', friends: ['fr-a'] })
    expect(calm).toMatch(/scale\(-1 1\)"><g class="idle-breathe"/)
    const air = draw({ hero: 'fr-b', mount: 'fr-a', foes: ['fr-small'] })
    expect(air).toMatch(/scale\(-1 1\)"><g class="idle-hover"/)
    // The pair hover as one: the rider doesn't also move alone.
    expect(air).toContain('scene-ride idle-hover')
    expect(air).not.toContain('idle-breathe')
  })
  it('knows a foe the creator marked as a boss', () => {
    expect(isBoss('fr-big')).toBe(true)
    expect(isBoss('fr-small')).toBe(false)
  })
})
