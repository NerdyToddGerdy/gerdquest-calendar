// The stickers a player can put on the card, and their drawings (64x64 boxes).
import { listCatalog } from '@questender/engine/campaign'
import { heroDef } from '@questender/engine/content'
import { DEFAULT_BORDER, cosmeticDef } from '@questender/engine/tokens'
import type { Progress } from '@questender/engine/progress'
import { DEFAULT_SEAL_DESIGN, RANK_UNLOCKS, sealDesigns, stickersEarned, type RankRecord } from '@questender/engine/rank'
import { sealSvg } from '../sealArt'

export interface StickerDef {
  id: string
  name: string
}

const unlockName = (id: string) => RANK_UNLOCKS.find((u) => u.id === id)?.name
const titleOf = (cid: string) => listCatalog().find((e) => e.id === cid)?.title ?? 'a campaign'

function heroName(id: string): string {
  try {
    return heroDef(id).name
  } catch {
    return id
  }
}

export function stickerName(id: string): string {
  if (id.startsWith('avatar:')) return `${cosmeticDef(id.slice(7))?.name ?? heroName(id.slice(7))} token`
  if (id.startsWith('seal:')) return sealDesigns().find((d) => d.id === id.slice(5))?.name ?? 'Seal'
  if (id === 'sticker-final-page') return 'Final page sticker'
  if (id === 'sticker-gold-week') return 'Gold seal week sticker'
  if (id === 'sticker-full-week') return 'Full week sticker'
  if (id.startsWith('sticker-finish-')) return `Finished ${titleOf(id.slice(15))} sticker`
  return unlockName(id) ?? 'Sticker'
}

/** Everything the player has earned that can be a sticker. Play only: nothing here is for sale or tradeable. */
export function ownedStickers(record: RankRecord, progress: Progress): StickerDef[] {
  const ids = [...stickersEarned(record, progress.finished ?? [])]
  const avatars = new Set([...progress.avatars.map((a) => a.id), ...progress.borders.map((b) => b.id)])
  for (const id of avatars) if (id !== DEFAULT_BORDER && (cosmeticDef(id)?.category === 'avatar' || progress.avatars.some((a) => a.id === id))) ids.push(`avatar:${id}`)
  for (const d of sealDesigns()) if (d.id === DEFAULT_SEAL_DESIGN || record.high.unlocks.includes(d.id)) ids.push(`seal:${d.id}`)
  return [...new Set(ids)].map((id) => ({ id, name: stickerName(id) }))
}

const GLYPHS: Record<string, string> = {
  'sticker-wax-drip': '<path d="M32 12 C44 28 48 36 48 42 a16 16 0 0 1 -32 0 C16 36 20 28 32 12 Z"/>',
  'sticker-inkpot': '<path d="M20 28 h24 v22 a6 6 0 0 1 -6 6 h-12 a6 6 0 0 1 -6 -6 Z M26 28 v-6 h12 v6"/>',
  'sticker-quill': '<path d="M46 12 C28 16 18 30 16 52 C34 50 46 40 46 12 Z M16 52 L30 36"/>',
  'sticker-crescent': '<path d="M42 14 a20 20 0 1 0 8 30 a16 16 0 0 1 -8 -30 Z"/>',
  'sticker-compass-rose': '<path d="M32 10 L38 32 L32 54 L26 32 Z M10 32 L32 26 L54 32 L32 38 Z"/>',
  'sticker-key': '<circle cx="22" cy="24" r="9"/><path d="M29 31 L52 54 M42 44 l6 -6 M48 50 l6 -6"/>',
  'sticker-hourglass': '<path d="M18 12 h28 M18 52 h28 M20 12 c0 14 24 14 24 40 M44 12 c0 14 -24 14 -24 40"/>',
  'sticker-lighthouse': '<path d="M26 54 L29 22 h6 L38 54 Z M27 22 h10 l-5 -8 Z M14 20 l10 3 M50 20 l-10 3"/>',
  'sticker-candle': '<path d="M24 28 h16 v24 h-16 Z M32 12 c6 6 4 11 0 12 c-4 -1 -6 -6 0 -12 Z"/>',
  'sticker-comet': '<circle cx="44" cy="20" r="7"/><path d="M38 26 L12 52 M40 30 L22 52 M34 24 L14 40"/>',
  'sticker-owl': '<path d="M18 50 V24 a14 14 0 0 1 28 0 V50 Z"/><circle cx="26" cy="28" r="4"/><circle cx="38" cy="28" r="4"/><path d="M30 34 l2 4 l2 -4"/>',
  'sticker-sundial': '<circle cx="32" cy="32" r="20"/><path d="M32 32 L32 16 M32 32 L44 38"/>',
  'sticker-ship': '<path d="M12 40 h40 l-6 12 h-28 Z M32 10 v30 M32 12 L48 36 H32 M30 18 L18 36 h12"/>',
  'sticker-scroll': '<path d="M18 16 h28 v34 a6 6 0 0 1 -6 6 h-22 a6 6 0 0 0 6 -6 Z M24 26 h16 M24 34 h16 M24 42 h10"/>',
  'sticker-final-page': '<path d="M16 12 h24 l8 8 v32 h-32 Z M40 12 v8 h8 M24 32 l6 6 l12 -14"/>',
  'sticker-gold-week': '<circle cx="32" cy="32" r="20"/><path d="M32 18 l4 10 l10 1 l-8 7 l3 10 l-9 -6 l-9 6 l3 -10 l-8 -7 l10 -1 Z"/>',
  'sticker-full-week': '<rect x="12" y="16" width="40" height="36" rx="4"/><path d="M12 26 h40 M20 12 v8 M44 12 v8 M20 34 h6 M30 34 h6 M40 34 h6 M20 43 h6 M30 43 h6 M40 43 h6"/>',
}

function medallion(inner: string, tone = '#9b5a1a'): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#fbf6ea" stroke="${tone}" stroke-width="3"/><g transform="translate(8 8) scale(.75)" fill="none" stroke="${tone}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`
}

/**
 * The drawing for a sticker id as a complete <svg> string. Token stickers come
 * from `token(avatarId)`: the editor draws them off-screen and passes their markup.
 */
export function stickerSvg(id: string, token: (avatarId: string) => string | undefined): string {
  if (id.startsWith('avatar:')) return token(id.slice(7)) ?? medallion('<circle cx="32" cy="32" r="14"/>')
  if (id.startsWith('seal:')) return sealSvg({ kind: 'gold', design: id.slice(5), size: 64, simple: true })
  if (id.startsWith('sticker-finish-')) return medallion('<path d="M14 50 L14 14 L50 14 L50 50 Z M14 50 L32 34 L50 50 M24 24 h4"/>', '#2f6f5e')
  return medallion(GLYPHS[id] ?? '<circle cx="32" cy="32" r="14"/>')
}
