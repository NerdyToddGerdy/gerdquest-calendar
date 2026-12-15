// The creator page's Admin tab (ADR 0012): people joined with their drafts,
// and each campaign's numbers beside it.
import { describe, expect, it } from 'vitest'
import type { DraftSummary } from '@gerdquest/api-types/studio'
import { peopleRows } from '../src/create/adminPeople'
import { statsColumns } from '../src/create/draftColumns'

const draft = (over: Partial<DraftSummary>): DraftSummary => ({ id: 'x'.repeat(22), title: 'T', status: 'draft', revision: 1, problems: 0, updated: '2026-12-10T00:00:00Z', ...over })

describe('people rows', () => {
  it('gives each person their own drafts, and lists ex-creators who still have campaigns here', () => {
    const rows = peopleRows(
      [{ sub: 's-a', email: 'a@x.test', levels: ['creators'], enabled: true }],
      [draft({ id: 'a1', owner: 's-a' }), draft({ id: 'g1', owner: 's-gone', ownerEmail: 'gone@x.test' }), draft({ id: 'b1', builtIn: 'verdant' }), draft({ id: 's1', shared: true, owner: 's-a' })],
    )
    expect(rows.map((r) => [r.email, r.levels.join(), r.drafts.map((d) => d.id).join()])).toEqual([
      ['a@x.test', 'creators', 'a1'],
      ['gone@x.test', '', 'g1'],
    ])
  })
})

describe('analytics columns', () => {
  const stats = new Map([['sunken', { campaign: 'sunken', started: 4, finished: 1, pages: 90, ratings: 2, stars: 4.5 }]])
  const cell = (key: string, d: DraftSummary) => statsColumns(stats).find((c) => c.key === key)!.cell!(d)

  it('shows a campaign\'s numbers by the id it is published under', () => {
    const d = draft({ campaignId: 'sunken' })
    expect([cell('started', d), cell('finished', d), cell('pages', d), cell('rating', d)]).toEqual([4, 1, 90, '4.5 ★ (2)'])
  })

  it('shows nothing for a draft that was never counted, and sorts it last', () => {
    const d = draft({})
    expect(cell('started', d)).toBe('—')
    expect(statsColumns(stats).find((c) => c.key === 'started')!.sort(d)).toBe(-1)
  })
})
