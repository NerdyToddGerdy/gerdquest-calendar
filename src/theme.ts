// Light / dark appearance. The choice is stored per browser and applied as
// `data-theme` on <html>; index.css maps it to colors ("system" follows the OS).
import { readString, writeString } from './storage'

export type ThemePref = 'system' | 'light' | 'dark'

const KEY = 'questender.theme'

export function readTheme(): ThemePref {
  const v = readString(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

export function applyTheme(pref: ThemePref): void {
  document.documentElement.dataset.theme = pref
}

export function writeTheme(pref: ThemePref): void {
  writeString(KEY, pref) // private mode: the choice lasts until reload
  applyTheme(pref)
}
