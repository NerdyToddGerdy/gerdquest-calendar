import { useState } from 'react'
import type { SlotConflict, SlotSide } from '../cloud/sync'
import { Modal } from './Modal'
import './TwoCopies.css'

const where = (s: SlotSide) => (s.finished ? 'Finished' : s.dayIndex === null ? 'Page unknown' : `Page ${s.dayIndex + 1}`)
const savedAt = (ms: number) => new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function Copy({ label, side, further }: { label: string; side: SlotSide; further: boolean }) {
  return (
    <div className={`two-copies-copy ${further ? 'further' : ''}`}>
      <h3>{label}</h3>
      <p className="two-copies-where">
        {where(side)}
        {further && <span className="two-copies-badge">Further along</span>}
      </p>
      <p className="muted small">
        Last saved {savedAt(side.updated)}
        {side.heroName ? ` · ${side.heroName}` : ''}
      </p>
    </div>
  )
}

/**
 * Two different copies of one campaign, this device's and the account's (#2):
 * the player chooses which to keep, never the later save by itself. Until
 * then sync leaves both as they are; "Decide later" asks again next time.
 */
export function TwoCopies({ conflict, title, onChoose, onLater }: { conflict: SlotConflict; title: string; onChoose: (keep: 'mine' | 'theirs') => Promise<unknown> | undefined; onLater: () => void }) {
  const [busy, setBusy] = useState(false)
  const choose = (keep: 'mine' | 'theirs') => async () => {
    setBusy(true)
    try {
      await onChoose(keep)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Modal label={`Two versions of ${title}`} onClose={onLater} className="code-dialog two-copies">
      <p>
        This campaign is different on this device and in your account. Choose the one to keep; it replaces the other, everywhere you play.
      </p>
      <div className="two-copies-pair">
        <Copy label="This device" side={conflict.mine} further={conflict.further === 'mine'} />
        <Copy label="Your account" side={conflict.theirs} further={conflict.further === 'theirs'} />
      </div>
      <div className="two-copies-actions">
        <button className={conflict.further !== 'theirs' ? 'primary' : ''} disabled={busy} onClick={choose('mine')}>
          Keep this device’s
        </button>
        <button className={conflict.further === 'theirs' ? 'primary' : ''} disabled={busy} onClick={choose('theirs')}>
          Keep your account’s
        </button>
      </div>
      <button className="linkish small" disabled={busy} onClick={onLater}>
        Decide later
      </button>
    </Modal>
  )
}
