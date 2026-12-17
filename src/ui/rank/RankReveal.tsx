// The rank-up screen: the highest rank just reached, its title and what it unlocked.
import { titleFor } from '@questender/engine/rank'
import { useRank, type RankEvent } from '../../rank/RankContext'
import { Modal } from '../Modal'
import { unlocksOfRanks, type Wearer } from './rankHelpers'
import { UnlockRow } from './Unlocks'
import './rank-avatar.css'

export type RankUpEvent = Extract<RankEvent, { kind: 'rankUp' }>

export function RankReveal({ event, wearer }: { event: RankUpEvent; wearer: Wearer }) {
  const rank = useRank()
  if (!rank) return null
  const top = Math.max(...event.ranks)
  const unlocks = unlocksOfRanks(event.ranks)
  return (
    <Modal label={`Rank ${top}`} className="rank-reveal" onClose={() => rank.dismiss(event.id)}>
      <p className="rank-big" aria-hidden="true">
        {top}
      </p>
      <p>
        You are now a <strong>{titleFor(top)}</strong>.
      </p>
      {unlocks.length > 0 && (
        <>
          <h3>New keepsakes</h3>
          <ul className="unlock-list">
            {unlocks.map((u) => (
              <UnlockRow key={u.id} u={u} earned w={wearer} />
            ))}
          </ul>
          {unlocks.some((u) => (u.kind === 'token' || u.kind === 'border' || u.kind === 'look') && !(wearer.onToken && wearer.onLook)) && (
            <p className="muted small">Find tokens, rims and paper in Keepsakes.</p>
          )}
        </>
      )}
      <div className="row">
        <button className="primary" data-autofocus onClick={() => rank.dismiss(event.id)}>
          Continue
        </button>
      </div>
    </Modal>
  )
}
