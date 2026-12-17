import type { ThemePref } from '../theme'
import { RANK_UNLOCKS } from '@questender/engine/rank'
import { nearCosmetic, splitLocked } from './lockedNear'
import { MoreToFind } from './MoreToFind'
import { useRank } from '../rank/RankContext'
import { listCatalog } from '@questender/engine/campaign'
import type { Progress } from '@questender/engine/progress'
import { DESK_STYLES, STYLE_CATEGORIES, STYLE_LABELS, allRewardThemes, type StyleCategory } from '@questender/engine/rewards'
import { Panel } from './Modal'
import { artCampaignIds, useCampaignArt } from './sceneArt'
import { styleAttrs } from './styleAttrs'
import { TokenChooser } from './Token'
import { RankKeepsakes } from './rank/RankKeepsakes'

interface Props {
  progress: Progress
  onToken: (token: Progress['token']) => void
  /** Choose a look for every campaign (null: each campaign's own). */
  onLook: (category: string, id: string | null) => void
  theme: ThemePref
  onTheme: (t: ThemePref) => void
  onClose: () => void
}

const THEMES: { id: ThemePref; label: string; hint: string }[] = [
  { id: 'system', label: 'System', hint: 'Match your device' },
  { id: 'light', label: 'Light', hint: 'Light paper' },
  { id: 'dark', label: 'Dark', hint: 'Lantern-lit' },
]

/**
 * Keepsakes (from the token menu; the component keeps its old name, Customize): how the desk looks: your token and border,
 * light or dark, and the page paper, page edge and dice every campaign uses. All of it is earned by
 * playing; nothing here is ever sold.
 */
export function Customize({ progress, onToken, onLook, theme, onTheme, onClose }: Props) {
  return (
    <Panel label="Keepsakes" onClose={onClose} className="customize">
      <TokenChooser progress={progress} onChoose={onToken} />

      <RankKeepsakes wearer={{ token: progress.token, lookChoice: progress.lookChoice, onToken, onLook }} />

      <section className="settings-section">
        <h3>Appearance</h3>
        <div className="segmented" role="radiogroup" aria-label="Appearance">
          {THEMES.map((t) => (
            <button
              key={t.id}
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a styled button in a radiogroup; native radio inputs would need a hidden-input restructure and new CSS
              role="radio"
              aria-checked={theme === t.id}
              className={theme === t.id ? 'active' : ''}
              title={t.hint}
              onClick={() => onTheme(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <LooksChooser progress={progress} onLook={onLook} />
    </Panel>
  )
}

/** A small preview of a look: a scrap of paper, a page corner's edge, or a d20. */
function Swatch({ category, id }: { category: StyleCategory; id: string | null }) {
  const attrs = id ? styleAttrs({ [category]: id }) : {}
  if (category === 'dice') {
    return (
      <span className={`look-swatch dice${id ? '' : ' own'}`} {...attrs}>
        <svg viewBox="0 0 100 100" width="44" height="44" aria-hidden="true">
          <polygon points="50,6 91,28 91,72 50,94 9,72 9,28" className="die-body" strokeLinejoin="round" />
          <polygon points="50,24 74,66 26,66" className="die-facet" strokeLinejoin="round" />
        </svg>
      </span>
    )
  }
  return <span className={`look-swatch ${category}${id ? '' : ' own'}`} aria-hidden="true" {...attrs} />
}

/**
 * Page paper, page edge and dice for the whole desk. A campaign's looks are
 * earned by playing days in it; once earned, any campaign can use them.
 * "Campaign's own" keeps each campaign's standard look.
 */
/** The rank that earns a desk look, when a rank earns it (its unlock id is its `achievement`). */
function rankOf(o: object): number | undefined {
  const id = (o as { achievement?: string }).achievement
  return id ? RANK_UNLOCKS.find((u) => u.id === id)?.rank : undefined
}

function LooksChooser({ progress, onLook }: { progress: Progress; onLook: Props['onLook'] }) {
  // Swatches preview looks from campaigns not opened yet, so fetch every campaign's look CSS.
  useCampaignArt(artCampaignIds())
  const owned = new Set(progress.looks.map((l) => l.id))
  const all = [...Object.values(allRewardThemes()).flatMap((t) => t.styles), ...DESK_STYLES]
  const titles = new Map(listCatalog().map((e) => [e.id, e.title]))
  const rankNow = useRank()?.status.rank ?? 1
  return (
    <section className="settings-section looks-chooser" aria-label="Looks">
      <h3>Looks</h3>
      <p className="muted small">Play days in a campaign to earn its page paper, page edge and dice. Once earned, a look dresses every campaign. “Campaign’s own” keeps each campaign’s usual look.</p>
      {STYLE_CATEGORIES.map((category) => {
        const options = all.filter((o) => o.category === category)
        const choice = progress.lookChoice?.[category] ?? null
        // Looks within reach (campaigns started, achievements, the next ranks); the rest fold into one tile.
        const lockedLooks = splitLocked(
          options.filter((o) => !owned.has(o.id)),
          (o) => nearCosmetic({ campaignId: o.campaignId || null, rank: rankOf(o) }, progress.started ?? [], rankNow),
        )
        const locked = (o: (typeof options)[number]) => (
          <li key={o.id} className="token-opt locked">
            <span className="token-q" aria-label="Not yet earned">
              ???
            </span>
            <small>{o.campaignId ? `Play ${o.days} days in ${titles.get(o.campaignId) ?? 'a campaign'}.` : o.hint}</small>
          </li>
        )
        const pick = (id: string | null, label: string) => (
          <li key={id ?? 'own'} className="token-opt">
            <button
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a styled button in a radiogroup; native radio inputs would need a hidden-input restructure and new CSS
              role="radio"
              aria-checked={choice === id}
              className={choice === id ? 'active' : ''}
              onClick={() => onLook(category, id)}
            >
              <Swatch category={category} id={id} />
              <span>{label}</span>
            </button>
          </li>
        )
        return (
          <div key={category} className="look-group">
            <h4>{STYLE_LABELS[category]}</h4>
            <ul className="token-grid look-grid" role="radiogroup" aria-label={STYLE_LABELS[category]}>
              {pick(null, 'Campaign’s own')}
              {options.filter((o) => owned.has(o.id)).map((o) => pick(o.id, o.name))}
              {lockedLooks.near.map(locked)}
              <MoreToFind count={lockedLooks.far.length}>{lockedLooks.far.map(locked)}</MoreToFind>
            </ul>
          </div>
        )
      })}
    </section>
  )
}
