// Where the desk's campaigns are kept, and reading them all when the game opens.
import type { ISODate } from '@questender/engine/calendar'
import { localSaveStore, syncedSaveStore, type SaveStore } from './saveStore'
import { cloud } from './cloud'
import type { DeskSlot } from './ui/Desk'

/**
 * Where saves live (#2, ADR 0004). Everything goes through this seam: this
 * device's storage, plus cloud sync where cloud saves are configured (it only
 * sends anything while the player is signed in).
 */
export const store: SaveStore = cloud ? syncedSaveStore(cloud) : localSaveStore

/** Desk order: by start date. */
export const byStart = (a: DeskSlot, b: DeskSlot) => a.state.startDate.localeCompare(b.state.startDate) || a.id.localeCompare(b.id)

/** Every campaign saved here that can be read, in desk order. */
export async function loadAll(today: ISODate): Promise<DeskSlot[]> {
  const metas = await store.listSlots()
  const states = await Promise.all(metas.map((m) => store.loadSlot(m.slotId, today)))
  return metas
    .map((m, i) => ({ id: m.slotId, state: states[i] }))
    .filter((s): s is DeskSlot => !!s.state)
    .sort(byStart)
}
