// Holiday pause controls: the account-wide pause (Settings) and a single
// campaign's pause (its More menu). The engine owns the rules (starts at the next
// midnight, never retroactive, at most maxPauseDays); the picker just keeps to them.
import { useState } from 'react'
import { formatShort, type ISODate } from '@questender/engine/calendar'
import { type Pause } from '@questender/engine/rank'
import { useRank, type RankApi } from '../../rank/RankContext'
import { pauseBounds, requestPause, slotPauseFor } from './pauseRules'
import './rank-pause.css'

interface FormProps {
  today: ISODate
  /** The running or planned pause, if any. */
  current: Pause | null
  /** Slot pauses say "this campaign". */
  scope: 'account' | 'campaign'
  onPause: (until: ISODate) => string | null
  onEnd: () => void
  /** For tests: show this error before anything is tried. */
  initialError?: string | null
}

export function PauseForm({ today, current, scope, onPause, onEnd, initialError = null }: FormProps) {
  const { min, max } = pauseBounds(today)
  const [until, setUntil] = useState<ISODate>('')
  const [error, setError] = useState<string | null>(initialError)
  const what = scope === 'account' ? 'Pause' : 'Pause this campaign'
  const running = current !== null && current.from <= today

  return (
    <div className="pause-form">
      {current ? (
        <div className="row pause-current">
          <span className="small">
            {running ? `Paused until ${formatShort(current.until)}` : `Pause planned from ${formatShort(current.from)} until ${formatShort(current.until)}`}
          </span>
          <button
            type="button"
            onClick={() => {
              setError(null)
              onEnd()
            }}
          >
            {scope === 'account' ? 'End pause' : 'Resume'}
          </button>
        </div>
      ) : (
        <form
          className="row pause-pick"
          onSubmit={(e) => {
            e.preventDefault()
            setError(onPause(until))
          }}
        >
          <label className="small">
            {what} until{' '}
            <input type="date" value={until} min={min} max={max} onChange={(e) => setUntil(e.target.value)} />
          </label>
          <button type="submit">{what}</button>
        </form>
      )}
      {error && (
        <p className="pause-error small" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

/** Account-wide pause for Settings. */
export function PauseSection() {
  const rank = useRank()
  if (!rank) return null
  return (
    <section className="settings-section" aria-label="Holiday pause">
      <h3>Holiday pause</h3>
      <p className="muted small">Your seal run waits for you. Pages stay open; they’ll just show as behind.</p>
      <PauseForm
        today={rank.today}
        current={currentOf(rank)}
        scope="account"
        onPause={(until) => requestPause(rank, until)}
        onEnd={rank.endPause}
      />
    </section>
  )
}

function currentOf(rank: RankApi): Pause | null {
  return rank.record.pauses.find((p) => p.until >= rank.today) ?? null
}

/** One campaign's pause, shown from its More menu. */
export function SlotPauseControls({ slot, onDone }: { slot: string; onDone?: () => void }) {
  const rank = useRank()
  if (!rank) return null
  return (
    <div className="pause-slot" aria-label="Pause this campaign">
      <PauseForm
        today={rank.today}
        current={slotPauseFor(rank, slot)}
        scope="campaign"
        onPause={(until) => {
          const err = requestPause(rank, until, slot)
          if (!err) onDone?.()
          return err
        }}
        onEnd={() => {
          rank.endSlotPause(slot)
          onDone?.()
        }}
      />
    </div>
  )
}

/** "Paused until Jan 12" while the account pause is running; nothing otherwise. */
export function PauseNote() {
  const rank = useRank()
  const p = rank && currentOf(rank)
  if (!rank || !p || p.from > rank.today) return null
  return <span className="pause-note small muted">Paused until {formatShort(p.until)}</span>
}
