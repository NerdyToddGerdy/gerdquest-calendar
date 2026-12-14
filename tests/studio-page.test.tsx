// The campaign studio's page (src/create): each editor renders from a draft,
// with the weekday picker, the calendar of days and the review gate. The model
// behind it is tested in studio-model.test.ts; the API in infra/cdk/test/studio.test.ts.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AchievementsSection } from '../src/create/AchievementsSection'
import { AbilitiesSection } from '../src/create/AbilitiesSection'
import { CampaignSection } from '../src/create/CampaignSection'
import { CharactersSection } from '../src/create/CharactersSection'
import { CheckSection } from '../src/create/CheckSection'
import { DaysSection } from '../src/create/DaysSection'
import { MultiSelect } from '../src/create/fields'
import { FoesSection } from '../src/create/FoesSection'
import { GoodsSection } from '../src/create/GoodsSection'
import { parseTags, rollTagsIn, tagOptions, tidyTag } from '../src/create/tags'
import { Review } from '../src/create/Review'
import type { AdminClient } from '../src/create/adminClient'
import type { StudioClient } from '../src/create/studioClient'
import { datePages, emptyPack, newDay, newEnemy, newHero, newItem, setAction, type DraftPack } from '../src/create/model'
import { DraftList, Studio } from '../src/create/Studio'

const noop = () => {}
/** The first prop by this name in a rendered element tree (without running hooks). */
function findProp(node: unknown, name: string): unknown {
  if (!node || typeof node !== 'object') return undefined
  if (Array.isArray(node)) {
    for (const n of node) {
      const f = findProp(n, name)
      if (f) return f
    }
    return undefined
  }
  const props = (node as { props?: Record<string, unknown> }).props
  if (!props) return undefined
  return props[name] ?? findProp(props.children, name)
}
function week() {
  let p = emptyPack('Seven Doors', '2026-12-12')
  for (let i = 0; i < 6; i++) p = { ...p, pages: [...p.pages, newDay(p)] }
  p.pages[2] = setAction(p.pages[2]!, 'combat', 'thug')
  return datePages(p, { year: 2027, startWeekday: 3, weekendPages: false })
}
const choices = { items: [['ration', 'Ration'] as const], heroes: [], enemies: [['thug', 'Thug'] as const], craft: [] }

describe('campaign studio page', () => {
  it('says so when the studio is not switched on (no studio API in this build)', () => {
    expect(renderToStaticMarkup(<Studio />)).toContain('isn')
  })

  it('picks the start weekday, with every day of the week offered', () => {
    const html = renderToStaticMarkup(<CampaignSection pack={week()} onChange={noop} />)
    expect(html).toContain('Start day of the week')
    for (const d of ['Sunday', 'Monday', 'Wednesday', 'Saturday']) expect(html).toContain(d)
    expect(html).toContain('7 days, starting Wednesday 2027-01-06')
  })

  it('keeps "Saturday and Sunday share one page" ticked on a draft too short to reach a Saturday', () => {
    const one = emptyPack('One Door', '2026-12-12')
    const box = /<input type="checkbox"( checked="")?\/> Saturday and Sunday share one page/
    expect(renderToStaticMarkup(<CampaignSection pack={one} onChange={noop} />).match(box)![1]).toBeUndefined()
    const ticked = datePages(one, { year: one.authoredYear, startWeekday: 1, weekendPages: true })
    expect(renderToStaticMarkup(<CampaignSection pack={ticked} onChange={noop} />).match(box)![1]).toBe(' checked=""')
  })

  it('shows the days on their real weekdays, with what the player does', () => {
    const html = renderToStaticMarkup(<DaysSection pack={week()} onChange={noop} choices={choices} client={null} />)
    expect(html.match(/st-cal-day">(\w+)</g)!.map((m) => m.slice(12, -1))).toEqual(['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'])
    expect(html).toContain('Combat')
    expect(html).toContain('What the player does')
    expect(html).toContain('Uploading needs the studio server')
  })

  it('gives every hero and foe a picture, with its description', () => {
    const key = `img/${'d'.repeat(64)}.webp`
    const p = week()
    p.content = { ...p.content, heroes: [{ ...newHero('h1', 'Wren'), image: { key, alt: 'Wren at the door' } }], enemies: [newEnemy('f1', 'Gnasher')] }
    const heroes = renderToStaticMarkup(<CharactersSection pack={p} onChange={noop} baseHeroes={[]} client={null} />)
    expect(heroes).toContain('Picture')
    expect(heroes).toContain('value="Wren at the door"')
    expect(heroes).toContain('Take the picture off')
    expect(heroes).toContain('min="-5" max="10"')
    const foes = renderToStaticMarkup(<FoesSection pack={p} onChange={noop} client={null} />)
    expect(foes).toContain('Picture')
    expect(foes).toContain('Uploading needs the studio server')
  })

  it('lets an option go on the map, and shows where it is', () => {
    const p = week()
    const html = renderToStaticMarkup(<DaysSection pack={p} onChange={noop} choices={choices} client={null} />)
    expect(html).toContain('Put it on the map')
    const day = { ...p.pages[0]!, steps: [{ options: [{ label: 'North', result: 'Cold.', at: { x: 20, y: 30 } }, { label: 'South', result: 'Warm.' }] }] }
    const placed = renderToStaticMarkup(<DaysSection pack={{ ...p, pages: [day, ...p.pages.slice(1)] }} onChange={noop} choices={choices} client={null} />)
    expect(placed).toContain('On the map')
    expect(placed).toContain('Take it off the map')
  })

  it('tags a roll, and says which tags the campaign abilities look for', () => {
    const p = week()
    const day = { ...p.pages[0]!, steps: [{ options: [{ label: 'Pick the lock', check: { trait: 'dex' as const, tags: ['lockpick'] }, bands: [{ text: 'Open.' }] }] }] }
    const pack = { ...p, pages: [day, ...p.pages.slice(1)] }
    const html = renderToStaticMarkup(<DaysSection pack={pack} onChange={noop} choices={{ ...choices, abilityTags: ['lockpick'] }} client={null} />)
    expect(html).toContain('Roll tags (optional)')
    expect(html).toContain('role="combobox"')
    expect(html).toContain('aria-label="Remove lockpick"')
    expect(html).toContain('This campaign&#x27;s abilities look for: lockpick.')
    expect(renderToStaticMarkup(<DaysSection pack={pack} onChange={noop} choices={choices} client={null} />)).toContain('Common ones: lockpick, stealth')
  })

  it('picks abilities and tags from a searchable list, shown as chips', () => {
    const html = renderToStaticMarkup(<MultiSelect label="Abilities" values={['a1']} options={[['a1', 'Nimble'], ['a2', 'Stout']]} onChange={noop} hint="Search." />)
    expect(html).toContain('<label for=')
    expect(html).toContain('role="combobox"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('Nimble')
    expect(html).toContain('aria-label="Remove Nimble"')
    expect(html).not.toContain('Stout') // the list opens on focus
  })

  it('offers the tags an ability looks for first, then other rolls\' tags, then the common ones', () => {
    const opts = tagOptions([
      [['lockpick'], 'an ability looks for it'],
      [['lockpick', 'omens'], 'on another roll'],
    ])
    expect(opts[0]).toEqual(['lockpick', 'lockpick', 'an ability looks for it'])
    expect(opts[1]).toEqual(['omens', 'omens', 'on another roll'])
    expect(opts.filter(([t]) => t === 'lockpick')).toHaveLength(1)
    expect(opts.map(([t]) => t)).toContain('stealth')
    expect(tidyTag('  lore, ')).toBe('lore')
    expect(tidyTag(' , ')).toBe('')
    const day = { title: '', text: '', steps: [{ options: [{ label: 'Read', check: { trait: 'int' as const, tags: ['lore', 'omens'] } }, { label: 'Go', result: '' }] }] }
    expect(rollTagsIn([day, day])).toEqual(['lore', 'omens'])
  })

  it('gives abilities, foes and goods a page each', () => {
    const p: DraftPack = { ...week(), content: { abilities: [{ id: 'a1', name: 'Nimble', text: '', kind: 'passive', bonus: 1, tags: ['stealth'] }], heroes: [{ ...newHero('h1', 'Wren'), abilities: ['a1'] }], enemies: [newEnemy('f1', 'Gnasher')], items: [newItem('i1')] } }
    const abilities = renderToStaticMarkup(<AbilitiesSection pack={p} onChange={noop} />)
    expect(abilities).toContain('<h2>Abilities</h2>')
    expect(abilities).toContain('Add an ability')
    const foes = renderToStaticMarkup(<FoesSection pack={p} onChange={noop} client={null} />)
    expect(foes).toContain('<h2>Foes</h2>')
    expect(foes).not.toContain('Add an item')
    const goods = renderToStaticMarkup(<GoodsSection pack={p} onChange={noop} />)
    expect(goods).toContain('<h2>Goods</h2>')
    expect(goods).toContain('Add an item')
    expect(goods).not.toContain('Add a foe')
    // The Characters page picks from the abilities, and no longer makes them.
    const heroes = renderToStaticMarkup(<CharactersSection pack={p} onChange={noop} baseHeroes={[]} client={null} />)
    expect(heroes).toContain('aria-label="Remove Nimble"')
    expect(heroes).not.toContain('Add an ability')
  })

  it('picks starting heroes and a fight\'s foes from searchable lists', () => {
    const p = week()
    const heroes = renderToStaticMarkup(<CharactersSection pack={{ ...p, heroIds: ['b1'] }} onChange={noop} baseHeroes={[{ id: 'b1', name: 'Wren' }, { id: 'b2', name: 'Corin' }]} client={null} />)
    expect(heroes).toContain('Heroes a player can start with')
    expect(heroes).toContain('aria-label="Remove Wren"')
    expect(heroes).not.toContain('aria-label="Remove Corin"')
    expect(heroes).not.toContain('type="checkbox"')
    const fightDay = { ...p, pages: [setAction(p.pages[0]!, 'combat', 'thug'), ...p.pages.slice(1)] }
    const fight = renderToStaticMarkup(<DaysSection pack={fightDay} onChange={noop} choices={choices} client={null} />)
    expect(fight).toContain('aria-label="Remove Thug"')
  })

  it('takes a removed ability off the heroes that had it', () => {
    const p: DraftPack = { ...week(), content: { abilities: [{ id: 'a1', name: 'Nimble', text: '', kind: 'passive', bonus: 1, tags: [] }], heroes: [{ ...newHero('h1', 'Wren'), abilities: ['a1'] }] } }
    let saved: DraftPack | undefined
    const el = AbilitiesSection({ pack: p, onChange: (v) => (saved = v) })
    const remove = findProp(el, 'onRemove') as () => void
    remove()
    expect(saved!.content.abilities).toEqual([])
    expect(saved!.content.heroes![0]!.abilities).toEqual([])
  })

  it('splits typed tags on commas, without blanks or repeats', () => {
    expect(parseTags('lockpick, ')).toEqual(['lockpick'])
    expect(parseTags(' lockpick ,stealth,, lockpick')).toEqual(['lockpick', 'stealth'])
    expect(parseTags('')).toEqual([])
  })

  it('offers every unlock point for achievements', () => {
    const p = { ...week(), achievements: [{ id: 'one', name: 'One', hint: 'h', text: 't', when: { kind: 'finish' as const } }] }
    const html = renderToStaticMarkup(<AchievementsSection pack={p} onChange={noop} />)
    expect(html).toContain('One (Finish the campaign)')
  })

  it('holds back review while there are problems, and words them for people', () => {
    const draft = { id: 'x'.repeat(22), title: 'T', status: 'draft' as const, revision: 1, problems: 1, updated: '' }
    const html = renderToStaticMarkup(<CheckSection problems={['pages.0.title: Too small']} draft={draft} saved busy={false} onSubmit={noop} savedPack={{}} />)
    expect(html).toContain('Day 1, title: Too small')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Send for review/)
    expect(html).toContain('Fix the problems above first')
  })

  it('tells owners an AI-art draft (or one never asked) may only be published free', () => {
    const base = { title: 'T', status: 'approved' as const, revision: 1, problems: 0, updated: '' }
    const drafts = [
      { ...base, id: 'a'.repeat(22), title: 'Painted', rights: { version: 2, at: '', aiArt: false } },
      { ...base, id: 'b'.repeat(22), title: 'Generated', rights: { version: 2, at: '', aiArt: true } },
      { ...base, id: 'c'.repeat(22), title: 'Older', rights: { version: 1, at: '' } },
    ]
    const admin = {} as AdminClient
    const html = renderToStaticMarkup(<Review drafts={drafts} client={{} as StudioClient} admin={admin} onChanged={noop} onRead={noop} stage="prod" />)
    // Publishing here is this page's own stage: free for any, for sale only for own art.
    const rows = html.split('<tr>').slice(2)
    const row = (title: string) => rows.find((r) => r.includes(`>${title}<`))!
    expect(row('Painted')).toMatch(/<button[^>]*>Publish free on prod/)
    expect(row('Painted')).not.toMatch(/<button[^>]*disabled=""[^>]*>Publish for sale on prod/)
    for (const t of ['Generated', 'Older']) {
      expect(row(t)).toMatch(/<button[^>]*disabled=""[^>]*>Publish for sale on prod/)
      expect(row(t)).toContain('Free only:')
    }
    // The other stage stays the admin tool's.
    expect(row('Painted')).toContain(`studio:publish -- ${'a'.repeat(22)} --stage prod --to dev</code>`)
    expect(row('Generated')).toContain(`studio:publish -- ${'b'.repeat(22)} --free --stage prod --to dev</code>`)
    expect(html).toContain('AI art: free only')
    expect(html).toContain('Not asked: free only')
  })

  it('every draft table sorts by any column, both ways, and says which', async () => {
    const { DraftTable } = await import('../src/create/DraftTable')
    const { COLUMNS } = await import('../src/create/draftColumns')
    const row = (id: string, title: string, problems: number, updated: string) => ({ id, title, status: 'draft' as const, revision: 1, problems, updated })
    const drafts = [row('1', 'Beta', 2, '2026-12-01T00:00:00Z'), row('2', 'alpha', 0, '2026-12-03T00:00:00Z'), row('3', 'Gamma', 5, '2026-12-02T00:00:00Z')]
    const order = (html: string) => ['alpha', 'Beta', 'Gamma'].sort((x, y) => html.indexOf(`>${x}<`) - html.indexOf(`>${y}<`))
    const cols = [COLUMNS.title(noop), COLUMNS.problems, COLUMNS.updated]
    // Newest first to start with, marked on its header.
    const first = renderToStaticMarkup(<DraftTable label="t" drafts={drafts} columns={cols} />)
    expect(order(first)).toEqual(['alpha', 'Gamma', 'Beta'])
    expect(first).toMatch(/aria-sort="descending"><button[^>]*>Last saved/)
    // Each header is a button; the click handler flips the order (checked through the initial column).
    expect(order(renderToStaticMarkup(<DraftTable label="t" drafts={drafts} columns={cols} initial="title" />))).toEqual(['alpha', 'Beta', 'Gamma'])
    expect(order(renderToStaticMarkup(<DraftTable label="t" drafts={drafts} columns={cols} initial="problems" />))).toEqual(['alpha', 'Beta', 'Gamma'])
    expect((first.match(/<th [^>]*><button/g) ?? []).length).toBe(3)
  })
})

describe('built-in campaigns on the creator page (ADR 0011)', () => {
  const d = (id: string, title: string, extra: object = {}) => ({ id, title, status: 'draft' as const, revision: 0, problems: 0, updated: '2026-12-14T12:00:00Z', mine: false, ...extra })
  const html = (drafts: ReturnType<typeof d>[]) =>
    renderToStaticMarkup(<DraftList list={{ drafts, reviewer: true, creator: true }} client={{} as StudioClient} onOpen={noop} onChanged={noop} />)

  it('lists them on their own, by title, and not as drafts to review until one is sent', () => {
    const out = html([d('b1', 'The Starwake', { builtIn: 'starwake' }), d('b2', 'Saving Santa', { builtIn: 'santa', revision: 3 }), d('m1', 'My own', { mine: true })])
    expect(out).toContain('Built-in campaigns')
    expect(out.indexOf('Saving Santa')).toBeLessThan(out.indexOf('The Starwake'))
    expect(out).toContain('As in the game')
    const yours = out.slice(out.indexOf('Your campaigns'), out.indexOf('Built-in campaigns'))
    expect(yours).toContain('My own')
    expect(yours).not.toContain('Starwake')
    // Not sent, so not up for review as well: it's listed once.
    expect(out.split('The Starwake').length - 1).toBe(1)
  })

  it('a creator who is not an owner never gets the section', () => {
    expect(html([d('m1', 'My own', { mine: true })])).not.toContain('Built-in campaigns')
  })
})

describe('admins on the creator page', () => {
  const d = (id: string, title: string, extra: object = {}) => ({ id, title, status: 'draft' as const, revision: 1, problems: 0, updated: '2026-12-14T12:00:00Z', mine: false, ...extra })
  const html = (drafts: ReturnType<typeof d>[]) =>
    renderToStaticMarkup(<DraftList list={{ drafts, reviewer: true, liveEditor: true, creator: true }} client={{} as StudioClient} onOpen={noop} onChanged={noop} />)

  it("lists other creators' unsent drafts to open and change; sent ones are up for review", () => {
    const out = html([d('o1', 'Their work in progress'), d('o2', 'Their finished one', { status: 'submitted' })])
    const others = out.slice(out.indexOf("Other creators"))
    expect(out).toContain("Other creators&#x27; drafts")
    expect(others).toContain('Their work in progress')
    expect(out.split('Their work in progress').length - 1).toBe(1)
    expect(out.slice(0, out.indexOf("Other creators"))).not.toContain('Their finished one')
  })
})
