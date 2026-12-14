import type { StudioPerson } from '@gerdquest/api-types/account'
import type { DraftSummary, StudioGroup } from '@gerdquest/api-types/studio'

// The Admin tab's people table (ADR 0012): the identity service's studio
// people joined with the studio's drafts.

/** A row of the people table: an account with studio access, or one that made drafts here and has none now. */
export interface PersonRow {
  key: string
  sub?: string
  email: string
  levels: StudioGroup[]
  enabled: boolean
  drafts: DraftSummary[]
}

/** Join the identity service's people with the studio's drafts (by account id, or by email for an ex-creator). */
export function peopleRows(people: StudioPerson[], drafts: DraftSummary[]): PersonRow[] {
  const owned = drafts.filter((d) => !d.builtIn && !d.shared && d.owner)
  const rows: PersonRow[] = people.map((p) => ({ key: p.sub, sub: p.sub, email: p.email, levels: p.levels, enabled: p.enabled, drafts: owned.filter((d) => d.owner === p.sub) }))
  const known = new Set(people.map((p) => p.sub))
  const former = new Map<string, PersonRow>()
  for (const d of owned) {
    if (known.has(d.owner!)) continue
    const row = former.get(d.owner!) ?? { key: d.owner!, sub: d.owner, email: d.ownerEmail ?? 'unknown account', levels: [], enabled: true, drafts: [] }
    row.drafts.push(d)
    former.set(d.owner!, row)
  }
  return [...rows, ...former.values()]
}

