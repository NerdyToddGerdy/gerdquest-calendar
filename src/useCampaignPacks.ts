// Async edge for campaign packs (ADR 0003 (b)): fetch packs, register them with
// the engine, then render. The engine and the reducer stay synchronous.
//
// Built packs come a month at a time (issue #95): pass the runs that will be
// read, and `today`, to also load every month those runs can reach by then.
import { useEffect, useState } from 'react'
import { isCampaignLoaded, loadCampaigns, loadForRuns, runsCovered, type RunNeed } from '@questender/engine/campaign'
import './campaignPacks'

export interface PackStatus {
  /** Every requested pack (and month) is registered, so engine lookups are safe. */
  ready: boolean
  /** Why the last attempt failed, if it did. */
  error: string | null
  retry: () => void
}

/** Make sure the packs for `ids`, and the months `runs` reach by `today`, are loaded; re-renders when they are (or fail). */
export function useCampaignPacks(ids: string[], runs: RunNeed[] = [], today = ''): PackStatus {
  const key = `${ids.join(',')}|${runs.map((r) => `${r.campaignId}:${r.startDate ?? ''}:${r.dayIndex ?? ''}`).join(',')}|${today}`
  const ready = ids.every(isCampaignLoaded) && (!runs.length || runsCovered(runs, today))
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [, bump] = useState(0) // re-render once packs register (readiness is read from the engine)

  useEffect(() => {
    if (ready) return
    let live = true
    Promise.all([loadCampaigns(ids), loadForRuns(runs, today)]).then(
      () => {
        if (!live) return
        setFailure(null)
        bump((n) => n + 1)
      },
      (e: unknown) => live && setFailure({ key, message: e instanceof Error ? e.message : String(e) }),
    )
    return () => {
      live = false
    }
    // `key` stands for ids, runs and today.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready, attempt])

  const error = !ready && failure?.key === key ? failure.message : null
  return {
    ready,
    error,
    retry: () => {
      setFailure(null)
      setAttempt((n) => n + 1)
    },
  }
}
