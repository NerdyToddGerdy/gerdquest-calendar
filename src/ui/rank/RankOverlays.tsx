// Rank screens laid over the desk: the back-levelling welcome, the rank-up
// reveal (one at a time, never over the welcome) and the share card editor.
// Equipping a token, rim or paper changes Progress, which App owns: pass
// `wearer` (token, lookChoice, onToken, onLook) to let these screens do it.
import { welcomeOwed } from '@questender/engine/rank'
import { useRank } from '../../rank/RankContext'
import { lazy, Suspense } from 'react'
import type { RankUpEvent } from './RankReveal'
import { ShareCardHost } from './share'
import type { Wearer } from './rankHelpers'

// Shown rarely: loaded when needed, outside the desk's first download.
const RankReveal = lazy(() => import('./RankReveal').then((m) => ({ default: m.RankReveal })))
const RankWelcome = lazy(() => import('./RankWelcome').then((m) => ({ default: m.RankWelcome })))

export function RankOverlays({ wearer = {} }: { wearer?: Wearer }) {
  const rank = useRank()
  if (!rank) return null
  const up = rank.events.find((e): e is RankUpEvent => e.kind === 'rankUp')
  return (
    <>
      <Suspense fallback={null}>{welcomeOwed(rank.record) ? <RankWelcome wearer={wearer} /> : up ? <RankReveal key={up.id} event={up} wearer={wearer} /> : null}</Suspense>
      {rank.shareOpen && <ShareCardHost />}
    </>
  )
}
