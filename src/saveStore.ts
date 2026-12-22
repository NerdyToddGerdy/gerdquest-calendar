// Storage seam for cloud saves (#2, ADR 0004).
//
// `SaveStore` mirrors the functions in save.ts / calendarNotes.ts but async, so a
// cloud implementation (DynamoDB or Postgres behind an API) can slot in beside the
// localStorage one. The desk (deskStore.ts, Game.tsx) loads, saves and deletes campaigns only through it.
// Calendar notes still read and write this device directly: the cloud sync
// (cloud/sync.ts) mirrors that local copy rather than changing the UI.
// Engine logic stays synchronous: only the load/save edges become async.
import type { ISODate } from '@questender/engine/calendar'
import type { GameState } from '@questender/engine/types'
import { loadEntries, saveEntries, type CalendarEntry } from './calendarNotes'
import type { CloudSync } from './cloud/sync'
import { deleteSlot, listSlots, loadSlot, saveSlot, type SlotMeta } from './save'

export interface SaveStore {
  listSlots(): Promise<SlotMeta[]>
  /** Null when the slot is missing or invalid. Returned state is already normalized. */
  loadSlot(slotId: string, today: ISODate): Promise<GameState | null>
  /** Returns the slot id, or null when there is nothing to save (no hero). */
  saveSlot(state: GameState): Promise<string | null>
  deleteSlot(slotId: string): Promise<void>
  loadCalendar(): Promise<CalendarEntry[]>
  saveCalendar(entries: CalendarEntry[]): Promise<void>
}

/** The existing localStorage behavior behind the async interface. */
export const localSaveStore: SaveStore = {
  async listSlots() {
    return listSlots()
  },
  async loadSlot(slotId, today) {
    return loadSlot(slotId, today)
  },
  async saveSlot(state) {
    return saveSlot(state)
  },
  async deleteSlot(slotId) {
    deleteSlot(slotId)
  },
  async loadCalendar() {
    return loadEntries()
  },
  async saveCalendar(entries) {
    saveEntries(entries)
  },
}

/**
 * This device's storage, plus cloud sync when signed in (#2 step 5): every
 * save lands here first, then is sent in the background.
 */
export function syncedSaveStore(sync: CloudSync): SaveStore {
  return {
    ...localSaveStore,
    async saveSlot(state) {
      const id = saveSlot(state)
      if (id) sync.slotSaved(id)
      return id
    },
    async deleteSlot(slotId) {
      deleteSlot(slotId)
      sync.slotDeleted(slotId)
    },
  }
}
