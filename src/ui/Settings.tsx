import { useEffect, useState, useSyncExternalStore } from 'react'
import { persistenceMessage } from '../backup'
import { isPersisted, requestPersistence } from '../deviceStorage'
import { APP_VERSION } from '../appVersion'
import type { ThemePref } from '../theme'
import { analyticsAvailable, readAnalyticsOptOut, setAnalyticsOptOut } from '../analytics'
import { useSignedIn } from '../cloud'
import { AccountSection } from './AccountSection'
import { FeedbackBody } from './Feedback'
import { PauseSection } from './rank/PauseControls'
import { Panel } from './Modal'
import { dice3dEnabled, setDice3dEnabled } from './dice3d'
import { motionEnabled, setMotionEnabled } from './sceneMotion'
import { TUTORIAL_DAYS, readTutorial, restartTutorial, skipTutorial, subscribeTutorial } from './tutorialPrefs'

interface Props {
  /** Light, dark, or whatever the device uses. */
  theme: ThemePref
  onTheme: (t: ThemePref) => void
  /** Dice sounds (also a button in the top bar on wider screens). */
  sound: boolean
  onToggleSound: () => void
  /** Number of campaigns on the desk (Export all needs at least one). */
  campaigns: number
  onImport: () => void
  onExportAll: () => void
  onClose: () => void
}

const THEMES: { id: ThemePref; label: string; hint: string }[] = [
  { id: 'system', label: 'System', hint: 'Match your device' },
  { id: 'light', label: 'Light', hint: 'Light paper' },
  { id: 'dark', label: 'Dark', hint: 'Lantern-lit' },
]

/** Settings (from the token menu): light or dark, dice, sound, tips, account and your data. Earned looks live in Keepsakes; release notes in What's new. */
export function Settings({ theme, onTheme, sound, onToggleSound, campaigns, onImport, onExportAll, onClose }: Props) {
  const tips = useSyncExternalStore(subscribeTutorial, readTutorial, readTutorial)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [canPersist] = useState(() => typeof navigator !== 'undefined' && !!navigator.storage?.persist)
  useEffect(() => {
    void isPersisted().then(setPersisted)
  }, [])

  const [optOut, setOptOut] = useState(readAnalyticsOptOut)
  const [dice3d, setDice3d] = useState(dice3dEnabled)
  const [motion, setMotion] = useState(motionEnabled)
  const signedIn = useSignedIn()

  return (
    <Panel label="Settings" onClose={onClose} className="settings">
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
          <label className="small toggle">
            <input
              type="checkbox"
              checked={motion}
              onChange={(e) => {
                setMotionEnabled(e.target.checked)
                setMotion(e.target.checked)
              }}
            />
            Scene motion
          </label>
        </section>

        <section className="settings-section" aria-label="Dice">
          <h3>Dice</h3>
          <label className="small toggle">
            <input
              type="checkbox"
              checked={dice3d}
              onChange={(e) => {
                setDice3dEnabled(e.target.checked)
                setDice3d(e.target.checked)
              }}
            />
            Throw dice in 3D
          </label>
        </section>

        <section className="settings-section" aria-label="Sound">
          <h3>Sound</h3>
          <label className="small toggle">
            <input type="checkbox" checked={sound} onChange={onToggleSound} />
            Dice sounds
          </label>
        </section>

        <PauseSection />

        <section className="settings-section" aria-label="Privacy">
          <h3>Privacy</h3>
          {analyticsAvailable ? (
            <>
              <label className="small toggle">
                <input
                  type="checkbox"
                  checked={optOut}
                  onChange={(e) => {
                    setAnalyticsOptOut(e.target.checked)
                    setOptOut(e.target.checked)
                  }}
                />
                {"Don't count my play"}
              </label>
              <p className="muted small">This browser stops sending the anonymous daily counts.</p>
            </>
          ) : (
            <p className="muted small">The anonymous daily counts are already off here (your browser asks not to be tracked, or this is a development copy).</p>
          )}
        </section>

        <section className="settings-section" aria-label="Tutorial tips">
          <h3>Tutorial tips</h3>
          <p className="muted small">Pop-up tips point at what to click next during your first few days.</p>
          {tips.off || tips.days.length >= TUTORIAL_DAYS ? (
            <button onClick={restartTutorial}>Show tutorial tips again</button>
          ) : (
            <button onClick={skipTutorial}>Turn tutorial tips off</button>
          )}
        </section>

        <AccountSection />

        <section className="settings-section">
          <h3>Your data</h3>
          {signedIn ? (
            <p className="muted small">Progress, achievements and keepsakes are saved to your account. Sign in on any device to carry on there.</p>
          ) : (
            <>
              <p className="muted small">
                Progress, achievements and keepsakes are saved in this browser. Export a save code to keep a backup or to carry your campaigns to another device, then paste it into Import there.
              </p>
              <div className="row">
                <button onClick={onExportAll} disabled={campaigns === 0} title="Get one save code with every campaign">
                  Export all campaigns
                </button>
                <button onClick={onImport} title="Paste a save code, or choose a code file or older .json export">
                  Import a save…
                </button>
              </div>
            </>
          )}
          <p className="muted small">{persistenceMessage(persisted)}</p>
          {canPersist && persisted !== true && (
            <div className="row">
              <button onClick={() => void requestPersistence().then((r) => r !== null && setPersisted(r))} title="Ask the browser to keep your saves">
                Ask the browser to keep my progress
              </button>
            </div>
          )}
          {!signedIn && <p className="muted small">To export just one campaign, use Export on that campaign’s tab.</p>}
        </section>

        <section className="settings-section" aria-label="Feedback">
          <h3>Feedback</h3>
          <FeedbackBody />
        </section>

        <p className="muted small center-text">GerdQuest Calendar v{APP_VERSION}</p>
        <nav className="settings-legal small center-text" aria-label="Legal">
          <a href="../privacy.html">Privacy</a>
          <a href="../terms.html">Terms</a>
        </nav>
    </Panel>
  )
}
