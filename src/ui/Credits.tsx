import type { Credit } from '@questender/engine/types'

const ROLE = { writer: 'Written by', artist: 'Art by' } as const

/** Names joined as a person would say them: "A", "A and B", "A, B and C". */
const names = (list: Credit[]) => {
  const n = list.map((c) => c.name)
  return n.length <= 1 ? (n[0] ?? '') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`
}

/**
 * "Written by …" and "Art by …", one line each, writers first. Each name keeps
 * its maker's account (data-user) for finding everything by one person later.
 */
export function Credits({ credits, className = 'credits' }: { credits?: Credit[]; className?: string }) {
  if (!credits?.length) return null
  return (
    <p className={className}>
      {(['writer', 'artist'] as const).map((role) => {
        const list = credits.filter((c) => c.role === role)
        if (!list.length) return null
        return (
          <span key={role} className="credit-line">
            {ROLE[role]} <span className="credit-names">{names(list)}</span>
          </span>
        )
      })}
    </p>
  )
}
