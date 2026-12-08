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

/** Store a string; silently does nothing when storage is unavailable or full. */
export function writeString(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* storage unavailable: the value lasts for this visit only */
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
export function writeJSON(key: string, value: unknown): void {
  writeString(key, JSON.stringify(value))
}
