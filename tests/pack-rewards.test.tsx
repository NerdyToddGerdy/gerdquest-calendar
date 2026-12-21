// Rewards and looks as data (issue #90): a campaign's keepsakes, page looks,
// token rims, emblem, finish achievement and New Campaign card come from its
// catalog entry, so a campaign that arrives as data brings its own.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { achievementDef, allAchievements } from '@questender/engine/achievements'
import { registerCatalog } from '@questender/engine/campaign'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { entrySchema } from '@questender/engine/packSchema'
import { emptyProgress } from '@questender/engine/progress'
import { hasRerollKeepsake, keepsakesEarned, rewardTheme, stylesUnlocked } from '@questender/engine/rewards'
import { emblemArt, emblemId, rimLook, tokenUnlocksFor } from '@questender/engine/tokens'
import type { CampaignEntry, GameState } from '@questender/engine/types'
import { campaignTheme } from '../src/ui/campaignThemes'
import { campColor } from '../src/ui/colors'
import { styleAttrs } from '../src/ui/styleAttrs'
import { Token } from '../src/ui/Token'

describe('bundled campaigns carry their rewards and looks as data', () => {
  for (const e of BUNDLED_CATALOG) {
    it(`${e.id}: its catalog entry passes the schema and has rewards and a theme`, () => {
      const r = entrySchema.safeParse(JSON.parse(JSON.stringify(e)))
      expect(r.success, r.error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n')).toBe(true)
      // The tutorial (#149) earns nothing of its own: its week is practice.
      if (!e.tutorial) expect(e.rewards).toBeDefined()
      expect(e.theme).toBeDefined()
    })
  }

  it('the --camp-<id> colours in App.css match each entry’s theme colours', () => {
    const css = readFileSync(join(__dirname, '..', 'src', 'App.css'), 'utf8')
    const block = (selector: string) => {
      const i = css.indexOf(`${selector} {\n  --camp-`)
      expect(i, selector).toBeGreaterThan(-1)
      return css.slice(i, css.indexOf('}', i))
    }
    const dark = block(':root')
    const light = block(":root[data-theme='light']")
    for (const e of BUNDLED_CATALOG) {
      expect(dark, `${e.id} dark`).toContain(`--camp-${e.id}: ${e.theme!.color.dark};`)
      expect(light, `${e.id} light`).toContain(`--camp-${e.id}: ${e.theme!.color.light};`)
    }
  })
})

describe('a campaign that exists only as data', () => {
  // As it might arrive from storage: plain JSON, validated before it's registered.
  const json = {
    id: 'lantern-isle',
    title: 'Lantern Isle',
    blurb: 'A test campaign that exists only as data.',
    authoredYear: 2026,
    rulesetId: 'modern',
    pageCount: 30,
    firstDate: '2026-01-05',
    rewards: {
      milestones: [2, 5, 10, 20, 30],
      keepsakes: [
        { name: 'Wick stub', text: 'Short, black and still smelling of the first night.' },
        { name: 'Lucky taper', text: 'Once a week, it lets you try again.' },
        { name: 'Ferry token', text: 'Worn smooth by a hundred crossings.' },
        { name: 'Salt lamp', text: 'It glows faintly pink when the tide is in.' },
        { name: 'Keeper’s key', text: 'It opens the lamp room, and nothing else at all.' },
      ],
      styles: { paper: { name: 'Isle paper', tint: '#3a9ad9' }, dice: { name: 'Isle dice', tint: '#d9a03a' }, edge: { name: 'Isle edge', tint: '#9a3ad9' } },
      rims: [
        { name: 'Wick rim', outer: '#123456', inner: '#654321', motif: 'pearl' },
        { name: 'Flame rim', outer: '#ff8800', inner: '#882200' },
      ],
      emblem: { name: 'Lantern emblem', art: 'lighthouse' },
      finish: { name: 'Lit the isle', text: 'Every lantern on the isle is burning.' },
    },
    theme: { scene: 'isle_harbour', mood: 'Island', tags: ['Lanterns', 'Ferries'], color: { light: '#1c5a8a', dark: '#5aa8e0' } },
  }
  const r = entrySchema.safeParse(json)
  if (!r.success) throw new Error(r.error.message)
  const entry = json as CampaignEntry
  registerCatalog(entry)
  const finishedRun = { campaignId: 'lantern-isle', startDate: '2026-01-05', finished: true, journal: [] } as unknown as GameState

  it('earns its own keepsakes and page looks, with the reroll on the second keepsake', () => {
    expect(rewardTheme('lantern-isle').keepsakes.map((k) => [k.id, k.days])).toEqual([
      ['lantern-isle-k2', 2], ['lantern-isle-k5', 5], ['lantern-isle-k10', 10], ['lantern-isle-k20', 20], ['lantern-isle-k30', 30],
    ])
    expect(keepsakesEarned('lantern-isle', 9).map((k) => k.name)).toEqual(['Wick stub', 'Lucky taper'])
    expect(hasRerollKeepsake('lantern-isle', 4)).toBe(false)
    expect(hasRerollKeepsake('lantern-isle', 5)).toBe(true)
    expect(stylesUnlocked('lantern-isle', 10).map((s) => `${s.category}:${s.name}`)).toEqual(['edge:Isle edge', 'paper:Isle paper', 'dice:Isle dice'])
  })

  it('earns its own rims and emblem token, drawn from its data', () => {
    expect(tokenUnlocksFor('lantern-isle', 30)).toEqual(['lantern-isle-border1', 'lantern-isle-border2', emblemId('lantern-isle')])
    expect(rimLook('lantern-isle-border1')).toEqual(json.rewards.rims[0])
    expect(emblemArt('lantern-isle')).toBe('lighthouse')
    const html = renderToStaticMarkup(<Token avatar={emblemId('lantern-isle')} border="lantern-isle-border1" label="t" />)
    expect(html).toContain('stop-color="#123456"')
    expect(html).toContain('stop-color="#654321"')
    // The emblem is tinted with the first rim's outer colour, as the bundled ones are.
    expect(html).toContain('color:#123456')
  })

  it('has its own finish achievement, earned by finishing a run', () => {
    const ctx = { states: [finishedRun], progress: emptyProgress(), today: '2026-02-10' }
    const a = achievementDef('finish-lantern-isle')!
    expect([a.name, a.hint, a.text]).toEqual(['Lit the isle', 'Finish Lantern Isle.', 'Every lantern on the isle is burning.'])
    expect(a.check(ctx)).toBe(true)
    expect(a.check({ ...ctx, states: [{ ...finishedRun, finished: false }] })).toBe(false)
    expect(allAchievements().at(-1)!.id).toBe('finish-lantern-isle')
  })

  it('gets a card coloured from its data, generic scene art, and a desk colour', () => {
    const t = campaignTheme('lantern-isle')!
    expect(t.className).toBe('theme-data')
    expect(t.scene).toBe('inn')
    expect(t.style).toMatchObject({ '--theme': 'light-dark(#1c5a8a, #5aa8e0)' })
    const slot = { id: 'x', state: { campaignId: 'lantern-isle' } }
    expect(campColor([slot], slot)).toBe('var(--camp-lantern-isle, light-dark(#1c5a8a, #5aa8e0))')
  })

  it('draws its tinted page looks without any CSS of its own', () => {
    const a = styleAttrs({ paper: 'lantern-isle-paper', dice: 'lantern-isle-dice', edge: null })
    expect(a['data-paper']).toBe('lantern-isle-paper')
    expect(a.style).toEqual({
      '--paper': 'color-mix(in srgb, #3a9ad9 10%, var(--panel))',
      '--die-fill': 'color-mix(in srgb, #d9a03a 24%, var(--panel))',
      '--die-stroke': '#d9a03a',
      // The 3D die is the tint itself, with numbers that stand out on it (dark on this light gold).
      '--die3d-body': '#d9a03a',
      '--die3d-numbers': '#1f1a12',
    })
    expect(styleAttrs({ dice: 'lantern-isle-dice' }).style).toMatchObject({ '--die3d-body': '#d9a03a' })
    // Bundled looks have hand-written CSS, so they get no inline variables.
    expect(styleAttrs({ paper: 'brightwatch-paper' }).style).toBeUndefined()
    // "Each campaign's own" sets nothing, so the campaign's usual look shows.
    expect(styleAttrs({ paper: null, edge: null, dice: null })).toEqual({})
    expect(styleAttrs(undefined)).toEqual({})
  })
})

describe('reward and look validation', () => {
  const base = () => JSON.parse(JSON.stringify(BUNDLED_CATALOG[0])) as Record<string, any>
  const issues = (x: unknown) => entrySchema.safeParse(x).error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n') ?? ''

  it('only allows hex colours (they end up in inline CSS)', () => {
    const e = base()
    e.theme.color.dark = 'red; background: url(x)'
    e.rewards.rims[0].outer = 'var(--x)'
    const out = issues(e)
    expect(out).toMatch(/theme\.color\.dark: a hex colour/)
    expect(out).toMatch(/rewards\.rims\.0\.outer: a hex colour/)
  })

  it('needs five rising milestones, five keepsakes, a known emblem and a theme- class', () => {
    const e = base()
    e.rewards.milestones = [7, 7, 100, 200, 365]
    e.rewards.keepsakes.pop()
    e.rewards.emblem.art = 'dragon'
    e.theme.className = 'evil class'
    const out = issues(e)
    expect(out).toMatch(/rewards\.milestones: milestones must rise/)
    expect(out).toMatch(/rewards\.keepsakes/)
    expect(out).toMatch(/rewards\.emblem\.art/)
    expect(out).toMatch(/theme\.className: a theme-… class/)
  })
})

describe('more keepsakes', () => {
  const base = () => JSON.parse(JSON.stringify(BUNDLED_CATALOG[0])) as Record<string, any>
  const issues = (x: unknown) => entrySchema.safeParse(x).error?.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n') ?? ''
  const more = (n: number) => {
    const e = base()
    e.rewards.milestones = Array.from({ length: n }, (_, i) => (i + 1) * 3)
    e.rewards.keepsakes = Array.from({ length: n }, (_, i) => ({ name: `Keepsake ${i + 1}`, text: 'Kept.' }))
    return e
  }

  it('a campaign may have five to eight, one per milestone', () => {
    expect(issues(more(5))).toBe('')
    expect(issues(more(8))).toBe('')
    expect(issues(more(9))).toMatch(/rewards\.milestones/)
    const e = more(7)
    e.rewards.keepsakes.pop()
    expect(issues(e)).toMatch(/rewards\.keepsakes: one keepsake per milestone/)
  })
})

describe('dice looks', () => {
  it('are plain colours: SVG dice paint a CSS gradient black', async () => {
    const { readFileSync, readdirSync } = await import('node:fs')
    // App.css plus each campaign's own CSS (src/ui/scenes/<id>.css).
    const dir = new URL('../src/ui/scenes/', import.meta.url)
    const css = [new URL('../src/App.css', import.meta.url), ...readdirSync(dir).filter((n) => n.endsWith('.css')).map((n) => new URL(n, dir))].map((u) => readFileSync(u, 'utf8')).join('\n')
    const fills = [...css.matchAll(/--die-fill:\s*([^;]+);/g)].map((m) => m[1])
    expect(fills.length).toBeGreaterThan(4)
    for (const f of fills) expect(f, f).not.toMatch(/gradient|url\(/)
  })

  it('each dice style is designed for the 3D dice too: body, numbers and a known material', async () => {
    const { readFileSync, readdirSync } = await import('node:fs')
    const dir = new URL('../src/ui/scenes/', import.meta.url)
    const css = [new URL('../src/App.css', import.meta.url), ...readdirSync(dir).filter((n) => n.endsWith('.css')).map((n) => new URL(n, dir))].map((u) => readFileSync(u, 'utf8')).join('\n')
    const rules = [...css.matchAll(/\[data-dice='([^']+)'\]\s*\{([^}]*)\}/g)]
    expect(rules.length).toBeGreaterThan(8)
    const hexList = /^#[0-9a-f]{6}(\s*,\s*#[0-9a-f]{6})*$/i
    for (const [, id, body] of rules) {
      const v = (name: string) => new RegExp(`--die3d-${name}:\\s*([^;]+);`).exec(body)?.[1].trim()
      // Plain hex colours (or a list of them): the canvas that paints the faces needs real colours.
      expect(v('body'), id).toMatch(hexList)
      expect(v('numbers'), id).toMatch(hexList)
      const bodies = v('body')!.split(',').length
      const numbers = v('numbers')!.split(',').length
      // A list of numbers colours pairs with the bodies, so it must match their count.
      if (numbers > 1) expect(numbers, id).toBe(bodies)
      const material = v('material')
      if (material) expect(['plastic', 'metal', 'wood', 'glass'], id).toContain(material)
    }
  })
})
