// Year-long campaigns (no season): a page for each weekday and one for each
// weekend, through the whole year or through the chapters written so far, and
// heroes handed over early and then chosen for the rest of the run.
import { describe, expect, it } from 'vitest'
import { addDays, parseISO, weekday } from '@questender/engine/calendar'
import { authoredDate, pageEndDate, pageSpan } from '@questender/engine/campaign'
import { heroDef } from '@questender/engine/content'
import { inWorldDate } from '@questender/engine/inWorldDate'
import type { Campaign } from '@questender/engine/types'
import { campaignsWhere, effectsOf, heroPickPage } from '../helpers/content'
import { playRun } from '../helpers/play'

const YEAR_LONG = campaignsWhere((e) => !e.season)
const named = (cs: Campaign[]) => cs.map((c) => [c.id, c] as const)
const isPartial = (c: Campaign) => (c.chaptersWritten ?? 0) < (c.chaptersPlanned ?? 0)

describe.each(named(YEAR_LONG))('%s: the calendar', (_id, c) => {
  const last = c.pages.length - 1

  it('starts on its first date and leaves no gaps between pages', () => {
    expect(authoredDate(c, 0)).toBe(c.firstDate)
    for (let i = 1; i < c.pages.length; i++) expect(authoredDate(c, i), c.pages[i].id).toBe(addDays(authoredDate(c, i - 1), pageSpan(c, i - 1)))
  })

  it('ends on December 31, or at the end of a month while chapters are still being written', () => {
    const end = pageEndDate(c, last, c.firstDate)
    if (isPartial(c)) expect(parseISO(addDays(end, 1)).day, end).toBe(1)
    else expect(end).toBe(`${c.authoredYear}-12-31`)
  })

  it('puts weekend pages on Saturday + Sunday and every other page on a weekday', () => {
    c.pages.forEach((p, i) => {
      const wd = weekday(authoredDate(c, i))
      if (pageSpan(c, i) === 2) expect(wd, p.id).toBe(6)
      // The year's first and last day may fall on a weekend.
      else if (i !== 0 && i !== last) expect(wd >= 1 && wd <= 5, `${p.id} on ${wd}`).toBe(true)
    })
  })

  it('follows the real month and day in its in-world calendar', () => {
    if (c.calendar?.kind !== 'months') return
    const months = c.calendar.months
    c.pages.forEach((p, i) => {
      const d = parseISO(authoredDate(c, i))
      expect([p.month, p.day], p.id).toEqual([d.month, d.day])
      expect(inWorldDate(c, i).startsWith(months[d.month - 1]), p.id).toBe(true)
    })
  })

  it('has a long fight (three rounds or more) in every month it covers', () => {
    const months = new Set(c.pages.map((_, i) => parseISO(authoredDate(c, i)).month))
    const fought = new Set(c.pages.flatMap((p, i) => (p.combat && p.combat.rounds >= 3 ? [parseISO(authoredDate(c, i)).month] : [])))
    expect([...fought].sort((a, b) => a - b)).toEqual([...months].sort((a, b) => a - b))
  })

  it('has a dogfight in every month after the first, if it has dogfights at all', () => {
    if (!c.pages.some((p) => p.dogfight)) return
    const months = new Set(c.pages.map((_, i) => parseISO(authoredDate(c, i)).month))
    const flown = new Set(c.pages.flatMap((p, i) => (p.dogfight ? [parseISO(authoredDate(c, i)).month] : [])))
    for (const m of [...months].slice(1)) expect(flown.has(m), `month ${m}`).toBe(true)
  })
})

describe.each(named(YEAR_LONG.filter((c) => c.startHero && c.heroIds?.length)))('%s: the hero relay', (_id, c) => {
  const pick = heroPickPage(c)

  const cast = new Set([c.startHero!, ...c.heroIds!])

  it('opens with a fixed hero (a prologue hero or one of its own), then offers every one of its heroes on one page', () => {
    expect(() => heroDef(c.startHero!)).not.toThrow()
    expect(pick).toBeGreaterThan(0)
    const offered = c.pages[pick].steps.flatMap((st) => st.options.flatMap((o) => (o.effects ?? []).flatMap((e) => (e.type === 'setHero' ? [e.heroId] : []))))
    expect(offered).toEqual(c.heroIds)
  })

  it('hands the story only to its own cast before the pick', () => {
    for (const p of c.pages.slice(0, pick)) for (const e of effectsOf(p)) if (e.type === 'setHero') expect(cast.has(e.heroId), `${p.id}: ${e.heroId}`).toBe(true)
  })

  it('plays the heroes before the pick in order, starting with the fixed one', () => {
    const seen: string[] = []
    for (let page = 1; page <= pick; page++) {
      const hero = playRun(c.id, { stopAtPage: page }).hero!.defId
      if (seen.at(-1) !== hero) seen.push(hero)
    }
    expect(seen[0]).toBe(c.startHero)
    expect(seen.every((h) => cast.has(h)), seen.join(', ')).toBe(true)
  }, 60_000)
})
