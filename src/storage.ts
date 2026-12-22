// localStorage, wrapped. Storage can be missing, full or blocked (private mode,
// strict privacy settings, a sandboxed frame), and play must never depend on
// it: every read falls back and every write is best effort.

/** The stored string, or null when the key is absent. When storage can't be read, `onError` (default null). */
export function readString(key: string, onError: string | null = null): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return onError
  }
}

/** Store a string. False (never a throw) when storage is unavailable or full. */
export function writeString(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false // storage unavailable: the value lasts for this visit only
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    /* ignore */
  }
}

/** The stored value parsed as JSON, or `fallback` when absent, empty, unparsable or unreadable. Not validated: check the shape. */
export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

/** Store a value as JSON; best effort, like writeString. */
export function writeJSON(key: string, value: unknown): boolean {
  return writeString(key, JSON.stringify(value))
}

// Play itself (campaigns, notes, progress) is different from a preference:
// when it can't be stored, the player must hear about it (ui/SaveNotice.tsx).
const unsaved = new Set<string>()
const listeners = new Set<() => void>()
function mark(key: string, ok: boolean) {
  const was = unsaved.size > 0
  if (ok) unsaved.delete(key)
  else unsaved.add(key)
  if (was !== unsaved.size > 0) listeners.forEach((fn) => fn())
}

/** Store part of the player's save, noting whether it worked. False when it isn't stored. */
export function writeSave(key: string, value: unknown): boolean {
  const ok = writeJSON(key, value)
  mark(key, ok)
  return ok
}

/** Remove part of the player's save (nothing is left unsaved about it). */
export function removeSave(key: string): void {
  removeKey(key)
  mark(key, true)
}

/** Is some of the player's save not stored on this device right now? */
export const hasUnsaved = () => unsaved.size > 0
export function subscribeUnsaved(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
