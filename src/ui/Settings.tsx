import { useEffect, useState, useSyncExternalStore } from 'react'
import { persistenceMessage } from '../backup'
import { isPersisted, requestPersistence } from '../deviceStorage'
import { APP_VERSION } from '../appVersion'
import { analyticsAvailable, readAnalyticsOptOut, setAnalyticsOptOut } from '../analytics'
import { AccountSection } from './AccountSection'
import { useAccount } from '../cloud'
import { FEEDBACK_EMAIL, FEEDBACK_KINDS, feedbackHref, feedbackUrl } from '../feedback'
import { FeedbackForm } from './FeedbackForm'
import { Panel } from './Modal'
import { TUTORIAL_DAYS, readTutorial, restartTutorial, skipTutorial, subscribeTutorial } from './tutorialPrefs'

interface Props {
  /** Dice sounds (also a button in the top bar on wider screens). */
  sound: boolean
  onToggleSound: () => void
  /** Number of campaigns on the desk (Export all needs at least one). */
  campaigns: number
  onImport: () => void
  onExportAll: () => void
  onClose: () => void
}


/** Settings (from the token menu): sound, tips, account and your data. Looks live in Customize; release notes in What's new. */
export function Settings({ sound, onToggleSound, campaigns, onImport, onExportAll, onClose }: Props) {
  const account = useAccount()
  const tips = useSyncExternalStore(subscribeTutorial, readTutorial, readTutorial)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [canPersist] = useState(() => typeof navigator !== 'undefined' && !!navigator.storage?.persist)
  useEffect(() => {
    void isPersisted().then(setPersisted)
  }, [])

  const [optOut, setOptOut] = useState(readAnalyticsOptOut)

  return (
    <Panel label="Settings" onClose={onClose} className="settings">
        <section className="settings-section" aria-label="Sound">
          <h3>Sound</h3>
          <label className="small toggle">
            <input type="checkbox" checked={sound} onChange={onToggleSound} />
            Dice sounds
          </label>
        </section>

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
          <p className="muted small">{persistenceMessage(persisted)}</p>
          {canPersist && persisted !== true && (
            <div className="row">
              <button onClick={() => void requestPersistence().then((r) => r !== null && setPersisted(r))} title="Ask the browser to keep your saves">
                Ask the browser to keep my progress
              </button>
            </div>
          )}
          <p className="muted small">To export just one campaign, use Export on that campaign’s tab.</p>
        </section>

        <section className="settings-section" aria-label="Feedback">
          <h3>Feedback</h3>
          {feedbackUrl ? (
            <>
              <p className="muted small">Ideas, problems, kind words: they all help.</p>
              <FeedbackForm url={feedbackUrl} version={APP_VERSION} accountEmail={account.email} />
            </>
          ) : (
            <>
              <p className="muted small">Ideas, problems, kind words: they all help. Each link opens your email app with a message started for you; nothing is sent until you send it.</p>
              <div className="row feedback-links">
                {FEEDBACK_KINDS.map((f) => (
                  <a key={f.kind} href={feedbackHref(f.kind, APP_VERSION)}>
                    {f.label}
                  </a>
                ))}
              </div>
              <p className="muted small">
                No email app? Write to <a href={`mailto:${FEEDBACK_EMAIL}`}>{FEEDBACK_EMAIL}</a>.
              </p>
            </>
          )}
        </section>

        <p className="muted small center-text">GerdQuest Calendar v{APP_VERSION}</p>
        <nav className="settings-legal small center-text" aria-label="Legal">
          <a href="../privacy.html">Privacy</a>
          <a href="../terms.html">Terms</a>
        </nav>
    </Panel>
  )
}
