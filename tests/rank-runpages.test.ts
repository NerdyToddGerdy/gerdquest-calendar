// What Rank sees of each run: completed pages and their dates, from the real reducer.
import { describe, expect, it } from 'vitest'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { campaign, pageDate, pageEndDate } from '@questender/engine/campaign'
import { recordCompletions, isSealed } from '@questender/engine/rank'
import { reduce } from '@questender/engine/state'
import { addDays } from '@questender/engine/calendar'
import { runPages } from '../src/rank/runPages'
import { finishPage, newRun } from './helpers/play'

// Any campaign that starts with a hero chosen up front (picked from catalog data, not by name).
const id = BUNDLED_CATALOG.find((e) => !campaign(e.id).season && (campaign(e.id).heroIds?.length ?? 0) > 0)!.id
const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10)

describe('runPages', () => {
  it('lists nothing before a page is complete', () => {
    expect(runPages([{ id: 'r', state: newRun(id) }])[0]?.done ?? []).toEqual([])
  })
  it('counts the open page once it is complete, and journalled pages once turned, never twice', () => {
    const s0 = finishPage(newRun(id))
    const c = campaign(id)
    const first = runPages([{ id: 'r', state: s0 }])[0]!
    expect(first.done).toEqual([{ page: 0, date: pageDate(c, 0, s0.startDate), end: pageEndDate(c, 0, s0.startDate) }])
    const s1 = reduce(s0, { type: 'NEXT_DAY', today: addDays(pageEndDate(c, 0, s0.startDate), 1) })
    expect(runPages([{ id: 'r', state: s1 }])[0]!.done.map((d) => d.page)).toEqual([0])
  })
  it('a page completed on its own date is sealed; caught up later, it is not', () => {
    const s = finishPage(newRun(id))
    const date = pageDate(campaign(id), 0, s.startDate)
    const onTime = recordCompletions(undefined, [], 0, utcDay).record
    const sealed = recordCompletions(onTime, runPages([{ id: 'r', state: s }]), Date.parse(`${date}T20:00:00Z`), utcDay)
    expect(isSealed(sealed.record.completions[0]!)).toBe(true)
    expect(sealed.pages[0]!.xp).toBe(11)
    const late = recordCompletions(onTime, runPages([{ id: 'r', state: s }]), Date.parse(`${addDays(date, 3)}T20:00:00Z`), utcDay)
    expect(isSealed(late.record.completions[0]!)).toBe(false)
    expect(late.pages[0]!.xp).toBe(10)
  })
})
