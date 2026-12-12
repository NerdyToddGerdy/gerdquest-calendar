// @vitest-environment node
// Pack format 3: a studio campaign's own heroes and foes can carry an uploaded
// picture, which the game shows in place of the drawn portrait. Uses a
// test-only campaign built from the tutorial's pages, so nothing here depends
// on any written story.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { campaign, registerCampaign } from '@questender/engine/campaign'
import { KNOWN_IDS } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { PackError, parsePack } from '@questender/engine/packSchema'
import type { Campaign, EnemyDef, HeroDef } from '@questender/engine/types'
import { Portrait, SceneActor } from '../src/ui/Portrait'
import { uploadedPortrait } from '../src/ui/portraits/uploaded'

// The game's image host, switchable per test (the real one comes from VITE_ASSETS_URL).
const assets = vi.hoisted(() => ({ host: 'https://img.test' as string | null }))
vi.mock('../src/ui/imageUrl', () => ({
  imageUrl: (key: string, base: string | null | undefined = assets.host) => (base && /^img\/[0-9a-f]{64}\.webp$/.test(key) ? `${base}/${key}` : null),
}))

const json = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
const KEY = `img/${'c'.repeat(64)}.webp`

void BUNDLED_CATALOG
const HERO: HeroDef = {
  id: 'pt-hero', name: 'Wren', title: 'Keeper', blurb: 'Keeps the light.', color: '#336699',
  traits: { str: 1, dex: 1, con: 1, int: 1, wis: 1, cha: 1 }, maxHp: 10, atk: 1, def: 10, dmgDie: 6, weapon: 'Stick', glint: 5, abilities: [], levels: {},
  image: { key: KEY, alt: 'Wren holding a lantern' },
}
const FOE: EnemyDef = { id: 'pt-foe', name: 'Gnasher', text: 'All teeth.', ac: 10, toughness: 1, hits: 12, dmg: 2, image: { key: KEY, alt: 'A gnasher, all teeth' } }
const PLAIN_FOE: EnemyDef = { id: 'pt-plain', name: 'Lurker', text: 'Waits.', ac: 10, toughness: 1, hits: 12, dmg: 2 }

function portraitPack(): Campaign {
  const c = json(campaign('tutorial'))
  return {
    ...c, id: 'portraittest', title: 'Portrait test', tutorial: undefined, packFormat: 3,
    content: { ...c.content, heroes: [...(c.content?.heroes ?? []), HERO], enemies: [...(c.content?.enemies ?? []), FOE, PLAIN_FOE] },
  }
}
const pack = portraitPack()
registerCampaign(pack)

describe('pack schema: hero and foe pictures', () => {
  it('accepts them', () => {
    expect(() => parsePack(json(pack), KNOWN_IDS, 'portraittest')).not.toThrow()
  })

  it('refuses a picture that is not an uploaded key, or has no description', () => {
    for (const image of [{ key: 'https://example.com/a.webp', alt: 'x' }, { key: KEY, alt: '' }]) {
      const c = json(pack)
      c.content!.enemies!.find((e) => e.id === FOE.id)!.image = image
      expect(() => parsePack(c, KNOWN_IDS, 'portraittest'), image.key).toThrow(PackError)
    }
  })

  it('asks for packFormat 3', () => {
    expect(() => parsePack({ ...json(pack), packFormat: 2 }, KNOWN_IDS, 'portraittest')).toThrow(/hero and foe pictures need packFormat 3/)
  })
})

describe('uploaded portraits in the game', () => {
  it('come from the image host, for heroes and foes that have one', () => {
    expect(uploadedPortrait(HERO.id)).toEqual({ src: `https://img.test/${KEY}`, alt: 'Wren holding a lantern' })
    expect(uploadedPortrait(FOE.id)?.src).toBe(`https://img.test/${KEY}`)
    expect(uploadedPortrait(PLAIN_FOE.id)).toBeNull()
    expect(uploadedPortrait('no-such-id')).toBeNull()
    expect(uploadedPortrait(HERO.id, null)).toBeNull()
  })

  it('show on cards and in scenes, described for screen readers', () => {
    const card = renderToStaticMarkup(<Portrait id={HERO.id} name={HERO.name} />)
    expect(card).toContain(`src="https://img.test/${KEY}"`)
    expect(card).toContain('alt="Wren holding a lantern"')
    const scene = renderToStaticMarkup(<svg><SceneActor id={FOE.id} x={300} y={197} height={118} flip /></svg>)
    expect(scene).toContain(`href="https://img.test/${KEY}"`)
  })

  it('leave the drawn foe without an image host', () => {
    assets.host = null
    try {
      const html = renderToStaticMarkup(<Portrait id={FOE.id} name={FOE.name} />)
      expect(html).not.toContain('<img')
      expect(html).toContain('<svg')
    } finally {
      assets.host = 'https://img.test'
    }
  })
})
