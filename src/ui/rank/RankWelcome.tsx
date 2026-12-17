// Shown once to players whose past pages were counted when Rank arrived.
import { useEffect } from 'react'
import { RANK_UNLOCKS, titleFor } from '@questender/engine/rank'
import { useRank } from '../../rank/RankContext'
import { Modal } from '../Modal'
import { listedUnlocks, type Wearer } from './rankHelpers'
import { UnlockRow } from './Unlocks'
import './rank-avatar.css'

export function RankWelcome({ wearer }: { wearer: Wearer }) {
  const rank = useRank()
  // Rank-up reveals for the same pages would only repeat this screen.
  const stale = rank?.events.filter((e) => e.kind === 'rankUp') ?? []
  useEffect(() => {
    for (const e of stale) rank?.dismiss(e.id)
  })
  if (!rank) return null
  const { status, record } = rank
  const have = new Set(record.high.unlocks)
  const got = listedUnlocks().filter((u) => have.has(u.id) && u.kind !== 'title' && u.kind !== 'sticker')
  const extras = RANK_UNLOCKS.filter((u) => have.has(u.id) && (u.kind === 'title' || u.kind === 'sticker')).length
  return (
    <Modal label="Welcome to Rank" className="rank-reveal" onClose={rank.markWelcomed}>
      <p className="rank-big" aria-hidden="true">
        {status.rank}
      </p>
      <p>
        You are rank {status.rank}, a <strong>{titleFor(status.rank)}</strong>. Every page you have already finished counted toward it.
      </p>
      {got.length > 0 && (
        <>
          <h3>What you have earned</h3>
          <ul className="unlock-list">
            {got.map((u) => (
              <UnlockRow key={u.id} u={u} earned w={wearer} />
            ))}
          </ul>
        </>
      )}
      {extras > 0 && <p className="muted small">Plus {extras} titles and stickers, ready for your share card.</p>}
      <div className="row">
        <button className="primary" data-autofocus onClick={rank.markWelcomed}>
          Start playing
        </button>
      </div>
    </Modal>
  )
}
