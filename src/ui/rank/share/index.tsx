// The share card editor, loaded only when opened (its own chunk).
import { lazy, Suspense } from 'react'
import { useRank } from '../../../rank/RankContext'

const ShareEditor = lazy(() => import('./ShareEditor').then((m) => ({ default: m.ShareEditor })))

export function ShareCardHost() {
  const rank = useRank()
  if (!rank?.shareOpen) return null
  return (
    <Suspense fallback={null}>
      <ShareEditor />
    </Suspense>
  )
}
