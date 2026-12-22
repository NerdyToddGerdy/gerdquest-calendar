// The desk-wide progress record, kept in localStorage under one key.
// Every access is wrapped: play never depends on it.
import { emptyProgress, sanitizeProgress, type Progress } from '@questender/engine/progress'
import { readJSON, removeSave, writeSave } from './storage'

const KEY = 'questender.progress'

export function loadProgress(): Progress {
  const raw = readJSON<unknown>(KEY, null)
  return raw ? sanitizeProgress(raw) : emptyProgress()
}

export function saveProgress(p: Progress) {
  writeSave(KEY, p) // storage unavailable: progress lasts for this session only, and the desk says so
}

/** Remove the progress record from this device (signing out). */
export function clearProgress() {
  removeSave(KEY)
}
