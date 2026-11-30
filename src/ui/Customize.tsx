import type { ThemePref } from '../theme'
import { campaign } from '@questender/engine/campaign'
import type { Progress } from '@questender/engine/progress'
import { STYLE_CATEGORIES, STYLE_LABELS, rewardTheme } from '@questender/engine/rewards'
import { playedDates, type Action } from '@questender/engine/state'
import type { DeskSlot } from './Desk'
import { Panel } from './Modal'
import { TokenChooser } from './Token'

interface Props {
  progress: Progress
  onToken: (token: Progress['token']) => void
  theme: ThemePref
  onTheme: (t: ThemePref) => void
  /** The campaigns on the desk, for their per-campaign looks. */
  slots: DeskSlot[]
  onDispatch: (id: string, a: Action) => void
  onClose: () => void
}

const THEMES: { id: ThemePref; label: string; hint: string }[] = [
  { id: 'system', label: 'System', hint: 'Match your device' },
  { id: 'light', label: 'Light', hint: 'Light paper' },
  { id: 'dark', label: 'Dark', hint: 'Lantern-lit' },
]

/**
 * Customize (from the token menu): how the desk looks: your token and border,
 * light or dark, and each campaign's unlocked looks. All of it is earned by
 * playing; nothing here is ever sold.
 */
export function Customize({ progress, onToken, theme, onTheme, slots, onDispatch, onClose }: Props) {
  return (
    <Panel label="Customize" onClose={onClose} className="customize">
      <TokenChooser progress={progress} onChoose={onToken} />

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

      {slots.some((s) => rewardTheme(s.state.campaignId).styles.length > 0) && (
        <section className="settings-section" aria-label="Campaign looks">
          <h3>Campaign looks</h3>
          <p className="muted small">Each campaign unlocks its own page paper, dice and page edge as you play days in it. The look shows when that campaign’s tab is selected.</p>
          {slots.map((s) => {
            const days = playedDates(s.state).length
            const styles = rewardTheme(s.state.campaignId).styles
            if (!styles.length) return null
            return (
              <fieldset key={s.id} className="looks">
                <legend>{campaign(s.state.campaignId).title}</legend>
                {STYLE_CATEGORIES.map((cat) => {
                  const options = styles.filter((x) => x.category === cat)
                  if (!options.length) return null
                  const current = s.state.style?.[cat] ?? ''
                  return (
                    <div key={cat} className="look-row">
                      <span className="look-label">{STYLE_LABELS[cat]}</span>
                      <div className="segmented" role="radiogroup" aria-label={`${STYLE_LABELS[cat]} for ${campaign(s.state.campaignId).title}`}>
                        <button
                          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a styled button in a radiogroup; native radio inputs would need a hidden-input restructure and new CSS
                          role="radio" aria-checked={current === ''} className={current === '' ? 'active' : ''} onClick={() => onDispatch(s.id, { type: 'SET_STYLE', category: cat, id: null })}>
                          Default
                        </button>
                        {options.map((o) => {
                          const open = days >= o.days
                          return (
                            <button
                              key={o.id}
                              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a styled button in a radiogroup; native radio inputs would need a hidden-input restructure and new CSS
                              role="radio"
                              aria-checked={current === o.id}
                              className={current === o.id ? 'active' : ''}
                              disabled={!open}
                              title={open ? o.name : o.hint}
                              onClick={() => onDispatch(s.id, { type: 'SET_STYLE', category: cat, id: o.id })}
                            >
                              {open ? o.name : '???'}
                            </button>
                          )
                        })}
                      </div>
                      {options.some((o) => days < o.days) && <span className="muted small">{options.find((o) => days < o.days)?.hint}</span>}
                    </div>
                  )
                })}
              </fieldset>
            )
          })}
        </section>
      )}
    </Panel>
  )
}
