// The player's own calendar entries. Desk-wide (not per campaign), kept in
// localStorage under one key. Entries may sit on any date, including future
// ones; they never touch campaign content.
import type { ISODate } from '@questender/engine/calendar'
import { readJSON, removeSave, writeSave } from './storage'

const KEY = 'questender.calendar'
export const CALENDAR_EVENT = 'questender:calendar'

export interface CalendarEntry {
  id: string
  date: ISODate
  text: string
  /** Optional 'HH:MM' (24h). */
  time?: string
}

/** The longest calendar entry. */
export const ENTRY_TEXT_MAX = 500

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

/** Keep only well-formed entries (storage and imports are untrusted). */
export function sanitizeEntries(raw: unknown): CalendarEntry[] {
  if (!Array.isArray(raw)) return []
  const out: CalendarEntry[] = []
  for (const r of raw) {
    const e = r as Partial<CalendarEntry> | null
    if (!e || typeof e.id !== 'string' || typeof e.date !== 'string' || typeof e.text !== 'string') continue
    if (!e.id || !DATE_RE.test(e.date) || !e.text.trim()) continue
    const entry: CalendarEntry = { id: e.id, date: e.date, text: e.text.trim().slice(0, ENTRY_TEXT_MAX) }
    if (typeof e.time === 'string' && TIME_RE.test(e.time)) entry.time = e.time
    out.push(entry)
  }
  return out
}

export interface EntryProblems {
  text?: string
  time?: string
}

/**
 * Check what the player typed for a calendar entry. `timeBad` is true when
 * the time field holds something the browser could not turn into a time (a
 * half-typed "14:"). Returns a message for each bad field, or an empty object.
 */
export function validateEntry(text: string, time: string, timeBad = false): EntryProblems {
  const problems: EntryProblems = {}
  const t = text.trim()
  if (!t) problems.text = 'Write something for this entry.'
  else if (t.length > ENTRY_TEXT_MAX) {
    const over = t.length - ENTRY_TEXT_MAX
    problems.text = `This entry is ${over.toLocaleString()} character${over === 1 ? '' : 's'} over the ${ENTRY_TEXT_MAX}-character limit. Shorten it, or split it into two entries.`
  }
  if (timeBad || (time && !TIME_RE.test(time))) problems.time = 'Enter the time as hours and minutes, like 14:30, or clear it to leave the entry without a time.'
  return problems
}

/** Union by id; existing entries win over incoming duplicates. */
export function mergeEntries(existing: CalendarEntry[], incoming: CalendarEntry[]): CalendarEntry[] {
  const seen = new Set(existing.map((e) => e.id))
  const out = [...existing]
  for (const e of incoming) {
    if (seen.has(e.id)) continue
    seen.add(e.id)
    out.push(e)
  }
  return out
}

/** Entries on a date, timed ones in clock order after untimed ones. */
export function entriesOn(list: CalendarEntry[], date: ISODate): CalendarEntry[] {
  return list.filter((e) => e.date === date).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''))
}

export function newEntryId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

/** The notes as last written, while they couldn't be stored: what loadEntries gives until a save works. */
let unstored: CalendarEntry[] | null = null

export function loadEntries(): CalendarEntry[] {
  return unstored ?? sanitizeEntries(readJSON<unknown>(KEY, []))
}

export function saveEntries(list: CalendarEntry[]) {
  // Storage full or blocked: kept for this visit, and the desk says so.
  unstored = writeSave(KEY, list) ? null : list
  try {
    window.dispatchEvent(new Event(CALENDAR_EVENT))
  } catch {
    /* no window (tests/SSR) */
  }
}

/** Remove every calendar entry on this device (signing out). Quiet: nothing is sent to the cloud. */
export function clearEntries() {
  unstored = null
  removeSave(KEY)
}

/** Merge entries from an import into storage; returns the merged list. */
export function importEntries(incoming: unknown): CalendarEntry[] {
  const merged = mergeEntries(loadEntries(), sanitizeEntries(incoming))
  saveEntries(merged)
  return merged
}
