// The Rank section of Keepsakes: where the avatar stands and every unlock by
// rank. Earned ones can be worn; the rest read "??? Reach rank N."
import { titleFor } from '@questender/engine/rank'
import { useRank } from '../../rank/RankContext'
import { CLASSIC_SEAL, listedUnlocks, type Wearer } from './rankHelpers'
import { UnlockRow } from './Unlocks'
import './rank-avatar.css'

export function RankKeepsakes({ wearer }: { wearer: Wearer }) {
  const rank = useRank()
  if (!rank) return null
  const { record, status } = rank
  const earned = new Set(record.high.unlocks)
  const left = Math.max(1, Math.ceil(status.next - status.xp))
  return (
    <section className="settings-section rank-keepsakes" aria-label="Rank">
      <h3>Rank</h3>
      <div className="rank-head">
        <strong>
          Rank {status.rank} {titleFor(status.rank)}
        </strong>
        <progress max={100} value={Math.round(status.progress * 100)} aria-label={`Progress to rank ${status.rank + 1}`} />
        <small className="muted">
          {left} XP to rank {status.rank + 1}
        </small>
      </div>
      <p className="muted small">Finishing pages earns XP, on any day. Rank keepsakes are earned by playing and never sold.</p>
      <ul className="unlock-list">
        <UnlockRow u={CLASSIC_SEAL} earned w={wearer} />
        {record.frame !== null && (
          <li className="unlock earned">
            <span className="unlock-text">
              <strong>No frame</strong>
            </span>
            <button onClick={() => rank.setFrame(null)}>Remove frame</button>
          </li>
        )}
        {listedUnlocks().map((u) => (
          <UnlockRow key={u.id} u={u} earned={earned.has(u.id)} w={wearer} />
        ))}
      </ul>
    </section>
  )
}
