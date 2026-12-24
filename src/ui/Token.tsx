import { useId } from 'react'
import { nearCosmetic, splitLocked } from './lockedNear'
import { MoreToFind } from './MoreToFind'
import { heroDef } from '@questender/engine/content'
import {
  DEFAULT_AVATAR,
  DEFAULT_BORDER,
  DESK_TOKEN_ART,
  cosmetics,
  emblemArt,
  rimLook,
  tokenRewards,
  type TokenCosmetic,
} from '@questender/engine/tokens'
import type { EmblemArt, RimMotif } from '@questender/engine/types'
import type { Progress } from '@questender/engine/progress'
import { PORTRAIT_IMAGES } from './portraits/art'
import { PortraitArt } from './portraits/draw'
import { PORTRAITS } from './portraits/specs'
import { BOX } from './portraits/spec'
import { useRank } from '../rank/RankContext'
import { avatarName, borderName, tokenLabel } from './tokenNames'

/** How a rim is drawn (each campaign's rims are data on its catalog entry; see engine/tokens.ts). */
const PLAIN = rimLook(DEFAULT_BORDER)!

/** The head-and-shoulders crop of a 120x140 portrait box. */
const CROP = '34 18 52 52'

function colourOf(heroId: string): string {
  try {
    return heroDef(heroId).color
  } catch {
    return '#8796a3'
  }
}

/** The shared library of emblem drawings; a campaign's data picks one by name. */
function Emblem({ art }: { art: EmblemArt }) {
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 3.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  switch (art) {
    case 'lighthouse':
      return (
        <g {...s}>
          <path d="M42 74 L46 40 H54 L58 74 Z" />
          <path d="M44 40 H56 L50 30 Z" />
          <path d="M30 33 L40 36 M70 33 L60 36 M32 24 L42 31 M68 24 L58 31" />
        </g>
      )
    case 'waystone':
      return (
        <g {...s}>
          <path d="M50 24 V76 M28 37 L72 63 M28 63 L72 37" />
          <path d="M43 28 L50 34 L57 28 M43 72 L50 66 L57 72" />
        </g>
      )
    case 'ringed-planet':
      return (
        <g {...s}>
          <circle cx="50" cy="50" r="13" />
          <ellipse cx="50" cy="50" rx="28" ry="8" transform="rotate(-20 50 50)" />
        </g>
      )
    case 'compass-star':
      return (
        <g {...s}>
          <path d="M50 24 L56 44 L76 50 L56 56 L50 76 L44 56 L24 50 L44 44 Z" />
        </g>
      )
    case 'compass':
      // A ring with a needle through it.
      return (
        <g {...s}>
          <circle cx="50" cy="50" r="24" />
          <path d="M50 30 L56 50 L50 70 L44 50 Z" />
          <path d="M50 22 V28 M50 72 V78 M22 50 H28 M72 50 H78" />
        </g>
      )
    case 'lantern':
      // A hooded lantern on a ring, with its flame lit.
      return (
        <g {...s}>
          <path d="M44 24 C44 18 56 18 56 24" />
          <path d="M40 30 H60 L63 36 H37 Z" />
          <path d="M38 36 V62 H62 V36 M38 62 L35 68 H65 L62 62" />
          <path d="M50 42 C45 48 46 54 50 56 C54 54 55 48 50 42 Z" />
        </g>
      )
    case 'open-hand':
      // Four fingers and a thumb, spread.
      return (
        <g {...s}>
          <path d="M38 72 C32 64 30 58 30 52 V40 M42 54 V28 M50 54 V24 M58 54 V28 M66 56 V38" />
          <path d="M38 72 H62 C68 66 70 60 70 54 M30 52 C26 48 24 46 22 48" />
        </g>
      )
    case 'star-tree':
      // A star on top of a little tree.
      return (
        <g {...s}>
          <path d="M50 22 L53 30 L61 30 L55 35 L57 43 L50 38 L43 43 L45 35 L39 30 L47 30 Z" />
          <path d="M50 44 L36 60 H44 L32 74 H68 L56 60 H64 Z" />
        </g>
      )
    case 'thirteen-bell':
      // A bell with a clock face on it.
      return (
        <g {...s}>
          <path d="M50 22 C38 22 34 34 34 48 C34 58 30 64 26 68 H74 C70 64 66 58 66 48 C66 34 62 22 50 22 Z" />
          <circle cx="50" cy="46" r="9" />
          <path d="M50 46 V40 M50 46 L54 48" />
          <circle cx="50" cy="74" r="4" />
        </g>
      )
    case 'thaw-bell':
      // A small bell with a drop of meltwater under it.
      return (
        <g {...s}>
          <path d="M50 20 C40 20 36 30 36 42 C36 52 32 58 28 62 H72 C68 58 64 52 64 42 C64 30 60 20 50 20 Z" />
          <path d="M50 20 V14" />
          <path d="M50 70 C46 76 46 80 50 82 C54 80 54 76 50 70 Z" />
        </g>
      )
    case 'corked-jar':
      // A round-shouldered jar with a big cork and a curl of wind escaping.
      return (
        <g {...s}>
          <path d="M40 32 H60 V38 C70 42 74 52 74 62 C74 74 64 80 50 80 C36 80 26 74 26 62 C26 52 30 42 40 38 Z" />
          <rect x="38" y="22" width="24" height="10" rx="3" />
          <path d="M64 24 C72 18 80 22 76 28 C73 32 68 28 72 26" />
          <path d="M36 56 H64" />
        </g>
      )
    default:
      // 'leaf', and the fallback for any other name.
      return (
        <g {...s}>
          <path d="M30 70 C28 40 50 24 72 28 C74 52 56 72 30 70 Z" />
          <path d="M30 70 L56 44" />
        </g>
      )
  }
}

function Motifs({ motif, color }: { motif: RimMotif; color: string }) {
  const n = 12
  return (
    <g fill={color} stroke={color} strokeWidth="1" strokeLinecap="round">
      {Array.from({ length: n }, (_, i) => {
        const angle = (360 / n) * i
        const at = `rotate(${angle} 50 50) translate(50 6.5)`
        switch (motif) {
          case 'stars':
            return <path key={i} transform={at} d="M0 -2.6 L0.8 -0.8 L2.6 0 L0.8 0.8 L0 2.6 L-0.8 0.8 L-2.6 0 L-0.8 -0.8 Z" stroke="none" />
          case 'snow':
            return <path key={i} transform={at} d="M0 -2.4 V2.4 M-2.1 -1.2 L2.1 1.2 M-2.1 1.2 L2.1 -1.2" fill="none" strokeWidth="0.9" />
          case 'leaf':
            return <ellipse key={i} transform={`${at} rotate(${i % 2 ? 40 : -40})`} rx="1.1" ry="2.6" stroke="none" />
          case 'waves':
            return <path key={i} transform={at} d="M-2.6 0.6 Q-1.3 -1.6 0 0.6 T2.6 0.6" fill="none" strokeWidth="1" />
          case 'dash':
            return <path key={i} transform={at} d="M0 -2.4 V2.4" fill="none" strokeWidth="1.5" />
          case 'ticks':
            return <path key={i} transform={at} d="M-1.6 -2 L1.6 2" fill="none" strokeWidth="1.1" />
          case 'diamond':
            return <path key={i} transform={at} d="M0 -2.4 L1.8 0 L0 2.4 L-1.8 0 Z" stroke="none" />
          case 'pearl':
            return <circle key={i} transform={at} r={i % 2 ? 1.1 : 1.9} stroke="none" />
          default:
            return <circle key={i} transform={at} r="1.3" stroke="none" />
        }
      })}
    </g>
  )
}

interface TokenProps {
  avatar: string
  border: string
  /** Pixel size (the token is round). */
  size?: number
  /** Accessible name; omit to hide the token from assistive tech (when a label sits beside it). */
  label?: string
  className?: string
  /** A rank frame id (frame-bronze, frame-silver, frame-gold): a metal ring around the rim. */
  frame?: string | null
}

/** Metal colours of the rank frames: light edge, dark edge. */
const FRAMES: Record<string, [string, string, string]> = {
  'frame-bronze': ['#f0b27a', '#9a5a26', 'Bronze frame'],
  'frame-silver': ['#f4f6f9', '#8d98a6', 'Silver frame'],
  'frame-gold': ['#fff0a6', '#b8860b', 'Gold frame'],
}

/** A round token: a hero's head and shoulders (or an emblem or monogram) inside a themed rim. */
export function Token({ avatar, border, size = 40, label, className = '', frame = null }: TokenProps) {
  const metal = frame ? FRAMES[frame] : undefined
  const uid = useId().replace(/:/g, '')
  const look = rimLook(border) ?? PLAIN
  const emblem = tokenRewards().find((c) => c.id === avatar && c.category === 'avatar')
  const deskArt = DESK_TOKEN_ART[avatar]
  const spec = PORTRAITS[avatar]
  const img = PORTRAIT_IMAGES[avatar]
  const tint = deskArt ? 'var(--accent)' : emblem ? (rimLook(`${emblem.campaignId}-border1`)?.outer ?? '#8796a3') : avatar === DEFAULT_AVATAR || (!spec && !img) ? 'var(--accent)' : colourOf(avatar)
  return (
    <svg
      className={`token ${className}`}
      viewBox={metal ? '-8 -8 116 116' : '0 0 100 100'}
      width={size}
      height={size}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      <defs>
        <clipPath id={`clip${uid}`}>
          <circle cx="50" cy="50" r="40" />
        </clipPath>
        <linearGradient id={`rim${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={look.outer} />
          <stop offset="1" stopColor={look.inner} />
        </linearGradient>
        {metal && (
          <linearGradient id={`frame${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={metal[0]} />
            <stop offset="0.5" stopColor={metal[1]} />
            <stop offset="1" stopColor={metal[0]} />
          </linearGradient>
        )}
      </defs>
      <circle cx="50" cy="50" r="40" style={{ fill: `color-mix(in srgb, ${tint} 30%, var(--panel))` }} />
      <g clipPath={`url(#clip${uid})`}>
        {deskArt ? (
          <g style={{ color: tint }}>
            <Emblem art={deskArt} />
          </g>
        ) : emblem ? (
          <g style={{ color: tint }}>
            <Emblem art={emblemArt(emblem.campaignId!)} />
          </g>
        ) : img ? (
          <svg x="0" y="0" width="100" height="100" viewBox={CROP}>
            <image href={img} x="0" y="0" width={BOX.w} height={BOX.h} preserveAspectRatio="xMidYMax meet" />
          </svg>
        ) : spec ? (
          <svg x="0" y="0" width="100" height="100" viewBox={CROP}>
            <PortraitArt spec={spec} />
          </svg>
        ) : (
          <text x="50" y="64" textAnchor="middle" fontSize="44" fontWeight="700" style={{ fontFamily: 'var(--display)', fill: 'var(--accent)' }}>
            Q
          </text>
        )}
      </g>
      <circle cx="50" cy="50" r="44.5" fill="none" stroke={`url(#rim${uid})`} strokeWidth="8" />
      <circle cx="50" cy="50" r="40.2" fill="none" stroke="#000" strokeOpacity="0.28" strokeWidth="1" />
      <circle cx="50" cy="50" r="48.6" fill="none" stroke="#000" strokeOpacity="0.28" strokeWidth="0.8" />
      {look.motif && <Motifs motif={look.motif} color={look.inner === 'var(--line)' ? 'var(--text)' : '#fff'} />}
      {metal && (
        <g data-frame={frame}>
          <circle cx="50" cy="50" r="54" fill="none" stroke={`url(#frame${uid})`} strokeWidth="6" />
          <circle cx="50" cy="50" r="57.2" fill="none" stroke="#000" strokeOpacity="0.3" strokeWidth="0.8" />
          <circle cx="50" cy="50" r="50.8" fill="none" stroke="#fff" strokeOpacity="0.45" strokeWidth="0.8" />
        </g>
      )}
    </svg>
  )
}


interface ChooserProps {
  progress: Progress
  onChoose: (token: Progress['token']) => void
}

/** "Your token" (in Customize): pick among the tokens and borders earned so far; the rest show as ??? with a hint. */
export function TokenChooser({ progress, onChoose }: ChooserProps) {
  const ownedAvatars = [DEFAULT_AVATAR, ...progress.avatars.map((a) => a.id)]
  const ownedBorders = [DEFAULT_BORDER, ...progress.borders.map((b) => b.id)]
  const all = cosmetics()
  const lockedAvatars = all.filter((c) => c.category === 'avatar' && (c.days !== null || c.achievement || c.rank) && !ownedAvatars.includes(c.id))
  const lockedBorders = all.filter((c) => c.category === 'border' && !ownedBorders.includes(c.id) && c.id !== DEFAULT_BORDER)
  const { avatar, border } = progress.token
  const rank = useRank()
  const frame = rank?.record.frame ?? null
  // Show what's within reach; fold the rest (campaigns not started, far ranks) into one tile.
  const near = (c: TokenCosmetic) => nearCosmetic(c, progress.started ?? [], rank?.status.rank ?? 1)
  const avatarsLocked = splitLocked(lockedAvatars, near)
  const bordersLocked = splitLocked(lockedBorders, near)

  const locked = (c: TokenCosmetic) => (
    <li key={c.id} className="token-opt locked">
      <span className="token-q" aria-label="Not yet earned">???</span>
      <small>{c.hint}</small>
    </li>
  )

  return (
    <section className="settings-section token-chooser" aria-label="Your token">
      <h3>Your token</h3>
      <div className="token-preview">
        <Token avatar={avatar} border={border} frame={frame} size={96} label={tokenLabel(avatar, border)} />
        <p className="muted small">Tokens and borders are earned by playing. Playing a hero earns their token; days played in a campaign earn its borders.</p>
      </div>
      <h4>Tokens</h4>
      <div role="radiogroup" aria-label="Token">
      <ul className="token-grid">
        {ownedAvatars.map((id) => (
          <li key={id} className="token-opt">
            <button
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a styled button in a radiogroup; native radio inputs would need a hidden-input restructure and new CSS
              role="radio" aria-checked={avatar === id} className={avatar === id ? 'active' : ''} onClick={() => onChoose({ avatar: id, border })}>
              <Token avatar={id} border={border} size={56} />
              <span>{avatarName(id)}</span>
            </button>
          </li>
        ))}
        {avatarsLocked.near.map(locked)}
        <li className="token-opt locked">
          <span className="token-q" aria-label="Not yet earned">???</span>
          <small>Play as a hero to earn their token.</small>
        </li>
        <MoreToFind count={avatarsLocked.far.length}>{avatarsLocked.far.map(locked)}</MoreToFind>
      </ul>
      </div>
      <h4>Borders</h4>
      <div role="radiogroup" aria-label="Border">
      <ul className="token-grid">
        {ownedBorders.map((id) => (
          <li key={id} className="token-opt">
            <button
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a styled button in a radiogroup; native radio inputs would need a hidden-input restructure and new CSS
              role="radio" aria-checked={border === id} className={border === id ? 'active' : ''} onClick={() => onChoose({ avatar, border: id })}>
              <Token avatar={avatar} border={id} size={56} />
              <span>{borderName(id)}</span>
            </button>
          </li>
        ))}
        {bordersLocked.near.map(locked)}
        <MoreToFind count={bordersLocked.far.length}>{bordersLocked.far.map(locked)}</MoreToFind>
      </ul>
      </div>
    </section>
  )
}
