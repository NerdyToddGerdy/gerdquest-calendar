import { useEffect, useState } from 'react'
import { localISO, type ISODate } from '@questender/engine/calendar'
import { onPlaytestToday, playtestToday } from '../playtestMode'
import { readString, removeKey, writeString } from '../storage'

const OVERRIDE_KEY = 'questender.devToday'

const ISO = /^\d{4}-\d{2}-\d{2}$/

/**
 * End-to-end test builds only (VITE_E2E is never set for the Pages build; Vite
 * replaces it with a literal so this branch is dead code in production): pin
 * "today" with ?today=YYYY-MM-DD, remembered for the tab's session so it
 * survives reloads.
 */
function readE2EToday(): ISODate | null {
  if (!import.meta.env.VITE_E2E) return null
  try {
    const q = new URLSearchParams(location.search).get('today')
    if (q && ISO.test(q)) sessionStorage.setItem('questender.e2eToday', q)
    const v = sessionStorage.getItem('questender.e2eToday')
    return v && ISO.test(v) ? v : null
  } catch {
    return null
  }
}

/** Dev builds only: a "pretend today is…" override for testing date locks. */
export function readDevOverride(): ISODate | null {
  if (!import.meta.env.DEV) return readE2EToday()
  const v = readString(OVERRIDE_KEY)
  return v && ISO.test(v) ? v : null
}

export function writeDevOverride(v: ISODate | null) {
  if (!import.meta.env.DEV) return
  if (v) writeString(OVERRIDE_KEY, v)
  else removeKey(OVERRIDE_KEY)
}

function computeToday(): ISODate {
  return playtestToday() ?? readDevOverride() ?? localISO(new Date())
}

/** The player's local date, re-checked every minute so pages unlock at midnight. */
export function useToday(): [ISODate, () => void] {
  const [today, setToday] = useState(computeToday)
  useEffect(() => {
    const t = setInterval(() => setToday(computeToday()), 60_000)
    // The play-test frame moves "today" when the creator picks another day.
    const off = onPlaytestToday(() => setToday(computeToday()))
    return () => {
      clearInterval(t)
      off()
    }
  }, [])
  return [today, () => setToday(computeToday())]
}
