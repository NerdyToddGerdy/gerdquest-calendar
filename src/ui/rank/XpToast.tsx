import { useEffect, useRef, useState } from 'react'
import { useRank } from '../../rank/RankContext'
import { xpText } from './xpText'
import './rank-seals.css'

const SHOW_MS = 6000

/** What this run just earned, in a polite live region next to its seal. Each event is dismissed once shown. */
export function XpToast({ slotId }: { slotId?: string }) {
  const rank = useRank()
  const [shown, setShown] = useState<{ id: string; text: string }[]>([])
  const seen = useRef(new Set<string>())
  const events = rank?.events
  const dismiss = rank?.dismiss
  useEffect(() => {
    if (!events || !dismiss) return
    const fresh = events.filter((e) => !seen.current.has(e.id) && (e.kind === 'gold' || (e.kind === 'page' && e.slot === slotId)))
    if (!fresh.length) return
    const items = fresh.flatMap((e) => {
      seen.current.add(e.id)
      const text = xpText(e)
      return text ? [{ id: e.id, text }] : []
    })
    setShown((s) => [...s, ...items])
    for (const e of fresh) dismiss(e.id)
    setTimeout(() => setShown((s) => s.filter((x) => !items.some((i) => i.id === x.id))), SHOW_MS)
  }, [events, dismiss, slotId])
  return (
    <output className="xp-toast" aria-live="polite">
      {shown.map((s) => (
        <p key={s.id}>{s.text}</p>
      ))}
    </output>
  )
}
