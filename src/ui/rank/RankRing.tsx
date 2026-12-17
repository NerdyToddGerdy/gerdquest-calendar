// The player's token with its rank: a thin ring that fills toward the next
// rank and a small rank number on it. Frames (earned metal rings) draw inside Token.
import type { RankStatus } from '@questender/engine/rank'
import { Token } from '../Token'
import './rank-avatar.css'

interface Props {
  avatar: string
  border: string
  frame: string | null
  status: RankStatus
  /** Pixel size of the whole thing; the token sits inside the ring. */
  size: number
}

/** A token wrapped in its XP ring, with the rank number badge. The label belongs to whatever holds it. */
export function RankedToken({ avatar, border, frame, status, size }: Props) {
  const inner = Math.round(size * 0.84)
  return (
    <span className="ranked-token" style={{ width: size, height: size }}>
      <svg className="rank-ring" viewBox="0 0 40 40" width={size} height={size} aria-hidden="true" focusable="false">
        <circle className="rank-ring-track" cx="20" cy="20" r="18.4" pathLength={100} />
        <circle className="rank-ring-fill" cx="20" cy="20" r="18.4" pathLength={100} strokeDasharray={`${(status.progress * 100).toFixed(1)} 100`} transform="rotate(-90 20 20)" data-progress={status.progress.toFixed(3)} />
      </svg>
      <Token avatar={avatar} border={border} frame={frame} size={inner} />
      <span className="rank-badge" aria-hidden="true">
        {status.rank}
      </span>
    </span>
  )
}
