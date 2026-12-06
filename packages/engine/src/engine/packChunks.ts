// Monthly pack files (issue #95).
//
// A built campaign is a small manifest plus one file per authored month. The
// manifest has everything except page bodies: the catalog entry, content,
// calendar, legacy marks, the content-version stamp of the full pages, and
// each page's authored date as a [month, day, span] triple. Month files carry
// the page bodies. The engine always sees a full-length `pages` array: a page
// whose month hasn't arrived is a stub (date only, empty text, an opaque id),
// and stubs count as locked (see isPageLoaded in campaign.ts), so play never
// reaches a page whose text isn't here.
//
// Dev, tests and Node import whole packs from source and never see stubs.
import { authoredDate } from './campaign'
import { parseISO } from './calendar'
import { packVersion } from './packVersion'
import type { ReleasedPack } from './packRelease'
import type { Campaign, CraftDef, Day, EnemyDef } from './types'

/** One month file, as listed in the manifest. */
export interface MonthRef {
  /** Authored calendar month (1–12). */
  month: number
  /** Index of the month's first page, and how many pages it holds. */
  first: number
  count: number
  /** File name next to the manifest (content-hashed by the build). */
  file: string
}

/** A pack's manifest: a Campaign without page bodies. */
export type PackManifest = Omit<Campaign, 'pages'> & {
  format: 'monthly'
  /** packVersion() of the full pages, so saves get the same stamp as from a whole pack. */
  stamp: string
  /** Authored [month, day, span] of every page, in order. */
  dates: [number, number, number][]
  /** Index of the campaign's last ground fight, or −1: boss feats need it before the end is loaded. */
  lastFight: number
  months: MonthRef[]
}

/**
 * Definitions a month brings with it: enemies and enemy craft whose first
 * fight is in this month, so late bosses' names and text stay out of the
 * manifest until their month arrives.
 */
export interface MonthContent {
  enemies?: EnemyDef[]
  craft?: CraftDef[]
}

/** One month's page bodies (and the foes first met in it). */
export interface MonthChunk {
  campaignId: string
  month: number
  first: number
  pages: Day[]
  content?: MonthContent
}

const STUBS = new WeakSet<Day>()

/** A date-only placeholder for page `index`. Its id is opaque so it gives nothing away. */
export function stubPage(index: number, [month, day, span]: [number, number, number]): Day {
  const p: Day = { id: `#${index}`, title: '', scene: 'inn', text: '', steps: [], month, day, ...(span > 1 ? { span } : {}) }
  STUBS.add(p)
  return p
}

/** Is this page a placeholder whose month hasn't loaded yet? */
export function isStub(p: Day | undefined): boolean {
  return !!p && STUBS.has(p)
}

export function isManifest(x: unknown): x is PackManifest {
  return !!x && typeof x === 'object' && (x as { format?: unknown }).format === 'monthly'
}

/** Every page's authored [month, day, span], in order: what a manifest's `dates` holds. */
export function pageLayout(c: Campaign): [number, number, number][] {
  return c.pages.map((p, i) => {
    const d = parseISO(authoredDate(c, i))
    return [d.month, d.day, Math.max(1, p.span ?? 1)]
  })
}

/** Split a whole pack into its manifest and month chunks. `fileFor` names each month's file. */
export function splitPack(c: Campaign, fileFor: (chunk: MonthChunk) => string): { manifest: PackManifest; chunks: { ref: MonthRef; chunk: MonthChunk }[] } {
  const { pages, ...rest } = c
  const dates = pageLayout(c)
  const chunks: { ref: MonthRef; chunk: MonthChunk }[] = []
  pages.forEach((p, i) => {
    const month = dates[i]![0]
    const last = chunks[chunks.length - 1]
    if (last && last.chunk.month === month) last.chunk.pages.push(p)
    else {
      if (last && month < last.chunk.month) throw new Error(`${c.id}: page ${i + 1} goes back to month ${month}`)
      chunks.push({ ref: { month, first: i, count: 0, file: '' }, chunk: { campaignId: c.id, month, first: i, pages: [p] } })
    }
  })
  for (const x of chunks) x.ref.count = x.chunk.pages.length
  // Foes first fought after the opening month travel with that month, not the manifest.
  const firstChunk = new Map<string, number>()
  chunks.forEach((x, k) => {
    for (const p of x.chunk.pages) for (const ref of [...(p.combat?.enemies ?? []), ...(p.dogfight?.craft ?? [])]) if (!firstChunk.has(ref)) firstChunk.set(ref, k)
  })
  const later = (d: { id: string }) => (firstChunk.get(d.id) ?? 0) > 0
  const content = rest.content && { ...rest.content }
  for (const kind of ['enemies', 'craft'] as const) {
    const defs = content?.[kind]
    if (!content || !defs) continue
    for (const d of defs.filter(later)) {
      const chunk = chunks[firstChunk.get(d.id)!]!.chunk
      const into = (chunk.content ??= {})
      ;((into[kind] ??= []) as { id: string }[]).push(d)
    }
    content[kind] = defs.filter((d) => !later(d)) as never
  }
  // Month files are named from their final contents.
  for (const x of chunks) x.ref.file = fileFor(x.chunk)
  let lastFight = -1
  pages.forEach((p, i) => {
    if (p.combat) lastFight = i
  })
  const manifest: PackManifest = {
    ...rest,
    ...(content ? { content } : {}),
    format: 'monthly',
    stamp: packVersion(c),
    dates,
    lastFight,
    months: chunks.map((x) => x.ref),
  }
  return { manifest, chunks }
}

/** A campaign from a manifest: every page a stub until its month is added with withMonth(). */
export function fromManifest(m: PackManifest): Campaign {
  const { format: _f, stamp: _s, dates, lastFight, months: _m, ...rest } = m
  return { ...rest, lastFight, pages: dates.map((d, i) => stubPage(i, d)) }
}

/**
 * A campaign from a released pack (packRelease.ts): its released pages are
 * real, the rest are stubs. Throws if a page's date differs from `dates`.
 */
export function fromReleased(r: ReleasedPack): Campaign {
  const { format: _f, stamp: _s, dates, lastFight, released, pages: shown, ...rest } = r
  if (released !== shown.length || released > dates.length) throw new Error(`released says ${released} pages, but ${shown.length} came of ${dates.length}`)
  const pages = dates.map((d, i) => {
    const p = shown[i]
    if (!p) return stubPage(i, d)
    if ((p.month && p.month !== d[0]) || (p.day && p.day !== d[1]) || Math.max(1, p.span ?? 1) !== d[2]) throw new Error(`Page ${i + 1} has a different date than the pack's dates`)
    return p
  })
  return { ...rest, lastFight, pages }
}

/** A copy of `c` with one month's pages in place of their stubs. Throws if the chunk doesn't fit. */
export function withMonth(c: Campaign, ref: MonthRef, chunk: MonthChunk): Campaign {
  if (chunk.campaignId !== c.id || chunk.month !== ref.month || chunk.first !== ref.first || chunk.pages.length !== ref.count) {
    throw new Error(`Month ${ref.month} file doesn't match the ${c.id} manifest`)
  }
  const pages = c.pages.slice()
  chunk.pages.forEach((p, k) => {
    const at = ref.first + k
    const stub = pages[at]
    if (!stub) throw new Error(`Month ${ref.month} of ${c.id} runs past the last page`)
    if ((p.month && p.month !== stub.month) || (p.day && p.day !== stub.day) || Math.max(1, p.span ?? 1) !== Math.max(1, stub.span ?? 1)) {
      throw new Error(`Page ${at + 1} of ${c.id} has a different date than its manifest`)
    }
    pages[at] = p
  })
  const more = chunk.content
  if (!more || (!more.enemies?.length && !more.craft?.length)) return { ...c, pages }
  const content = { ...c.content }
  if (more.enemies?.length) content.enemies = [...(content.enemies ?? []), ...more.enemies]
  if (more.craft?.length) content.craft = [...(content.craft ?? []), ...more.craft]
  return { ...c, pages, content }
}

/** Months (in the manifest) holding pages 0…index. */
export function monthsThrough(m: Pick<PackManifest, 'months'>, index: number): MonthRef[] {
  return m.months.filter((r) => r.first <= index)
}
