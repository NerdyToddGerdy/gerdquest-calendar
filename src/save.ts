// Multiple save slots: one per campaign run (campaign + start date).
//   questender.slots          → SlotMeta[] index
//   questender.slot.<slotId>  → GameState
// Slots are stored in save format v2 (compact journal references, see engine/saveFormat.ts);
// v1 slots are upgraded and rewritten on load.
// The single-save format from v1 (questender.save.v1) is migrated on first load.
import { toISO, type ISODate } from '@questender/engine/calendar'
import { alignedOnOrBefore, campaign, campaignEntry, DEFAULT_CAMPAIGN, defaultStartDate, listCatalog, loadForRuns, pageDate, pageTotal, type RunNeed } from '@questender/engine/campaign'
import { NOTES_MAX, type GameState, type JournalEntry } from '@questender/engine/types'
import { loadEntries, sanitizeEntries, type CalendarEntry } from './calendarNotes'
import { sanitizeProgress, type Progress } from '@questender/engine/progress'
import { loadProgress } from './progressStore'
import { fromStored, isStored, SAVE_FORMAT, toStored, type StoredState } from '@questender/engine/saveFormat'
import { decodeSave, looksLikeCode } from './saveCode'
import { readJSON, removeSave, writeSave } from './storage'

const INDEX_KEY = 'questender.slots'
const SLOT_PREFIX = 'questender.slot.'
const LEGACY_KEY = 'questender.save.v1'

export interface SlotMeta {
  slotId: string
  campaignId: string
  startDate: string
  heroName: string
  updated: number
}

export function slotIdFor(campaignId: string, startDate: string): string {
  return `${campaignId}-${startDate}`
}

// Storage unavailable (private mode etc.) or full: play continues unsaved, and the desk says so (ui/SaveNotice.tsx).
const read = <T>(key: string): T | null => readJSON<T | null>(key, null)
const write = writeSave
const remove = removeSave

/** Shape of saves from before start dates replaced play years. */
type LegacyFields = { playYear?: number }

/**
 * Fill in fields added since v1 (campaign, start date, ruleset, journal).
 * - Saves with a play year start on the anchor weekday on/before Jan 1 of
 *   that year (keeps everything they'd unlocked, and aligns weekdays).
 * - Saves with neither start a week back from `today`, like a new campaign.
 * The journal is rebuilt from whatever log history survived.
 */
export function normalizeState(input: GameState | StoredState, today: ISODate): GameState {
  const raw: GameState = isStored(input) ? fromStored(input) : input
  const s = { ...raw, version: SAVE_FORMAT } as GameState & LegacyFields
  if (!s.campaignId) s.campaignId = DEFAULT_CAMPAIGN
  if (!s.startDate) {
    const c = campaignEntry(s.campaignId)
    s.startDate = s.playYear ? alignedOnOrBefore(c, toISO(s.playYear, 1, 1)) : defaultStartDate(c, today)
  }
  delete s.playYear
  if (!s.rulesetId) s.rulesetId = campaignEntry(s.campaignId).rulesetId
  if (!Array.isArray(s.journal)) {
    const c = campaign(s.campaignId)
    const journal: JournalEntry[] = []
    for (let page = 0; page < Math.min(s.dayIndex, pageTotal(c, s.startDate)); page++) {
      journal.push({
        page,
        date: pageDate(c, page, s.startDate),
        lines: s.log.filter((e) => e.day === page).map((e) => e.text).reverse(),
      })
    }
    s.journal = journal
  }
  if (typeof s.notes === 'string' && s.notes.length > NOTES_MAX) s.notes = s.notes.slice(0, NOTES_MAX)
  return s
}

function validState(s: GameState | StoredState | null): s is GameState | StoredState {
  return !!s && (s.version === 1 || s.version === 2) && !!s.hero
}

/**
 * Campaigns the saved games on this device need loaded before they can be read
 * (slots, plus a v1 save and its default campaign). Unknown ids are skipped.
 */
export function savedCampaignIds(): string[] {
  return [...new Set(savedRuns().map((r) => r.campaignId))]
}

/** Where a raw (not yet decoded) saved run is: enough to know which months it needs. */
function runNeedOf(raw: unknown, fallbackCampaign: string): RunNeed | null {
  if (!raw || typeof raw !== 'object') return null
  const s = raw as { campaignId?: unknown; startDate?: unknown; dayIndex?: unknown }
  const campaignId = typeof s.campaignId === 'string' && s.campaignId ? s.campaignId : fallbackCampaign
  return {
    campaignId,
    startDate: typeof s.startDate === 'string' ? s.startDate : undefined,
    dayIndex: typeof s.dayIndex === 'number' && Number.isFinite(s.dayIndex) ? s.dayIndex : undefined,
  }
}

/**
 * The saved runs on this device (slots, plus a v1 save), read without decoding
 * them, so the app can load their campaigns and the months they've reached
 * before anything reads their journals. Unknown campaigns are skipped.
 */
export function savedRuns(): RunNeed[] {
  const runs: RunNeed[] = []
  for (const m of listSlots()) runs.push(runNeedOf(read<unknown>(SLOT_PREFIX + m.slotId), m.campaignId) ?? { campaignId: m.campaignId, startDate: m.startDate })
  const legacy = read<GameState>(LEGACY_KEY)
  if (legacy) runs.push(runNeedOf(legacy, DEFAULT_CAMPAIGN)!)
  const known = new Set(listCatalog().map((e) => e.id))
  return runs.filter((r) => known.has(r.campaignId))
}

export function listSlots(): SlotMeta[] {
  return (read<SlotMeta[]>(INDEX_KEY) ?? []).sort((a, b) => b.updated - a.updated)
}

export function loadSlot(slotId: string, today: ISODate): GameState | null {
  const raw = read<GameState | StoredState>(SLOT_PREFIX + slotId)
  if (!validState(raw)) return null
  const s = normalizeState(raw, today)
  // A v1 slot is upgraded in place the first time it is read (nothing is lost; idempotent).
  if (raw.version !== SAVE_FORMAT) write(SLOT_PREFIX + slotId, toStored(s))
  return s
}

/** Save a campaign. Its slot id, or null when it wasn't saved (no hero yet, or no room). */
export function saveSlot(s: GameState): string | null {
  if (!s.hero) return null
  const slotId = slotIdFor(s.campaignId, s.startDate)
  // The index only ever names what is stored: a new time beside an old save would sync the old one as new.
  if (!write(SLOT_PREFIX + slotId, toStored(s))) return null
  const meta: SlotMeta = { slotId, campaignId: s.campaignId, startDate: s.startDate, heroName: s.hero.name, updated: Date.now() }
  return write(INDEX_KEY, [meta, ...listSlots().filter((m) => m.slotId !== slotId)]) ? slotId : null
}

/** A slot as stored (not decoded), for cloud sync: decoding needs its campaign's pages loaded. */
export function readStoredSlot(slotId: string): GameState | StoredState | null {
  const raw = read<GameState | StoredState>(SLOT_PREFIX + slotId)
  return validState(raw) ? raw : null
}

/** Put a slot from the cloud on this device, keeping its own `updated` time. False when there's no room for it. */
export function writeStoredSlot(meta: SlotMeta, stored: StoredState): boolean {
  return write(SLOT_PREFIX + meta.slotId, stored) && write(INDEX_KEY, [meta, ...listSlots().filter((m) => m.slotId !== meta.slotId)])
}

/** Remove every campaign saved on this device, and the old single save (signing out). */
export function clearAllSlots() {
  for (const m of listSlots()) remove(SLOT_PREFIX + m.slotId)
  remove(INDEX_KEY)
  remove(LEGACY_KEY)
}

export function deleteSlot(slotId: string) {
  remove(SLOT_PREFIX + slotId)
  write(INDEX_KEY, listSlots().filter((m) => m.slotId !== slotId))
}

/** A campaign can run more than once, but only once per start date. */
export function slotExists(campaignId: string, startDate: string): boolean {
  return listSlots().some((m) => m.slotId === slotIdFor(campaignId, startDate))
}

/** Re-key slots saved under the old campaign-year ids. Run once at startup. */
export function migrateYearSlots(today: ISODate) {
  for (const m of listSlots() as (SlotMeta & LegacyFields)[]) {
    if (m.startDate) continue
    const s = read<GameState>(SLOT_PREFIX + m.slotId)
    remove(SLOT_PREFIX + m.slotId)
    write(INDEX_KEY, listSlots().filter((x) => x.slotId !== m.slotId))
    if (validState(s)) saveSlot(normalizeState(s, today))
  }
}

/** Move a v1 single save into a slot (once). Returns the slot id if migrated. */
export function migrateLegacySave(today: ISODate): string | null {
  migrateYearSlots(today)
  const legacy = read<GameState>(LEGACY_KEY)
  if (!validState(legacy)) return null
  const s = normalizeState(legacy, today)
  const exists = slotExists(s.campaignId, s.startDate)
  const id = exists ? null : saveSlot(s)
  // No room for the new copy: keep the old save, and try again next time.
  if (!exists && !id) return null
  remove(LEGACY_KEY)
  return id
}

/** How many Chronicle entries a save code carries (the full log stays on the device). */
export const CODE_LOG_KEEP = 50

/** A state as a code carries it: stored v2 form with the play log cut to the newest entries. */
function codeState(s: GameState): StoredState {
  return toStored({ ...s, log: s.log.slice(0, CODE_LOG_KEEP) })
}

/** What a single-campaign export holds (encode it as a save code). */
export function singlePayload(s: GameState): StoredState {
  return codeState(s)
}

/** One save holding every campaign on the desk. */
export interface SaveBundle {
  format: 'questender.bundle'
  version: 1 | 2
  exportedOn: ISODate
  /** Stored saves (v2; bundles from older versions hold v1 states). */
  campaigns: (GameState | StoredState)[]
  /** The player's desk-wide calendar entries (optional; older bundles lack it). */
  calendar?: CalendarEntry[]
  /** The desk-wide progress record: days played, achievements, chests (optional; older bundles lack it). */
  progress?: Progress
}

export function bundleSaves(states: GameState[], exportedOn: ISODate, calendar: CalendarEntry[] = [], progress?: Progress, forCode = false): SaveBundle {
  const campaigns = states.map((s) => (forCode ? codeState(s) : toStored(s)))
  const bundle: SaveBundle = { format: 'questender.bundle', version: SAVE_FORMAT, exportedOn, campaigns }
  if (calendar.length) bundle.calendar = calendar
  if (progress) bundle.progress = progress
  return bundle
}

/** What Export all holds: every campaign plus the desk's calendar entries and progress. */
export function allPayload(states: GameState[], today: ISODate): SaveBundle {
  return bundleSaves(states, today, loadEntries(), loadProgress(), true)
}

/** Calendar entries carried by an export file (none for single-campaign files). */
export function parseCalendar(text: string): CalendarEntry[] {
  try {
    const raw = JSON.parse(text) as Partial<SaveBundle> | null
    return raw?.format === 'questender.bundle' ? sanitizeEntries(raw.calendar) : []
  } catch {
    return []
  }
}

/** The progress record carried by an export bundle (null for single-campaign and older files). */
export function parseProgress(text: string): Progress | null {
  try {
    const raw = JSON.parse(text) as Partial<SaveBundle> | null
    return raw?.format === 'questender.bundle' && raw.progress ? sanitizeProgress(raw.progress) : null
  } catch {
    return null
  }
}

/**
 * Parse an export: either a single campaign or an all-campaigns bundle.
 * Throws if the file (or any campaign in it) isn't a valid save.
 */
export function parseSaves(text: string, today: ISODate): GameState[] {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('Not a GerdQuest Calendar save file. It is not a save code (those start with GQC2) or a .json export. Paste the whole code, or choose the file you exported.')
  }
  const bundle = raw as Partial<SaveBundle> | null
  const list = bundle?.format === 'questender.bundle' && Array.isArray(bundle.campaigns) ? bundle.campaigns : [raw as GameState | StoredState]
  if (!list.length) throw new Error('This export has no campaigns in it.')
  return list.map((s) => {
    if (!validState(s)) throw new Error('Not a GerdQuest Calendar save file. It is missing the data a campaign needs, so it may be damaged or from another app. Export it again from the original device.')
    const n = normalizeState(s, today)
    try {
      campaignEntry(n.campaignId)
    } catch {
      throw new Error(`This save is for a campaign this version does not have (“${n.campaignId}”). Update the game, then try again.`)
    }
    return n
  })
}

/** Runs named by an export file (unparseable or odd files name none). */
function runsIn(text: string): RunNeed[] {
  try {
    const raw = JSON.parse(text) as { campaigns?: unknown; campaignId?: unknown } | null
    const list = Array.isArray(raw?.campaigns) ? (raw.campaigns as unknown[]) : [raw]
    return list.flatMap((s) => runNeedOf(s, DEFAULT_CAMPAIGN) ?? [])
  } catch {
    return []
  }
}

/**
 * Fetch the packs an export file needs, and every month its runs have reached
 * (issue #95), so the synchronous parse below can resolve their journals.
 */
async function loadPacksFor(text: string, today: ISODate) {
  const known = new Set(listCatalog().map((e) => e.id))
  await loadForRuns(runsIn(text).filter((r) => known.has(r.campaignId)), today)
}

/**
 * The text of an import: a pasted save code is decoded, anything else is taken
 * as an old JSON export file.
 */
export async function importText(raw: string): Promise<string> {
  return looksLikeCode(raw) ? decodeSave(raw) : raw
}

/** Read an import (pasted code or JSON text): its campaigns plus any calendar entries. */
export async function importSaveText(raw: string, today: ISODate): Promise<{ states: GameState[]; calendar: CalendarEntry[]; progress: Progress | null }> {
  const text = await importText(raw)
  await loadPacksFor(text, today)
  return { states: parseSaves(text, today), calendar: parseCalendar(text), progress: parseProgress(text) }
}
