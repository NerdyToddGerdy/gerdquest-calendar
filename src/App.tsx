import { useEffect, useState } from 'react'
import { migrateLegacySave, savedCampaignIds, savedRuns } from './save'
import { cloudStartupNeeded, startCloud } from './cloud'
import { useCampaignPacks } from './useCampaignPacks'
import { UpdatePrompt } from './ui/UpdatePrompt'
import { Opening } from './ui/Opening'
import type { DeskSlot } from './ui/Desk'
import { useToday } from './ui/today'
import { loadAll } from './deskStore'
import { Game } from './Game'
import './App.css'

/**
 * Loading boundary: the campaigns on this device load their packs first (and,
 * for built packs, every month their runs have reached by today), then the
 * saves load through the store, so everything below (reducer, desk,
 * calendar) can use the engine synchronously.
 */
export default function App() {
  // Signed in: finish a sign-in redirect and bring this device up to date first,
  // so the campaigns below load from the newest copies.
  const [cloudReady, setCloudReady] = useState(() => !cloudStartupNeeded())
  useEffect(() => {
    if (cloudReady) return
    void startCloud().finally(() => setCloudReady(true))
  }, [cloudReady])
  return cloudReady ? (
    <Loader />
  ) : (
    <>
      <UpdatePrompt />
      <Opening what="your campaigns" status={{ error: null, retry: () => {} }} />
    </>
  )
}

function Loader() {
  const [runs] = useState(savedRuns)
  const [today] = useToday()
  const [ids] = useState(savedCampaignIds)
  const packs = useCampaignPacks(ids, runs, today)
  const [loaded, setLoaded] = useState<DeskSlot[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!packs.ready || loaded) return
    let live = true
    migrateLegacySave(today)
    loadAll(today).then(
      (s) => live && setLoaded(s),
      (e) => {
        console.warn("Couldn't load saves:", e)
        if (live) setFailed(true)
      },
    )
    return () => {
      live = false
    }
  }, [packs.ready, loaded, today, attempt])
  const status = failed
    ? {
        error: 'saves',
        retry: () => {
          setFailed(false)
          setAttempt((n) => n + 1)
        },
      }
    : packs
  // Once open, stay open: later months load in the background (see Game).
  return (
    <>
      <UpdatePrompt />
      {loaded ? <Game initial={loaded} /> : <Opening what="your campaigns" status={status} />}
    </>
  )
}
