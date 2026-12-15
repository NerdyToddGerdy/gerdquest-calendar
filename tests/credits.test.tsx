// Credits (0.71.0): who wrote a campaign and who drew it, on its title page,
// in the Bookshop, and set in the creator.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { entrySchema, listingSchema } from '@questender/engine/packSchema'
import { listCatalog } from '@questender/engine/campaign'
import { LISTING_FIELDS } from '@gerdquest/api-types/commerce'
import { CampaignSection } from '../src/create/CampaignSection'
import { emptyPack } from '../src/create/model'
import { Credits } from '../src/ui/Credits'
import { BookLid } from '../src/ui/Keepsakes'

const CREDITS = [
  { role: 'writer' as const, name: 'Ada Quill' },
  { role: 'writer' as const, name: 'Bo Inkwell', user: 'sub-bo' },
  { role: 'artist' as const, name: 'Cy Brush' },
]

describe('credits', () => {
  it('print writers then artists, names joined as said aloud, and nothing when there are none', () => {
    const html = renderToStaticMarkup(<Credits credits={CREDITS} />)
    expect(html).toContain('Written by <span class="credit-names">Ada Quill and Bo Inkwell</span>')
    expect(html).toContain('Art by <span class="credit-names">Cy Brush</span>')
    expect(html.indexOf('Written by')).toBeLessThan(html.indexOf('Art by'))
    expect(renderToStaticMarkup(<Credits credits={[]} />)).toBe('')
  })

  it('are on the title page inside the cover, with the title and year', () => {
    const html = renderToStaticMarkup(<BookLid title="The Sunken Bells" color="#123456" credits={CREDITS} year="2026" />)
    expect(html).toMatch(/class="title-page".*The Sunken Bells.*Written by.*Art by.*2026/)
  })

  it('travel with a pack and a Bookshop listing, and are checked', () => {
    const entry = { ...listCatalog()[0]!, credits: CREDITS }
    const { pages: _p, content: _c, calendar: _k, legacy: _l, ...plain } = entry as Record<string, unknown>
    expect(entrySchema.safeParse(plain).success).toBe(true)
    expect(LISTING_FIELDS).toContain('credits')
    const listing = Object.fromEntries(LISTING_FIELDS.filter((k) => k in entry).map((k) => [k, (entry as Record<string, unknown>)[k]]))
    expect(listingSchema.safeParse(listing).success).toBe(true)
    expect(entrySchema.safeParse({ ...plain, credits: [{ role: 'editor', name: 'X' }] }).success).toBe(false)
    expect(entrySchema.safeParse({ ...plain, credits: [{ role: 'writer', name: '' }] }).success).toBe(false)
  })

  it('are set in the creator with a multi-select for each role', () => {
    const html = renderToStaticMarkup(<CampaignSection pack={{ ...emptyPack('Sunken Bells', '2026-12-14'), credits: CREDITS }} onChange={() => {}} />)
    expect(html).toContain('Written by')
    expect(html).toContain('Art by')
    for (const n of ['Ada Quill', 'Bo Inkwell', 'Cy Brush']) expect(html).toContain(n)
  })
})
