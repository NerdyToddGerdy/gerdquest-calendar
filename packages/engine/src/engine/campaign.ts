// Campaign registry and page-date logic.
//
// A campaign is authored against a real year (e.g. 2024), with each page on a
// month/day and weekend pages covering Saturday + Sunday. When a player
// starts a campaign, it's anchored to a real `startDate` that falls on the
// same weekday as the campaign's first page. Every page then shifts by the
// same number of days, so weekdays, weekend pages and the Sunday lottery all
// line up with the real calendar — no need to wait for January.
import { hasContent, KNOWN_IDS, registerContent } from './content'
import { addDays, daysBetween, isLeapYear, parseISO, toISO, weekday, type ISODate } from './calendar'
import { isManifest, isStub, monthsThrough, type MonthChunk, type MonthRef, type PackManifest } from './packChunks'
import { packVersion } from './packVersion'
import { rulesFor } from './ruleset'
import type { Campaign, CampaignEntry, Day } from './types'

const entries = new Map<string, CampaignEntry>()
const loaded = new Map<string, Campaign>()
const loaders = new Map<string, () => Promise<unknown>>()
const inFlight = new Map<string, Promise<Campaign>>()
const versions = new Map<string, string>()
// Monthly packs (issue #95): the manifest, how to fetch a month file, and which months are in.
const manifests = new Map<string, PackManifest>()
const monthLoaders = new Map<string, (file: string) => Promise<unknown>>()
const monthsIn = new Map<string, Set<number>>()
const monthsInFlight = new Map<string, Promise<void>>()
// Server-released packs (issue #3, step 2): how to ask for a run's pages, and which (start, day) were asked.
const releasers = new Map<string, (startDate?: string) => Promise<unknown>>()
const releaseChecks = new Map<string, Set<string>>()
let releaseSeq = 0

/** Campaign a new game starts in when nothing else is chosen. */
export const DEFAULT_CAMPAIGN = 'brightwatch'

/** How many days back a new campaign aims to start, giving warm-up pages to catch up on. */
export const WARMUP_DAYS = 7

/** The tutorial starts this many days back, so all its pages are open at once. */
export const TUTORIAL_BACKDATE_DAYS = 7

/** Add a catalog entry (idempotent for the same id; a different entry with a taken id throws). */
export function registerCatalog(entry: CampaignEntry): void {
  const prev = entries.get(entry.id)
  if (prev === entry) return
  if (prev) throw new Error(`Duplicate campaign id: ${entry.id}`)
  entries.set(entry.id, entry)
}

/**
 * Add a loaded campaign (pages and content). Idempotent for the same object; a
 * different campaign with a taken id throws. Also catalogs it if needed.
 */
export function registerCampaign(c: Campaign, stamp?: string): void {
  if (loaded.get(c.id) === c) return
  if (loaded.has(c.id)) throw new Error(`Duplicate campaign id: ${c.id}`)
  if (!entries.has(c.id)) registerCatalog(c)
  registerContent(c.id, c.content ?? {})
  loaded.set(c.id, c)
  // A monthly pack brings the stamp of its full pages (computed at build time).
  versions.set(c.id, stamp ?? packVersion(c))
}

/** Content version stamp of a loaded campaign pack (see packVersion.ts); '' if it isn't loaded. */
export function contentVersion(id: string): string {
  return versions.get(id) ?? ''
}

/**
 * Say how to fetch a campaign's pack later. The loader may import() it, or
 * fetch JSON: whatever it returns is validated (see packSchema.ts) before it
 * is registered, so it can be untrusted data.
 */
export function registerCampaignLoader(id: string, loader: () => Promise<unknown>, monthLoader?: (file: string) => Promise<unknown>): void {
  loaders.set(id, loader)
  if (monthLoader) monthLoaders.set(id, monthLoader)
  else monthLoaders.delete(id)
}

/**
 * Fetch a campaign's pack (if it isn't loaded yet), validate it and register
 * it. Concurrent calls share one fetch; a failed fetch can be retried by
 * calling again. An invalid pack rejects with a PackError listing its problems.
 *
 * The loader may return a whole pack, or a monthly manifest (issue #95): then
 * the first month is fetched too before the campaign is registered, so page 1
 * is always real. Later months come with loadPagesThrough().
 */
export function loadCampaign(id: string): Promise<Campaign> {
  const done = loaded.get(id)
  if (done) return Promise.resolve(done)
  const running = inFlight.get(id)
  if (running) return running
  if (releasers.has(id)) {
    const p = fetchReleased(id).finally(() => inFlight.delete(id))
    inFlight.set(id, p)
    return p
  }
  const loader = loaders.get(id)
  if (!loader) return Promise.reject(new Error(`Unknown campaign: ${id}`))
  // The schema (and zod) is imported only when a pack loads, keeping it off the first page load.
  const p = Promise.all([loader(), import('./packSchema')])
    .then(async ([data, schema]) => {
      if (!isManifest(data)) {
        const c = schema.parsePack(data, KNOWN_IDS, id)
        registerCampaign(c)
        return c
      }
      const { manifest, campaign: stubs } = schema.parseManifest(data, KNOWN_IDS, id)
      const first = manifest.months[0]!
      const c = schema.parseMonth(await fetchMonth(id, first), stubs, first, KNOWN_IDS)
      manifests.set(id, manifest)
      monthsIn.set(id, new Set([first.first]))
      registerCampaign(c, manifest.stamp)
      return c
    })
    .finally(() => inFlight.delete(id))
  inFlight.set(id, p)
  return p
}

// ---------- server-released packs (issue #3, step 2) ----------
//
// A paid campaign never comes as a file. The server releases a run's pages as
// they unlock (see packRelease.ts): `fetchRelease(startDate)` returns a
// released pack, or with no start date (choosing a campaign) one with no
// pages. Each answer is merged into what's loaded, so pages only ever get
// added. The app's fetcher may fall back to a copy cached on the device.

/**
 * Say how to ask the server for a campaign's released pages. Its catalog
 * entry must already be registered (from the player's library).
 */
export function registerReleaseLoader(id: string, fetchRelease: (startDate?: string) => Promise<unknown>): void {
  releasers.set(id, fetchRelease)
}

/** Is this campaign released page by page by the server (a paid campaign)? */
export function isServerReleased(id: string): boolean {
  return releasers.has(id)
}

/** Union by id, keeping the first definition of each. */
function unionById<T extends { id: string }>(a: T[] | undefined, b: T[] | undefined): T[] | undefined {
  if (!a) return b
  if (!b) return a
  const seen = new Set(a.map((x) => x.id))
  return [...a, ...b.filter((x) => !seen.has(x.id))]
}

/** `prev` and `next` (same content version) together: every page that either has. */
function mergeReleased(prev: Campaign, next: Campaign): Campaign {
  const pages = next.pages.map((p, i) => (isStub(p) && prev.pages[i] && !isStub(prev.pages[i]) ? prev.pages[i]! : p))
  const content = { ...prev.content }
  for (const k of Object.keys(next.content ?? {}) as (keyof NonNullable<Campaign['content']>)[]) {
    ;(content as Record<string, unknown>)[k] = unionById(prev.content?.[k] as { id: string }[] | undefined, next.content?.[k] as { id: string }[] | undefined)
  }
  return { ...next, pages, content, legacy: unionById(prev.legacy, next.legacy) }
}

async function fetchReleased(id: string, startDate?: string): Promise<Campaign> {
  const [data, schema] = await Promise.all([releasers.get(id)!(startDate), import('./packSchema')])
  const next = schema.parseReleased(data, KNOWN_IDS, id)
  const stamp = (data as { stamp: string }).stamp
  const prev = loaded.get(id)
  if (!prev) {
    registerCampaign(next, stamp)
    return next
  }
  // A new version of the pack replaces the old pages outright; the same version only adds.
  const merged = versions.get(id) === stamp ? mergeReleased(prev, next) : next
  // Definitions not registered yet join the registry under a fresh key.
  const fresh: NonNullable<Campaign['content']> = {}
  for (const [k, defs] of Object.entries(merged.content ?? {}) as [keyof NonNullable<Campaign['content']>, { id: string }[]][]) {
    const add = defs.filter((d) => !hasContent(k, d.id))
    if (add.length) (fresh as Record<string, unknown>)[k] = add
  }
  registerContent(`${id}#r${++releaseSeq}`, fresh)
  loaded.set(id, merged)
  versions.set(id, stamp)
  return merged
}

/** The earliest start among a campaign's runs: it has the most pages unlocked. */
function earliestStart(runs: RunNeed[], id: string): string | undefined {
  return runs
    .filter((r) => r.campaignId === id && r.startDate)
    .map((r) => r.startDate!)
    .sort()[0]
}

/** Asked the server today for this start (it may release less than the device's clock expects). */
function releaseAsked(id: string, start: string, today: ISODate): boolean {
  return releaseChecks.get(id)?.has(`${start}|${today}`) ?? false
}

function fetchMonth(id: string, ref: MonthRef): Promise<unknown> {
  const load = monthLoaders.get(id)
  return load ? load(ref.file) : Promise.reject(new Error(`No month loader for campaign ${id}`))
}

/**
 * Fetch one month file and swap its pages in. Concurrent calls share one fetch.
 * Months are applied in order: a month may use a foe or craft that an earlier
 * month brought (definitions travel with the month that first uses them), so
 * each waits for the month before it. The fetches still run side by side.
 */
function loadMonth(id: string, ref: MonthRef): Promise<void> {
  if (monthsIn.get(id)?.has(ref.first)) return Promise.resolve()
  const key = `${id}:${ref.first}`
  const running = monthsInFlight.get(key)
  if (running) return running
  const months = manifests.get(id)?.months ?? []
  const before = months[months.findIndex((r) => r.first === ref.first) - 1]
  const earlier = before ? loadMonth(id, before) : Promise.resolve()
  const p = Promise.all([fetchMonth(id, ref), import('./packSchema'), earlier])
    .then(([data, { parseMonth }]) => {
      // Applied synchronously against the latest object, so months landing together never undo each other.
      const next = parseMonth(data, campaign(id), ref, KNOWN_IDS)
      // Foes first met this month register now (their ids were checked against the registry above).
      const more = (data as MonthChunk).content
      if (more) registerContent(`${id}#m${ref.month}`, more)
      loaded.set(id, next)
      monthsIn.get(id)!.add(ref.first)
    })
    .finally(() => monthsInFlight.delete(key))
  monthsInFlight.set(key, p)
  return p
}

/**
 * Make sure pages 0…index of a campaign are real (not stubs), fetching the
 * months they're in. A whole pack is always complete. Resolves to the
 * campaign as now registered (a new object whenever a month was added).
 */
export async function loadPagesThrough(id: string, index: number): Promise<Campaign> {
  await loadCampaign(id)
  // A server-released campaign gets pages by run (loadForRuns), never by index.
  if (releasers.has(id)) return campaign(id)
  const m = manifests.get(id)
  if (m) await Promise.all(monthsThrough(m, index).map((ref) => loadMonth(id, ref)))
  return campaign(id)
}

/** What one run needs: its campaign, and (when known) where it is and when it started. */
export interface RunNeed {
  campaignId: string
  startDate?: string
  dayIndex?: number
}

/** The last page a run can reach by `today`: where it is, or the last page unlocked by date. */
function neededThrough(c: Campaign, r: RunNeed, today: ISODate): number {
  const byDate = r.startDate ? unlockedThrough(c, r.startDate, today) : -1
  return Math.min((r.startDate ? pageTotal(c, r.startDate) : c.pages.length) - 1, Math.max(0, r.dayIndex ?? 0, byDate))
}

/** Are the campaigns of these runs loaded, with every page they can reach by `today`? */
export function runsCovered(runs: RunNeed[], today: ISODate): boolean {
  return runs.every((r) => {
    const c = loaded.get(r.campaignId)
    if (!c) return false
    if (releasers.has(r.campaignId)) {
      const start = earliestStart(runs, r.campaignId)
      if (start && releaseAsked(r.campaignId, start, today)) return true
    }
    const last = neededThrough(c, r, today)
    for (let i = 0; i <= last; i++) if (isStub(c.pages[i])) return false
    return true
  })
}

/**
 * Load the campaigns of these runs, and every month any of them can reach by
 * `today` (the furthest-ahead run of a campaign decides). Call it again when
 * the date changes.
 */
export async function loadForRuns(runs: RunNeed[], today: ISODate): Promise<void> {
  const ids = [...new Set(runs.map((r) => r.campaignId))]
  await Promise.all(
    ids.map(async (id) => {
      if (releasers.has(id)) {
        const start = earliestStart(runs, id)
        if (!start) return void (await loadCampaign(id))
        if (releaseAsked(id, start, today) || (loaded.has(id) && runsCovered(runs.filter((r) => r.campaignId === id), today))) return
        await fetchReleased(id, start)
        let asked = releaseChecks.get(id)
        if (!asked) releaseChecks.set(id, (asked = new Set()))
        asked.add(`${start}|${today}`)
        return
      }
      const c = await loadCampaign(id)
      const last = Math.max(...runs.filter((r) => r.campaignId === id).map((r) => neededThrough(c, r, today)))
      await loadPagesThrough(id, last)
    }),
  )
}

/** Is page `index` here (not a stub waiting for its month)? Always true for whole packs. */
export function isPageLoaded(c: Campaign, index: number): boolean {
  return index >= 0 && index < c.pages.length && !isStub(c.pages[index])
}

export function loadCampaigns(ids: Iterable<string>): Promise<Campaign[]> {
  return Promise.all([...new Set(ids)].map(loadCampaign))
}

export function isCampaignLoaded(id: string): boolean {
  return loaded.has(id)
}

/** The small always-available entry for a campaign (throws if it isn't in the catalog). */
export function campaignEntry(id: string): CampaignEntry {
  const e = entries.get(id)
  if (!e) throw new Error(`Unknown campaign: ${id}`)
  return e
}

/** Every known campaign, loaded or not. */
export function listCatalog(): CampaignEntry[] {
  return [...entries.values()]
}

/** The full campaign. Throws if it isn't in the catalog, or its pack hasn't been loaded yet. */
export function campaign(id: string): Campaign {
  const c = loaded.get(id)
  if (c) return c
  if (entries.has(id)) throw new Error(`Campaign not loaded yet: ${id} (await loadCampaign first)`)
  throw new Error(`Unknown campaign: ${id}`)
}

export function campaignPages(id: string): Day[] {
  return campaign(id).pages
}

/** Campaigns whose packs are loaded. */
export function listCampaigns(): Campaign[] {
  return [...loaded.values()]
}

/** Calendar days a page covers (weekend pages cover 2). */
export function pageSpan(c: Campaign, index: number): number {
  return Math.max(1, c.pages[index]?.span ?? 1)
}

/**
 * The date a page was authored for. Pages without an explicit date follow
 * on from the previous page (after its span).
 */
export function authoredDate(c: Campaign, index: number): ISODate {
  const p = c.pages[index]
  if (p?.month && p.day) return toISO(c.authoredYear, p.month, p.day)
  if (index === 0) return toISO(c.authoredYear, 1, 1)
  return addDays(authoredDate(c, index - 1), pageSpan(c, index - 1))
}

/** Real date a page unlocks, for a campaign anchored at `startDate`. */
export function pageDate(c: Campaign, index: number, startDate: ISODate): ISODate {
  return addDays(startDate, daysBetween(authoredDate(c, 0), authoredDate(c, index)))
}

/** Last real date a page covers (same as pageDate unless it's a weekend page). */
export function pageEndDate(c: Campaign, index: number, startDate: ISODate): ISODate {
  return addDays(pageDate(c, index, startDate), pageSpan(c, index) - 1)
}

/** Every real date a page covers. */
export function pageDates(c: Campaign, index: number, startDate: ISODate): ISODate[] {
  const first = pageDate(c, index, startDate)
  return Array.from({ length: pageSpan(c, index) }, (_, i) => addDays(first, i))
}

export function isPageUnlocked(c: Campaign, index: number, startDate: ISODate, today: ISODate): boolean {
  // A page whose month hasn't loaded stays locked until it has (issue #95).
  return index >= 0 && index < pageTotal(c, startDate) && pageDate(c, index, startDate) <= today && !isStub(c.pages[index])
}

/** Index of the last page unlocked by `today`, or −1 if none yet. */
export function unlockedThrough(c: Campaign, startDate: ISODate, today: ISODate): number {
  let last = -1
  for (let i = 0; i < pageTotal(c, startDate); i++) {
    if (pageDate(c, i, startDate) <= today) last = i
    else break
  }
  return last
}

/** Does `today` fall within the page's dates (e.g. Sunday of a weekend page)? */
export function pageCovers(c: Campaign, index: number, startDate: ISODate, date: ISODate): boolean {
  return pageDate(c, index, startDate) <= date && date <= pageEndDate(c, index, startDate)
}

/** The lottery is offered on any page that covers the ruleset's lottery weekday. */
export function isLotteryPage(c: Campaign, index: number, startDate: ISODate): boolean {
  if (index < 0 || index >= pageTotal(c, startDate)) return false
  const lot = rulesFor(c.rulesetId).lottery
  if (lot?.afterPrologue && index < (c.prologuePages ?? 0)) return false
  return !!lot && pageDates(c, index, startDate).some((d) => weekday(d) === lot.weekday)
}

/** Weekday (0 = Sunday) a campaign's first page was authored on. */
export function anchorWeekday(c: CampaignEntry): number {
  return weekday(c.firstDate)
}

/** The latest date on or before `date` that falls on the campaign's anchor weekday. */
export function alignedOnOrBefore(c: CampaignEntry, date: ISODate): ISODate {
  return addDays(date, -((weekday(date) - anchorWeekday(c) + 7) % 7))
}

// ---------- seasonal campaigns ----------

/**
 * Days a seasonal campaign stays open after its last page, so a player who
 * finds it a day or two late can still start and catch up (issue #126).
 */
export const SEASON_GRACE_DAYS = 7

type Seasonal = CampaignEntry & { season: NonNullable<CampaignEntry['season']> }

/** Pages a seasonal campaign has in one year: `pageCount`, plus its leap-day page in a leap year. */
export function seasonPageCount(c: CampaignEntry, year: number): number {
  return c.pageCount + (c.season?.leapDayPage && isLeapYear(year) ? 1 : 0)
}

/**
 * How many pages a run has: every page of the pack, except that a campaign
 * with a leap-day page (`season.leapDayPage`) drops it in a year with no
 * February 29. Always use this, not `pages.length`, for a run's length.
 */
export function pageTotal(c: Pick<Campaign, 'pages' | 'season'>, startDate: ISODate): number {
  const n = c.pages.length
  return c.season?.leapDayPage && !isLeapYear(parseISO(startDate).year) ? n - 1 : n
}

/** A seasonal campaign's window in one year: day 1 of its month to its last page plus the grace days. */
export function seasonWindow(c: Seasonal, year: number): { start: ISODate; end: ISODate } {
  const start = toISO(year, c.season.month, 1)
  return { start, end: addDays(start, seasonPageCount(c, year) - 1 + SEASON_GRACE_DAYS) }
}

/**
 * The window `today` falls in, if any. A window can run into the next year
 * (December's grace ends in January), so last year's is checked too.
 */
function currentWindow(c: Seasonal, today: ISODate): { start: ISODate; end: ISODate } | null {
  const { year } = parseISO(today)
  for (const y of [year, year - 1]) {
    const w = seasonWindow(c, y)
    if (w.start <= today && today <= w.end) return w
  }
  return null
}

/** Can a seasonal campaign be started today? (Always true for year-round campaigns.) */
export function isInSeason(c: CampaignEntry, today: ISODate): boolean {
  return !c.season || currentWindow(c as Seasonal, today) !== null
}

/**
 * Day 1 of the season a run started today belongs to: this year's, or last
 * year's while its grace days run into January. Out of season, this year's.
 */
export function seasonStart(c: Seasonal, today: ISODate): ISODate {
  return currentWindow(c, today)?.start ?? seasonWindow(c, parseISO(today).year).start
}

/** Server campaigns an admin archived: kept for players who have them, never offered for a new start. */
const archivedIds = new Set<string>()

/** Mark a campaign archived (the server's library says so): existing runs carry on, but it can't be started. */
export function markArchived(id: string): void {
  archivedIds.add(id)
}

/** Campaigns that can be started today: every year-round campaign, plus seasonal ones in their month; never an archived one. */
export function availableCatalog(today: ISODate): CampaignEntry[] {
  return listCatalog().filter((c) => isInSeason(c, today) && !archivedIds.has(c.id))
}

/**
 * The day a seasonal campaign next opens: day 1 of its month this year, or
 * next year once this year's has begun. Undefined for a year-round campaign.
 */
export function nextSeasonOpen(c: CampaignEntry, today: ISODate): ISODate | undefined {
  if (!c.season) return undefined
  const { year } = parseISO(today)
  const start = toISO(year, c.season.month, 1)
  return start > today ? start : toISO(year + 1, c.season.month, 1)
}

/**
 * The Bookshop's "Coming up" shelf: seasonal campaigns that can't be started
 * today, the one opening soonest first. Never an archived one.
 */
export function comingUp(today: ISODate): CampaignEntry[] {
  return listCatalog()
    .filter((c) => !!c.season && !isInSeason(c, today) && !archivedIds.has(c.id))
    .sort((a, b) => nextSeasonOpen(a, today)!.localeCompare(nextSeasonOpen(b, today)!))
}

/**
 * Seasonal campaigns open today, the one whose season began most recently
 * first: from February 2 to 7, January's grace week overlaps February, and
 * February is the one to offer.
 */
export function seasonalEvents(today: ISODate): CampaignEntry[] {
  return listCatalog()
    .filter((c) => !!c.season && isInSeason(c, today))
    .sort((a, b) => seasonStart(b as Seasonal, today).localeCompare(seasonStart(a as Seasonal, today)))
}

/**
 * Seasonal campaigns in season today that have no run started this season
 * among `runs` (e.g. the desk's campaigns). Drives the festive New Campaign button.
 */
export function eventsToStart(today: ISODate, runs: { campaignId: string; startDate: ISODate }[]): CampaignEntry[] {
  return seasonalEvents(today).filter((c) => !runs.some((r) => r.campaignId === c.id && r.startDate === defaultStartDate(c, today)))
}

/** Days left to start a seasonal campaign, counting today (0 out of season). */
export function seasonDaysLeft(c: CampaignEntry, today: ISODate): number {
  const w = c.season ? currentWindow(c as Seasonal, today) : null
  return w ? daysBetween(today, w.end) + 1 : 0
}

/**
 * Start date for a new campaign: the anchor-weekday date nearest to
 * WARMUP_DAYS ago, so there are 4–10 warm-up pages to catch up on. A seasonal
 * campaign always starts on day 1 of its month, in the season open today.
 */
export function defaultStartDate(c: CampaignEntry, today: ISODate): ISODate {
  if (c.season) return seasonStart(c as Seasonal, today)
  if (c.tutorial) return addDays(today, -TUTORIAL_BACKDATE_DAYS)
  const target = addDays(today, -WARMUP_DAYS)
  const before = alignedOnOrBefore(c, target)
  const after = addDays(before, 7)
  return daysBetween(before, target) <= daysBetween(target, after) ? before : after
}

/** Start dates to offer: the default plus a week earlier / later (never after today). */
export function startDateOptions(c: CampaignEntry, today: ISODate): ISODate[] {
  if (c.season) return isInSeason(c, today) ? [defaultStartDate(c, today)] : []
  if (c.tutorial) return [defaultStartDate(c, today)]
  const d = defaultStartDate(c, today)
  return [addDays(d, 7), d, addDays(d, -7)].filter((x) => x <= today)
}
