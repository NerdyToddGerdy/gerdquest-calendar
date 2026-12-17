// One rank unlock as a row: a preview, its name and rank, and an Equip button
// where it can be worn. Shared by Keepsakes, the rank-up reveal and the welcome.
import type { ReactNode } from 'react'
import type { RankUnlock } from '@questender/engine/rank'
import { DESK_STYLES } from '@questender/engine/rewards'
import { DEFAULT_AVATAR, DEFAULT_BORDER } from '@questender/engine/tokens'
import { useRank } from '../../rank/RankContext'
import { Token } from '../Token'
import type { Wearer } from './rankHelpers'
import { sealSvg } from './sealArt'
import './rank-avatar.css'

const lookOf = (id: string) => DESK_STYLES.find((s) => s.id === id)

function Preview({ u, w }: { u: RankUnlock; w: Wearer }) {
  const rank = useRank()
  const token = w.token ?? { avatar: DEFAULT_AVATAR, border: DEFAULT_BORDER }
  switch (u.kind) {
    case 'sealDesign':
      return <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: sealSvg({ kind: 'gold', design: u.id, size: 38 }) }} />
    case 'frame':
      return <Token avatar={token.avatar} border={token.border} frame={u.id} size={40} />
    case 'token':
      return <Token avatar={u.id} border={token.border} size={40} />
    case 'border':
      return <Token avatar={token.avatar} border={u.id} frame={rank?.record.frame} size={40} />
    case 'look':
      return <span className="chip" aria-hidden="true" style={{ background: lookOf(u.id)?.tint ?? 'var(--panel-2)' }} />
    default:
      return null
  }
}

/** The Equip button for an earned unlock, or null when it isn't something you wear (or this screen can't change it). */
export function EquipButton({ u, w }: { u: RankUnlock; w: Wearer }) {
  const rank = useRank()
  if (!rank) return null
  const btn = (on: boolean, run: () => void, label = 'Equip') => (
    <button aria-pressed={on} aria-label={`${on ? 'Equipped' : label}: ${u.name}`} onClick={run}>
      {on ? 'Equipped' : label}
    </button>
  )
  switch (u.kind) {
    case 'sealDesign':
      return btn(rank.record.goldSealDesign === u.id, () => rank.setGoldSealDesign(u.id))
    case 'frame':
      return btn(rank.record.frame === u.id, () => rank.setFrame(u.id))
    case 'token':
      return w.onToken && w.token ? btn(w.token.avatar === u.id, () => w.onToken!({ avatar: u.id, border: w.token!.border })) : null
    case 'border':
      return w.onToken && w.token ? btn(w.token.border === u.id, () => w.onToken!({ avatar: w.token!.avatar, border: u.id })) : null
    case 'look': {
      const cat = lookOf(u.id)?.category
      return w.onLook && cat ? btn(w.lookChoice?.[cat] === u.id, () => w.onLook!(cat, u.id)) : null
    }
    default:
      return null
  }
}

const KIND_LABEL: Record<RankUnlock['kind'], string> = {
  title: 'Title',
  sealDesign: 'Gold seal design',
  border: 'Rim',
  frame: 'Token frame',
  token: 'Token',
  look: 'Page paper',
  sticker: 'Share card sticker',
}

/** A row for one unlock: earned (with Equip) or locked ("??? Reach rank N."). */
export function UnlockRow({ u, earned, w }: { u: RankUnlock; earned: boolean; w: Wearer }): ReactNode {
  if (!earned)
    return (
      <li className="unlock locked">
        <span className="unlock-art">
          <span className="token-q" aria-label="Not yet earned">
            ???
          </span>
        </span>
        <span className="unlock-text">
          <small>Reach rank {u.rank}.</small>
        </span>
      </li>
    )
  return (
    <li className="unlock earned">
      <span className="unlock-art">
        <Preview u={u} w={w} />
      </span>
      <span className="unlock-text">
        <strong>{u.name}</strong>
        <small>
          {KIND_LABEL[u.kind]}, rank {u.rank}
        </small>
      </span>
      <EquipButton u={u} w={w} />
    </li>
  )
}
