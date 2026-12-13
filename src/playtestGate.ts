// The game page's first import (src/main.tsx), before any of the game's code.
// Opened as the creator page's play-test (play/?playtest, inside a frame), the
// game must not touch this browser's real desk, account or settings: its
// storage becomes a fresh in-memory one for this frame, and the play-test flag
// switches off the account, counts and feedback (src/playtestMode.ts).
// Anywhere else (the normal game, or ?playtest opened on its own) it does nothing.

/** A Storage that lives only as long as the frame. */
class MemoryStorage implements Storage {
  private m = new Map<string, string>()
  get length() {
    return this.m.size
  }
  clear() {
    this.m.clear()
  }
  getItem(k: string) {
    return this.m.get(String(k)) ?? null
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null
  }
  removeItem(k: string) {
    this.m.delete(String(k))
  }
  setItem(k: string, v: string) {
    this.m.set(String(k), String(v))
  }
}

/** This page is the creator page's play-test frame. */
export const playtestFrame = typeof window !== 'undefined' && window.parent !== window && new URLSearchParams(location.search).has('playtest')

if (playtestFrame) {
  ;(globalThis as { __GQ_PLAYTEST__?: object }).__GQ_PLAYTEST__ = {}
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    try {
      Object.defineProperty(window, name, { value: new MemoryStorage(), configurable: true })
    } catch {
      /* checked below: the play-test then refuses to start */
    }
  }
}

/** False if the browser kept its real storage: then the play-test must not start. */
export const storageIsolated = playtestFrame && window.localStorage instanceof MemoryStorage && window.sessionStorage instanceof MemoryStorage
