// The Bookshelf (#139): when runs move off the tabs, take-down, the desk's
// limits (5 year-round + 2 monthly), carrying the shelved flag through saves,
// and the shelf's accessibility.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { addDays } from '@questender/engine/calendar'
import { campaign, seasonWindow, campaignEntry } from '@questender/engine/campaign'
import { fromStored, toStored } from '@questender/engine/saveFormat'
import { initialState, reduce } from '@questender/engine/state'
import {
  bookFacts,
  bookStatus,
  canTakeDown,
  comesBackOn,
  DESK_LIMITS,
  deskFull,
  FREE_YEAR_ROUND_LIMIT,
  hasClosingCard,
  isReadOnlyBook,
  movesOn,
  SHELF_GRACE_DAYS,
  shelfDue,
} from '@questender/engine/shelf'
import { bookCompletion, shelfOrder } from '@questender/engine/bookshelf'
import type { GameState } from '@questender/engine/types'
import { emptyProgress } from '@questender/engine/progress'
import { bundleSaves, normalizeState, parseSaves } from '../src/save'
import { Bookshelf } from '../src/ui/Bookshelf'

const start = (campaignId: string, startDate: string, heroId?: string): GameState =>
  reduce(initialState(), { type: 'NEW_GAME', seed: 1, campaignId, startDate, heroId })
const santa = (year = 2026) => start('santa', `${year}-12-01`, 'ss_juniper')
const january = () => start('newyear', '2027-01-01', 'jy_dunstan')
const yearRound = (startDate: string) => start('brightwatch', startDate)
const finished = (s: GameState): GameState => ({ ...s, finished: true, dayIndex: campaign(s.campaignId).pages.length })

describe('when a run moves to the shelf', () => {
  it('a finished run waits for its closing card, then a week', () => {
    const s = finished(yearRound('2026-06-01'))
    expect(hasClosingCard(s)).toBe(true)
    // Never moved before the card was seen, however long ago it finished.
    expect(shelfDue(s, '2030-01-01')).toBeNull()
    const seen = reduce(s, { type: 'SEE_CLOSING', date: '2026-12-01' })
    expect(seen.closingSeen).toBe('2026-12-01')
    expect(movesOn(seen)).toBe(addDays('2026-12-01', SHELF_GRACE_DAYS))
    expect(shelfDue(seen, '2026-12-07')).toBeNull()
    expect(shelfDue(seen, '2026-12-08')).toBe('finished')
  })

  it('the closing card is only recorded once, and only on a finished run', () => {
    const live = yearRound('2026-06-01')
    expect(reduce(live, { type: 'SEE_CLOSING', date: '2026-12-01' }).closingSeen).toBeUndefined()
    const seen = reduce(finished(live), { type: 'SEE_CLOSING', date: '2026-12-01' })
    expect(reduce(seen, { type: 'SEE_CLOSING', date: '2026-12-05' }).closingSeen).toBe('2026-12-01')
  })

  it('a seasonal run left unfinished moves when its window closes (last page + 7 days)', () => {
    const s = santa()
    const end = seasonWindow({ ...campaignEntry('santa'), season: campaignEntry('santa').season! }, 2026).end
    expect(shelfDue(s, end)).toBeNull()
    expect(shelfDue(s, addDays(end, 1))).toBe('seasonEnded')
  })

  it('January and February overlap: January is still open on February 1-7', () => {
    const jan = january()
    const end = seasonWindow({ ...campaignEntry('newyear'), season: campaignEntry('newyear').season! }, 2027).end
    expect(end >= '2027-02-07').toBe(true)
    expect(shelfDue(jan, '2027-02-07')).toBeNull()
  })

  it('a year-round run never moves by itself', () => {
    expect(shelfDue(yearRound('2026-01-05'), '2040-01-01')).toBeNull()
  })

  it('a campaign still being written gets no closing card and no automatic move', () => {
    const s = finished(start('verdant', '2026-06-01'))
    const c = campaign('verdant')
    if (c.chaptersWritten && c.chaptersPlanned && c.chaptersWritten < c.chaptersPlanned) {
      expect(hasClosingCard(s)).toBe(false)
      expect(shelfDue(s, '2040-01-01')).toBeNull()
    }
  })
})

describe('shelving and taking down', () => {
  it('shelving marks the run and keeps everything else', () => {
    const s = yearRound('2026-06-01')
    const b = reduce(s, { type: 'SHELVE', why: 'setAside', date: '2026-12-02' })
    expect(b.shelved).toEqual({ on: '2026-12-02', why: 'setAside' })
    expect({ ...b, shelved: undefined }).toEqual({ ...s, shelved: undefined })
  })

  it('"finished" only applies to a finished run', () => {
    expect(reduce(yearRound('2026-06-01'), { type: 'SHELVE', why: 'finished', date: '2026-12-02' }).shelved).toBeUndefined()
  })

  it('a book is read-only: only taking it down changes it', () => {
    const b = reduce(yearRound('2026-06-01'), { type: 'SHELVE', why: 'setAside', date: '2026-12-02' })
    expect(reduce(b, { type: 'SET_NOTES', text: 'x' })).toBe(b)
    expect(reduce(b, { type: 'NEXT_DAY', today: '2026-12-03' })).toBe(b)
  })

  it('a year-round run can be taken back down, resuming where it was', () => {
    const s = yearRound('2026-06-01')
    const b = reduce(s, { type: 'SHELVE', why: 'setAside', date: '2026-12-02' })
    expect(canTakeDown(b, '2026-12-03')).toBe(true)
    const down = reduce(b, { type: 'TAKE_DOWN', date: '2026-12-03' })
    expect(down.shelved).toBeUndefined()
    expect(down.dayIndex).toBe(s.dayIndex)
  })

  it('a finished run can be taken down too', () => {
    const b = reduce(finished(yearRound('2026-06-01')), { type: 'SHELVE', why: 'finished', date: '2026-12-02' })
    expect(canTakeDown(b, '2026-12-03')).toBe(true)
  })

  it('a seasonal run that ran out of time is closed for good', () => {
    const b = reduce(santa(), { type: 'SHELVE', why: 'seasonEnded', date: '2027-01-02' })
    expect(isReadOnlyBook(b, '2027-01-02')).toBe(true)
    expect(canTakeDown(b, '2027-01-03')).toBe(false)
    expect(reduce(b, { type: 'TAKE_DOWN', date: '2027-01-03' })).toBe(b)
  })

  it('a seasonal run set aside early can come back down only while its season is open', () => {
    const b = reduce(santa(), { type: 'SHELVE', why: 'setAside', date: '2026-12-05' })
    expect(canTakeDown(b, '2026-12-06')).toBe(true)
    expect(canTakeDown(b, '2027-03-01')).toBe(false)
  })
})

describe('what a book says', () => {
  it('names the status plainly, with when a seasonal campaign comes back', () => {
    const late = reduce(santa(), { type: 'SHELVE', why: 'seasonEnded', date: '2027-01-02' })
    const st = bookStatus(late, '2027-01-02')
    expect(st.kind).toBe('notInTime')
    expect(st.page).toBe(1)
    expect(comesBackOn('santa')).toBe('December 1')
    expect(comesBackOn('newyear')).toBe('January 1')
    expect(comesBackOn('brightwatch')).toBeNull()
    expect(bookStatus(reduce(yearRound('2026-06-01'), { type: 'SHELVE', why: 'setAside', date: '2026-12-02' }), '2026-12-02').kind).toBe('setAside')
    expect(bookStatus(finished(yearRound('2026-06-01')), '2026-12-02').kind).toBe('completed')
  })

  it('counts days, keepsakes and the achievements earned during the run', () => {
    const s = { ...yearRound('2026-06-01'), journal: [{ page: 0, date: '2026-06-01', lines: [] }, { page: 1, date: '2026-06-02', lines: [] }] }
    const facts = bookFacts(s, [
      { id: 'a', date: '2026-06-02' },
      { id: 'b', date: '2026-09-09' },
    ])
    expect(facts.daysPlayed).toBe(2)
    expect(facts.achievements).toBe(1)
    expect(facts.lastPlayed).toBe('2026-06-02')
  })
})

describe('the desk limits: 5 year-round (3 of them free) and 2 monthly, separate spaces', () => {
  const years = (n: number) => Array.from({ length: n }, (_, i) => yearRound(addDays('2026-01-05', i * 7)))
  it('free year-round: 3 fit, the 4th explains itself', () => {
    expect(FREE_YEAR_ROUND_LIMIT).toBe(3)
    expect(deskFull('brightwatch', years(2))).toBeNull()
    const full = deskFull('brightwatch', years(3))!
    expect(full.message).toBe('You have 3 of 3 free year-round campaigns going. Put one on the Bookshelf to start another.')
    expect(full.used).toBe(3)
    expect(full.max).toBe(3)
    expect(full.candidates).toHaveLength(3)
  })

  it('monthly: 2 fit, the third explains itself', () => {
    expect(deskFull('santa', [santa(2025)])).toBeNull()
    const full = deskFull('newyear', [santa(2025), january()])!
    expect(full.message).toBe('You already have 2 monthly campaigns going. Finish one or put it on the Bookshelf to start this one.')
  })

  it('a desk over its limits (two accounts merged) keeps every run: the limits only stop new ones', () => {
    const over = years(DESK_LIMITS.yearRound + 3)
    expect(over.map((s) => shelfDue(s, '2026-12-10'))).toEqual(over.map(() => null))
    expect(deskFull('brightwatch', over)!.message).toContain(`${DESK_LIMITS.yearRound + 3} of ${FREE_YEAR_ROUND_LIMIT} free`)
  })

  it('the two spaces never borrow from each other', () => {
    expect(deskFull('santa', years(5))).toBeNull()
    expect(deskFull('brightwatch', [santa(2025), january()])).toBeNull()
    // A full year-round desk doesn't take a monthly space, and 7 fit at most.
    expect(DESK_LIMITS.yearRound + DESK_LIMITS.monthly).toBe(7)
  })

  it('December running into January fits in the monthly spaces when February starts', () => {
    const dec = santa(2026)
    const jan = january()
    // Both open on February 1-7 (December's window runs to Jan 7, January's to Feb 7): the 3rd is February's.
    expect(deskFull('newyear', [dec])).toBeNull()
    expect(deskFull('santa', [jan])).toBeNull()
  })

  it('books count toward neither limit', () => {
    const books = years(5).map((s) => reduce(s, { type: 'SHELVE', why: 'setAside', date: '2026-12-02' }))
    expect(deskFull('brightwatch', books)).toBeNull()
  })

  it('taking a book down asks the same question, so the limit cannot be bypassed', () => {
    const book = reduce(yearRound('2025-01-06'), { type: 'SHELVE', why: 'setAside', date: '2026-12-02' })
    expect(deskFull(book.campaignId, [...years(5), book])).not.toBeNull()
  })

  it('a desk already over a limit keeps every run, and only refuses another', () => {
    const over = years(6)
    const full = deskFull('brightwatch', over)!
    expect(full.candidates).toHaveLength(6)
    expect(over.every((s) => !s.shelved)).toBe(true)
  })
})

describe('saves carry the shelved flag', () => {
  it('survives the stored format and import/export bundles', () => {
    const b = { ...reduce(yearRound('2026-06-01'), { type: 'SHELVE', why: 'setAside', date: '2026-12-02' }), closingSeen: '2026-12-01' }
    expect(fromStored(toStored(b)).shelved).toEqual({ on: '2026-12-02', why: 'setAside' })
    const text = JSON.stringify(bundleSaves([b], '2026-12-03'))
    const [back] = parseSaves(text, '2026-12-03')
    expect(back.shelved).toEqual(b.shelved)
    expect(back.closingSeen).toBe('2026-12-01')
  })

  it('older saves default to on the desk', () => {
    expect(normalizeState(yearRound('2026-06-01'), '2026-12-03').shelved).toBeUndefined()
  })
})

describe('completion percentage', () => {
  const book = (s: GameState, on = '2026-12-02') => reduce(s, { type: 'SHELVE', why: 'setAside', date: on })

  it('is the page reached out of the campaign’s pages: 14 of 25 reads 56%', () => {
    const b = book({ ...santa(), dayIndex: 13 })
    expect(bookCompletion(b, '2026-12-03')).toEqual({ page: 14, pages: 25, percent: 56 })
  })

  it('a finished run is 100%, and a run is never 0%', () => {
    expect(bookCompletion(finished(santa()), '2026-12-03').percent).toBe(100)
    expect(bookCompletion(book(santa()), '2026-12-03').percent).toBe(4)
  })

  it('a campaign still being written counts the pages written so far', () => {
    const v = book({ ...start('verdant', '2026-06-01'), dayIndex: 4 })
    const pages = campaign('verdant').pages.length
    expect(bookCompletion(v, '2026-12-03')).toEqual({ page: 5, pages, percent: Math.round((5 / pages) * 100) })
  })

  it('orders books most recently shelved first', () => {
    const a = { id: 'a', state: book(yearRound('2026-01-05'), '2026-11-01') }
    const b = { id: 'b', state: book(yearRound('2026-01-12'), '2026-12-01') }
    const c = { id: 'c', state: book(yearRound('2026-01-19'), '2026-11-01') }
    expect(shelfOrder([a, b, c]).map((x) => x.id)).toEqual(['b', 'a', 'c'])
  })
})

describe('the Bookshelf is accessible', () => {
  const book = reduce(santa(), { type: 'SHELVE', why: 'seasonEnded', date: '2027-01-02' })
  const html = renderToStaticMarkup(
    <Bookshelf
      books={[{ id: 'santa-2026-12-01', state: book }]}
      desk={[]}
      progress={emptyProgress()}
      today="2027-01-03"
      onTakeDown={() => {}}
      onShelve={() => {}}
      onDelete={() => {}}
      onExport={() => {}}
    />,
  )

  it('shows the centre book as a button with its full name and percentage', () => {
    expect(html).toMatch(/<button[^>]*class="book-front"[^>]*aria-label="Saving Santa 2026, [^"]*4% complete\. Not completed in time: reached page 1 of 25\. Saving Santa comes back next December 1\.[^"]*Open this book\."/)
  })

  it('a single book has no arrows', () => {
    expect(html).not.toContain('Previous book')
    expect(html).not.toContain('Next book')
  })

  it('arrows are labelled and the ends are disabled; spines name title and percentage', () => {
    const two = [
      { id: 'new', state: { ...reduce(yearRound('2026-06-01'), { type: 'SHELVE', why: 'setAside', date: '2026-12-02' }), dayIndex: 9 } },
      { id: 'old', state: finished(reduce(yearRound('2026-05-04'), { type: 'SHELVE', why: 'finished', date: '2026-06-02' })) },
    ]
    const h = renderToStaticMarkup(<Bookshelf books={two} desk={[]} progress={emptyProgress()} today="2026-12-03" onTakeDown={() => {}} onShelve={() => {}} onDelete={() => {}} onExport={() => {}} />)
    expect(h).toMatch(/aria-label="Previous book" aria-disabled="true"/)
    expect(h).toMatch(/aria-label="Next book" aria-disabled="false"/)
    expect(h).toMatch(/class="book-spine"[^>]*aria-label="The Lamp at Brightwatch 2026, 100% complete\./)
    expect(h).toMatch(/aria-label="Books on the shelf"/)
  })

  it('explains an empty shelf', () => {
    const empty = renderToStaticMarkup(<Bookshelf books={[]} desk={[]} progress={emptyProgress()} today="2027-01-03" onTakeDown={() => {}} onShelve={() => {}} onDelete={() => {}} onExport={() => {}} />)
    expect(empty).toContain('No books yet')
  })
})
