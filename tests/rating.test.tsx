// Rating a finished campaign (1–5 stars on the closing card), and the
// Settings feedback links.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { analyticsEventSchema } from '@gerdquest/api-types/analytics'
import { campaign } from '@questender/engine/campaign'
import { fromStored, toStored } from '@questender/engine/saveFormat'
import { initialState, reduce } from '@questender/engine/state'
import type { GameState } from '@questender/engine/types'
import { FEEDBACK_EMAIL, FEEDBACK_KINDS, feedbackHref } from '../src/feedback'
import { StarRating } from '../src/ui/ClosingCard'

const run = (): GameState => reduce(initialState(), { type: 'NEW_GAME', seed: 1, campaignId: 'santa', heroId: 'ss_juniper', startDate: '2026-12-01' })
const finished = (s: GameState): GameState => ({ ...s, finished: true, dayIndex: campaign(s.campaignId).pages.length })

describe('rating a campaign', () => {
  it('only a finished run can be rated, with 1 to 5 whole stars', () => {
    expect(reduce(run(), { type: 'RATE', stars: 4 }).rating).toBeUndefined()
    const done = finished(run())
    expect(reduce(done, { type: 'RATE', stars: 4 }).rating).toBe(4)
    for (const bad of [0, 6, 2.5, NaN]) expect(reduce(done, { type: 'RATE', stars: bad }).rating).toBeUndefined()
  })

  it('can be changed until shelved, then is kept with the book and its save', () => {
    const rated = reduce(reduce(finished(run()), { type: 'RATE', stars: 2 }), { type: 'RATE', stars: 5 })
    expect(rated.rating).toBe(5)
    const shelved = reduce(rated, { type: 'SHELVE', why: 'finished', date: '2027-01-01' })
    expect(reduce(shelved, { type: 'RATE', stars: 1 }).rating).toBe(5)
    expect(fromStored(toStored(shelved)).rating).toBe(5)
  })

  it('is a labelled group of five radio stars, with the chosen one checked', () => {
    const html = renderToStaticMarkup(<StarRating rating={3} onRate={() => {}} />)
    expect(html).toMatch(/<fieldset[^>]*>.*<legend>How did you like this campaign\?<\/legend>/)
    expect(html.match(/type="radio"/g)).toHaveLength(5)
    expect(html.match(/class="lit"/g)).toHaveLength(3)
    expect(html).toMatch(/<input[^>]*checked=""[^>]*value="3"/)
    expect(html).toContain('3 stars')
    expect(renderToStaticMarkup(<StarRating onRate={() => {}} />)).not.toContain('checked')
  })

  it('sends only the campaign and the stars; anything more is refused', () => {
    expect(analyticsEventSchema.safeParse({ event: 'campaign_rated', campaign: 'santa', stars: 5 }).success).toBe(true)
    expect(analyticsEventSchema.safeParse({ event: 'campaign_rated', campaign: 'santa', stars: 5, review: 'hi' }).success).toBe(false)
  })
})

describe('feedback links', () => {
  it('open an email to the feedback inbox, with the kind and version in the subject', () => {
    for (const f of FEEDBACK_KINDS) {
      const href = feedbackHref(f.kind, '1.2.3')
      expect(href.startsWith(`mailto:${FEEDBACK_EMAIL}?`)).toBe(true)
      const q = new URLSearchParams(href.split('?')[1])
      expect(q.get('subject')).toBe(`GerdQuest Calendar ${f.subject} (v1.2.3)`)
      expect(q.get('body')).toContain(f.prompt)
      expect(q.get('body')).toContain('v1.2.3')
    }
  })

  it('go to the address the privacy page names for feedback', async () => {
    const { readFileSync } = await import('node:fs')
    const html = readFileSync('privacy.html', 'utf8')
    expect(html.slice(html.indexOf('id="feedback"'))).toContain(`mailto:${FEEDBACK_EMAIL}`)
  })
})
