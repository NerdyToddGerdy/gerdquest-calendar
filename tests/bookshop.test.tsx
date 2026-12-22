// The Bookshop (#3): the New Campaign screen as a store. Free and paid
// campaigns on shelves by kind, a badge on each, and what each earns by
// playing (never sold). Campaigns are picked by data traits, not by story.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { campaignEntry, comingUp, listCatalog, nextSeasonOpen } from '@questender/engine/campaign'
import type { CampaignEntry } from '@questender/engine/types'
import type { LibraryEntry } from '@gerdquest/api-types/commerce'
import { fetchListings, opensIn, rewardsLine } from '../src/bookshop'
import type { CommerceApi } from '../src/cloud/commerceClient'
import { registerLibrary } from '../src/paidCampaigns'
import { writeJSON } from '../src/storage'
import { NewCampaign } from '../src/ui/NewCampaign'
import { stubStorage } from './helpers/storage'

const seasonal = () => listCatalog().filter((c): c is CampaignEntry & { season: NonNullable<CampaignEntry['season']> } => !!c.season)
const pad = (n: number) => String(n).padStart(2, '0')

describe('Coming up: seasonal campaigns out of their month', () => {
  it('lists each one the month before it opens, opening on the 1st of its month', () => {
    for (const c of seasonal()) {
      const month = c.season.month
      const before = month === 1 ? `2027-12-15` : `2027-${pad(month - 1)}-15`
      const opens = month === 1 ? '2028-01-01' : `2027-${pad(month)}-01`
      expect(comingUp(before).map((e) => e.id), c.id).toContain(c.id)
      expect(nextSeasonOpen(c, before), c.id).toBe(opens)
    }
  })

  it('takes it off the shelf while it can be started, and then points to next year', () => {
    for (const c of seasonal()) {
      const first = `2027-${pad(c.season.month)}-01`
      expect(comingUp(first).map((e) => e.id), c.id).not.toContain(c.id)
      expect(nextSeasonOpen(c, first), c.id).toBe(`2028-${pad(c.season.month)}-01`)
    }
  })

  it('puts the soonest first, and never a year-round campaign', () => {
    const list = comingUp('2027-06-15')
    const dates = list.map((c) => nextSeasonOpen(c, '2027-06-15')!)
    expect(dates).toEqual([...dates].sort())
    expect(list.every((c) => !!c.season)).toBe(true)
  })
})

describe('the public catalog', () => {
  const listing = (over: Record<string, unknown> = {}) => ({ id: 'paid-one', title: 'A Paid One', blurb: 'A story.', rulesetId: 'classic', pageCount: 90, ...over })
  const reply = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch

  it('keeps only listings that check out', async () => {
    const got = await fetchListings('https://api.test', reply({ campaigns: [{ entry: listing(), free: false }, { entry: { id: 'BAD id' }, free: true }, { entry: listing({ pages: [] }), free: true }] }))
    expect(got).toEqual([{ entry: listing(), free: false }])
  })

  it("keeps a listing's cover picture beside it, and drops one that isn't an uploaded image", async () => {
    const cover = { key: `img/${'a'.repeat(64)}.webp`, alt: 'A fair at dusk' }
    const got = await fetchListings('https://api.test', reply({ campaigns: [{ entry: listing(), free: true, cover }, { entry: listing({ id: 'two' }), free: true, cover: { key: 'https://elsewhere.example/x.png', alt: 'x' } }] }))
    expect(got).toEqual([{ entry: listing(), free: true, cover }, { entry: listing({ id: 'two' }), free: true }])
  })

  it('is empty with no server, no connection or a bad answer, so the shop still opens', async () => {
    expect(await fetchListings(null, reply({ campaigns: [{ entry: listing(), free: true }] }))).toEqual([])
    expect(await fetchListings('https://api.test', (async () => { throw new TypeError('offline') }) as unknown as typeof fetch)).toEqual([])
    expect(await fetchListings('https://api.test', reply({}, false))).toEqual([])
    expect(await fetchListings('https://api.test', reply('nonsense'))).toEqual([])
  })
})

describe('the Bookshop screen', () => {
  const html = (today: string, initialId?: string) => renderToStaticMarkup(<NewCampaign today={today} slots={[]} onShelve={() => {}} onStart={() => {}} onCancel={() => {}} initialId={initialId} />)

  it('is called the Bookshop, and says looks are earned, never sold', () => {
    const page = html('2027-06-15')
    expect(page).toContain('<h1>Bookshop</h1>')
    expect(page).toContain('earned by playing, never sold')
  })

  it('marks every year-round campaign Free on its book, and the counter says what the picked one earns by playing', () => {
    const page = html('2027-06-15')
    for (const c of listCatalog().filter((e) => !e.season && !e.tutorial && e.rewards)) {
      const picked = html('2027-06-15', c.id)
      expect(picked, c.id).toMatch(new RegExp(`<aside[^>]*aria-label="${c.title}: details"`))
      expect(picked, c.id).toContain(rewardsLine(c.rewards)!.replaceAll('&', '&amp;'))
    }
    // Each book stands on a shelf: a button with the title on its cover.
    expect(page.match(/class="campaign-pick book /g)!.length).toBeGreaterThanOrEqual(listCatalog().filter((e) => !e.season && !e.tutorial).length)
    expect(page).toContain('class="shop-badge free"')
    expect(page).not.toContain('shop-badge owned')
  })

  it('locks seasonal campaigns out of their month under Coming up, saying how many days until they open', () => {
    const today = '2027-06-15'
    const page = html(today)
    expect(page).toContain('Coming up')
    for (const c of comingUp(today)) expect(page, c.id).toContain(`aria-label="${c.title}: ${opensIn(today, nextSeasonOpen(c, today)!)}"`)
    const shelf = page.slice(page.indexOf('Coming up'), page.indexOf('campaign-details'))
    expect(shelf.match(/class="book-lock"/g)?.length).toBe(comingUp(today).length)
    // The date itself is on the counter, not on the books.
    expect(shelf).toContain('<span class="shop-badge later">Coming soon</span>')
    expect(shelf).not.toMatch(/shop-badge later">Opens/)
  })

  it('wears an Owned sash on a book the player owns, in place of its badge, and the counter still says Owned', () => {
    stubStorage()
    // Any bundled entry stands in for a server campaign the player bought.
    const entry = { ...campaignEntry(listCatalog().find((e) => !e.season && !e.tutorial)!.id), id: 'shop-owned', title: 'A Bought One' }
    const lib: LibraryEntry[] = [{ entry, version: 'v', access: 'owned' }]
    const api = { library: async () => ({ campaigns: [] }), registerRun: async () => ({}), pages: async () => null, deleteMe: async () => {} } as unknown as CommerceApi
    const cache = { get: async () => undefined, put: async () => {}, clear: async () => {} }
    registerLibrary(lib, api, cache)
    writeJSON('gerdquest.library', lib)
    const page = html('2027-06-15', 'shop-owned')
    const book = page.match(/<button class="campaign-pick book [^"]*owned[^"]*"[\s\S]*?<\/button>/)?.[0]
    expect(book).toContain('<span class="book-ribbon">Owned</span>')
    expect(book).toContain('A Bought One')
    expect(book).not.toContain('shop-badge')
    // Only the owned book wears it.
    expect(page.match(/class="book-ribbon"/g)).toHaveLength(1)
    const counter = page.slice(page.indexOf('<aside'))
    expect(counter).toContain('class="shop-badge owned">Owned</span>')
  })

  it('counts the days until a locked book opens', () => {
    expect(opensIn('2027-06-15', '2027-06-16')).toBe('Opens tomorrow')
    expect(opensIn('2027-06-15', '2027-06-27')).toBe('Opens in 12 days')
    expect(opensIn('2027-12-31', '2028-01-01')).toBe('Opens tomorrow')
  })

  it('shows a campaign in its month under This season instead', () => {
    const c = seasonal()[0]!
    const page = html(`2027-${pad(c.season.month)}-02`)
    expect(page).toContain('This season')
    expect(page).not.toContain(`aria-label="${c.title}: Opens`)
  })
})

describe('rewardsLine', () => {
  it('names the looks and counts the keepsakes, and is nothing for a campaign without rewards', () => {
    const r = listCatalog().find((e) => e.rewards)!.rewards!
    const line = rewardsLine(r)!
    expect(line).toMatch(/^Earned by playing: /)
    for (const n of [r.styles.dice.name, r.styles.paper.name, r.styles.edge.name, r.emblem.name]) expect(line).toContain(n)
    expect(line).toContain(`${r.keepsakes.length} keepsakes`)
    expect(rewardsLine(undefined)).toBeNull()
  })
})
