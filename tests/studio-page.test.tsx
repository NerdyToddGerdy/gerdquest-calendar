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
const choices = { items: [['ration', 'Ration'] as const], heroes: [], enemies: [['thug', 'Thug'] as const], craft: [], friends: [] }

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

  it("offers a Bookshop cover, falling back to the first day's picture, then the drawn scene", () => {
    const img = (c: string) => ({ key: `img/${c.repeat(64)}.webp`, alt: `picture ${c}` })
    const plain = week()
    expect(renderToStaticMarkup(<CampaignSection pack={plain} onChange={noop} />)).toContain('No cover and no day pictures: the Bookshop draws a scene.')
    const pictured = { ...plain, pages: plain.pages.map((p, i) => (i === 1 ? { ...p, image: img('b') } : p)) }
    expect(renderToStaticMarkup(<CampaignSection pack={pictured} onChange={noop} />)).toContain('the Bookshop shows the first day&#x27;s picture')
    const own = renderToStaticMarkup(<CampaignSection pack={{ ...pictured, theme: { scene: 'inn', mood: 'Fair', tags: [], color: { light: '#8a5300', dark: '#e8b25a' }, cover: img('a') } }} onChange={noop} />)
    expect(own).toContain('Your cover.')
    expect(own).toContain('Use the first day&#x27;s picture instead')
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
    // Closed, it shows its unlock and hint; open, how the shelf shows it, locked and earned.
    expect(html).toContain('<span class="st-unlock">Finish the campaign</span> <q>h</q>')
    expect(html).toMatch(/st-ach-locked.*\?\?\?.*<p>h<\/p>.*<strong>One<\/strong><p>t<\/p>/)
  })

  it('holds back review while there are problems, and words them for people', () => {
    const draft = { id: 'x'.repeat(22), title: 'T', status: 'draft' as const, revision: 1, problems: 1, updated: '' }
    const html = renderToStaticMarkup(<CheckSection problems={['pages.0.title: Too small']} draft={draft} saved busy={false} onSubmit={noop} savedPack={{}} />)
    expect(html).toContain('Day 1, title: Too small')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Send for review/)
    expect(html).toContain('Fix the problems above first')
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

describe('the campaigns table', () => {
  const d = (id: string, title: string, extra: object = {}) => ({ id, title, status: 'draft' as const, revision: 1, problems: 0, updated: '2026-12-14T12:00:00Z', mine: true, ...extra })
  type Row = ReturnType<typeof d>
  const html = (drafts: Row[], o: { reviewer?: boolean; initial?: Parameters<typeof DraftList>[0]['initial'] } = {}) =>
    renderToStaticMarkup(<DraftList list={{ drafts, reviewer: !!o.reviewer, liveEditor: !!o.reviewer, creator: true }} client={{} as StudioClient} onOpen={noop} onChanged={noop} initial={o.initial} />)
  /** The table's body rows, as text with tags removed. */
  const rows = (out: string) => out.slice(out.indexOf('<tbody>')).split('<tr').slice(1).map((r) => `<tr${r}`.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())

  it('is one table, with a checkbox, an Owner and a Status column, for every kind of campaign', () => {
    const out = html(
      [d('m1', 'My own'), d('o1', 'Their draft', { mine: false, ownerEmail: 'amy@example.test', status: 'submitted' }), d('b1', 'The Starwake', { builtIn: 'starwake', revision: 0, mine: false }), d('s1', 'Lent to me', { shared: true, mine: undefined })],
      { reviewer: true },
    )
    expect(out.match(/<table/g)).toHaveLength(1)
    expect(out).toMatch(/<th[^>]*><button[^>]*>Owner/)
    expect(out).toMatch(/<th[^>]*><button[^>]*>Status/)
    expect(out).toContain('aria-label="Select every campaign shown"')
    const text = rows(out)
    expect(text.find((r) => r.includes('My own'))).toContain('You')
    expect(text.find((r) => r.includes('Their draft'))).toContain('amy@example.test Needs review')
    expect(text.find((r) => r.includes('The Starwake'))).toContain('The game As in the game')
    expect(text.find((r) => r.includes('Lent to me'))).toContain('Shared with you')
    // Every row has its own checkbox.
    expect(out.match(/aria-label="Select [^"]+"/g)).toHaveLength(5)
  })

  it('shows every status in its words, with the review note on one that needs fixes', () => {
    const statuses = ['draft', 'submitted', 'in_review', 'needs_fixes', 'approved', 'published', 'taken_down'] as const
    const out = html(statuses.map((s, i) => d(`d${i}`, `C${i}`, { status: s, ...(s === 'needs_fixes' ? { note: 'Day 3 needs a picture.' } : {}) })))
    for (const label of ['Draft', 'Needs review', 'In review', 'Needs fixes', 'Ready to publish', 'Published', 'Taken down']) expect(out).toContain(`>${label}</span>`)
    expect(out).toContain('title="Review note: Day 3 needs a picture."')
  })

  it('narrows the rows by status, owner and search', () => {
    const drafts = [d('a', 'Alpha', { status: 'submitted' }), d('b', 'Beta'), d('c', 'Gamma', { mine: false, ownerEmail: 'amy@example.test', status: 'submitted' })]
    const titles = (out: string) => rows(out).map((r) => r.split(' ')[0])
    expect(titles(html(drafts, { reviewer: true, initial: { filters: { q: '', statuses: ['submitted'], owner: 'all' } } })).sort()).toEqual(['Alpha', 'Gamma'])
    expect(titles(html(drafts, { reviewer: true, initial: { filters: { q: '', statuses: [], owner: 'email:amy@example.test' } } }))).toEqual(['Gamma'])
    expect(titles(html(drafts, { reviewer: true, initial: { filters: { q: 'bet', statuses: [], owner: 'all' } } }))).toEqual(['Beta'])
    expect(html(drafts, { initial: { filters: { q: 'zzz', statuses: [], owner: 'all' } } })).toContain('No campaigns match these filters.')
  })

  it('offers admins the review and publishing actions, and creators only export and delete', () => {
    const drafts = [d('a', 'Alpha', { status: 'submitted', mine: false })]
    const admin = html(drafts, { reviewer: true })
    for (const a of ['Start review', 'Approve', 'Needs fixes…', 'Take down…', 'Export JSON', 'Delete…']) expect(admin).toContain(`>${a}</button>`)
    const creator = html([d('a', 'Alpha')])
    expect(creator).toContain('>Export JSON</button>')
    expect(creator).not.toContain('>Approve</button>')
    // Nothing ticked: nothing to do yet.
    expect(creator).toMatch(/disabled=""[^>]*title="Select campaigns first"[^>]*>Export JSON/)
    // Ticked: enabled only when it applies to every row ticked.
    const ticked = html(drafts, { reviewer: true, initial: { selected: ['a'] } })
    expect(ticked).not.toMatch(/disabled=""[^>]*>Approve</)
    expect(ticked).toMatch(/disabled=""[^>]*>Restore</)
  })

  it('switches to Monitoring: how each campaign plays, sortable by any number', () => {
    const drafts = [d('a', 'Alpha', { status: 'published', campaignId: 'alpha', published: { campaignId: 'alpha', at: '2026-12-01T00:00:00Z', free: true } }), d('b', 'Beta')]
    const stats = { days: 4, campaigns: [{ campaign: 'alpha', started: 8, finished: 2, pages: 40, ratings: 2, stars: 4.5, daily: [0, 2, 10, 28] }] }
    const out = html(drafts, { initial: { view: 'monitoring', stats } })
    expect(out).toMatch(/role="tab" aria-selected="true"[^>]*>Monitoring/)
    for (const c of ['Started', 'Finished', 'Completion', 'Pages played', 'Pages per run', 'Rating', 'Trend']) expect(out).toMatch(new RegExp(`<button[^>]*>${c}<`))
    const alpha = rows(out).find((r) => r.startsWith('Alpha'))!
    expect(alpha).toContain('8 2 25% 40 5 4.5 ★ (2)')
    expect(alpha).toContain('▲ 1800%')
    expect(rows(out).find((r) => r.startsWith('Beta'))).toContain('— — — —')
    // Workflow's columns are gone.
    expect(out).not.toMatch(/<button[^>]*>To fix</)
  })

  it('lists every column in the Columns menu, with Title always shown', () => {
    const out = html([d('a', 'Alpha')])
    const menu = out.slice(out.indexOf('<summary>Columns'))
    for (const c of ['Title', 'Owner', 'Status', 'To fix', 'Price', 'Saves', 'Last saved']) expect(menu).toContain(`${c}</label>`)
    expect(menu).toMatch(/<input type="checkbox" disabled="" checked=""\/>Title/)
    // Saves starts hidden.
    expect(out).not.toMatch(/<button[^>]*>Saves</)
  })
})
