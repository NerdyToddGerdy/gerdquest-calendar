// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { campaign } from '@questender/engine/campaign'
import { campaignHeroes } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { ConfirmHero } from '../src/ui/ConfirmHero'
import { heroTenure } from '../src/ui/heroTenure'

const [a, b] = campaignHeroes(campaign('brightwatch'))
const first = (n: string) => n.split(' ')[0]

describe('ConfirmHero', () => {
  it('shows the hero and offers confirm (focused) and go back, without acting on render', () => {
    let calls = 0
    const html = renderToStaticMarkup(<ConfirmHero heroId={a.id} onConfirm={() => calls++} onCancel={() => calls++} />)
    expect(calls).toBe(0)
    expect(html).toContain(a.name)
    expect(html).toContain(a.title.replace(/'/g, '&#x27;'))
    expect(html).toContain(`Health ${a.maxHp}`)
    expect(html).toMatch(new RegExp(`<button[^>]*data-autofocus[^>]*>Yes, play as ${first(a.name)}`))
    expect(html).toContain('Go back')
    expect(html).toContain('role="dialog"')
  })
  it('explains a mid-story hand-off', () => {
    const html = renderToStaticMarkup(<ConfirmHero heroId={b.id} replacesId={a.id} onConfirm={() => {}} onCancel={() => {}} />)
    expect(html.replace(/&#x27;/g, "'")).toContain(`${a.name}’s story ends here; ${b.name} carries on.`)
  })
  it('words the tenure by hero setup: prologue, weekly hand-offs, practice week, or a chosen hero', () => {
    const fixed = BUNDLED_CATALOG.filter((c) => c.startHero)
    const prologue = fixed.filter((c) => !c.tutorial && !c.heroIds?.includes(c.startHero!))
    const weekly = fixed.filter((c) => !c.tutorial && c.heroIds?.includes(c.startHero!))
    const practice = fixed.filter((c) => c.tutorial)
    const chosen = BUNDLED_CATALOG.filter((c) => !c.startHero && c.heroIds?.length)
    for (const c of prologue) expect(heroTenure(c.startHero!, c)).toMatch(/for the prologue, then choose who carries on/)
    for (const c of weekly) expect(heroTenure(c.startHero!, c)).toMatch(/Each week hands the story to a different hero/)
    for (const c of practice) expect(heroTenure(c.startHero!, c)).toMatch(/practice week/)
    for (const c of chosen) expect(heroTenure(c.heroIds![0], c)).toBe('You’ll play this hero for the whole run.')
    expect(prologue.length + weekly.length + practice.length).toBeGreaterThan(0)
  })
})
