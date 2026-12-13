// src/create/campaign-template.json is the starting point for writing a campaign as
// JSON: one day of each kind, with placeholder text. It must stay a valid pack
// as the format grows, and cover every kind of day the studio offers.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { KNOWN_IDS } from '@questender/engine/content'
import { PACK_FORMAT } from '@questender/engine/packFormat'
import { parsePack } from '@questender/engine/packSchema'
import template from '../src/create/campaign-template.json'
import { JsonSection } from '../src/create/JsonSection'
import { ACTIONS, actionOf, asDraftPack, datePages, datingOf, emptyPack, packFromJson, templateFor, TEMPLATE_ID, toSaved } from '../src/create/model'

const TODAY = '2026-12-12'

describe('campaign template', () => {
  it('is a valid pack in the newest format', () => {
    expect(template.packFormat).toBe(PACK_FORMAT)
    expect(() => parsePack(template, KNOWN_IDS)).not.toThrow()
  })

  it('has a day of every kind the studio offers except dogfights (frontier rules), and a map choice', () => {
    const kinds = new Set(template.pages.map((d) => actionOf(d as never)))
    for (const k of ACTIONS.filter((a) => a !== 'dogfight')) expect(kinds, k).toContain(k)
    expect(template.pages.some((d) => d.steps.some((s) => s.options.some((o) => 'at' in o)))).toBe(true)
  })

  it('has its dates, weekend page and page count in step with its calendar settings', () => {
    const p = asDraftPack(template as never, TODAY)
    expect(datePages(p, datingOf(p))).toEqual(p)
    expect(template.pageCount).toBe(template.pages.length)
  })

  it('opens in the studio and saves back unchanged', () => {
    const p = asDraftPack(template as never, TODAY)
    expect(toSaved(p)).toEqual(template)
  })

  it('starts a campaign from the template with ids of its own', () => {
    const t = templateFor('Salt and Lanterns')
    expect(t.title).toBe('Salt and Lanterns')
    expect(t.id).toBe('salt-and-lanterns')
    expect(JSON.stringify(t)).not.toContain(`"${TEMPLATE_ID}`)
    expect((t as typeof template).pages[0]!.id).toBe('salt-and-lanterns-1')
    expect((t as typeof template).heroIds).toEqual(['salt-and-lanterns-hero'])
    expect(() => parsePack(t, KNOWN_IDS)).not.toThrow()
  })

  it('reads pasted JSON into a draft, and says what is wrong with JSON that is not a campaign', () => {
    const r = packFromJson(JSON.stringify(template), TODAY)
    expect('pack' in r && r.pack.pages.length).toBe(7)
    const error = (text: string) => {
      const x = packFromJson(text, TODAY)
      return 'error' in x ? x.error : ''
    }
    expect(error('{ nope')).toMatch(/^That isn't JSON/)
    expect(error('[1, 2]')).toMatch(/should be one object/)
    expect(error('{"title": "No days"}')).toMatch(/no "pages" list/)
    expect(error('{"pages": []}')).toMatch(/no "pages" list/)
    expect(error('{"pages": [3]}')).toMatch(/should be an object/)
  })

  it('offers the template and the draft as files, and replacing only to someone who may edit', () => {
    const p = emptyPack('Mine', TODAY)
    const html = renderToStaticMarkup(<JsonSection pack={p} onChange={() => {}} today={TODAY} readOnly={false} problems={[]} />)
    for (const t of ['Download the template', 'Download this campaign', 'Campaign JSON', 'Open a JSON file', 'Yes, replace everything in this draft']) expect(html).toContain(t)
    // Nothing edited yet: nothing to apply.
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Replace with this JSON/)
    // Until the editor loads, the draft's JSON is in a plain text box.
    expect(html).toContain('&quot;title&quot;: &quot;Mine&quot;')
    const reading = renderToStaticMarkup(<JsonSection pack={p} onChange={() => {}} today={TODAY} readOnly problems={[]} />)
    expect(reading).toContain('Download this campaign')
    expect(reading).not.toContain('Replace with this JSON')
    expect(reading).toMatch(/<textarea[^>]*readOnly=""/)
  })
})
