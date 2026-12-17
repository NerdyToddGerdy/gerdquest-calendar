// Wax seal drawings as SVG markup, shared by the day page, the calendar, Keepsakes
// and the share card (which draws them onto a canvas). STUB: the seals agent fills this in.

export type SealKind = 'sealed' | 'late' | 'gold'

export interface SealOptions {
  kind: SealKind
  /** Wax colour for a campaign seal (a CSS colour; resolved hex for the canvas). */
  color?: string
  /** Gold seal design id (see engine/rank sealDesigns()). */
  design?: string
  /** Pixel size of the square. */
  size: number
  /** The simplified drawing that reads at 24–32 px (calendar grid, share card). */
  simple?: boolean
}

/** A complete <svg> element as a string. */
export function sealSvg(o: SealOptions): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${o.size}" height="${o.size}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28" fill="${o.kind === 'gold' ? '#d4a017' : o.kind === 'late' ? '#b9b6b0' : (o.color ?? '#a33')}"/></svg>`
}
