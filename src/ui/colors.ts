import { listCatalog } from '@questender/engine/campaign'

/**
 * Each campaign owns a colour, from its catalog entry (`theme.color`, with a
 * light and a dark value). The bundled campaigns also define it as a CSS
 * variable in App.css (--camp-<id>), which wins; a test keeps the two in step.
 * A second run of the same campaign on the desk gets a lighter variant so the
 * two can still be told apart.
 */
interface SlotLike {
  id: string
  state: { campaignId: string }
}

/** The base colour for a campaign: its CSS variable, falling back to its data colour, else the accent. */
export function campaignBaseColor(cid: string): string {
  const c = listCatalog().find((e) => e.id === cid)?.theme?.color
  return c ? `var(--camp-${cid}, light-dark(${c.light}, ${c.dark}))` : 'var(--accent)'
}

export function campColor(slots: SlotLike[], slot: SlotLike): string {
  const cid = slot.state.campaignId
  const base = campaignBaseColor(cid)
  const run = slots.filter((s) => s.state.campaignId === cid).indexOf(slot)
  if (run <= 0) return base
  // Later runs: a lighter wash of the same hue, a bit lighter each time.
  return `color-mix(in srgb, ${base} ${Math.max(35, 62 - (run - 1) * 14)}%, var(--camp-wash))`
}
