import { useEffect, useState, useSyncExternalStore } from 'react'
import { persistenceMessage } from '../backup'
import { isPersisted, requestPersistence } from '../deviceStorage'
import { APP_VERSION, CHANGELOG } from '../changelog'
import { formatLong } from '@questender/engine/calendar'
import { AccountSection } from './AccountSection'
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


/** Settings (from the token menu): sound, tips, account, your data and what's new. Looks live in Customize. */
export function Settings({ sound, onToggleSound, campaigns, onImport, onExportAll, onClose }: Props) {
  const tips = useSyncExternalStore(subscribeTutorial, readTutorial, readTutorial)
  const [latest, ...rest] = CHANGELOG
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const [canPersist] = useState(() => typeof navigator !== 'undefined' && !!navigator.storage?.persist)
  useEffect(() => {
    void isPersisted().then(setPersisted)
  }, [])

  return (
    <Panel label="Settings" onClose={onClose} className="settings">
        <section className="settings-section" aria-label="Sound">
          <h3>Sound</h3>
          <label className="small toggle">
            <input type="checkbox" checked={sound} onChange={onToggleSound} />
            Dice sounds
          </label>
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

        <section className="settings-section" aria-label="What’s new">
          <h3>What’s new</h3>
          <ReleaseNotes release={latest} open />
          {rest.length > 0 && (
            <details>
              <summary className="small">Earlier updates</summary>
              {rest.map((r) => (
                <ReleaseNotes key={r.version} release={r} />
              ))}
            </details>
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

function ReleaseNotes({ release, open = false }: { release: (typeof CHANGELOG)[number]; open?: boolean }) {
  return (
    <article className={`release ${open ? 'latest' : ''}`}>
      <header>
        <strong>{release.title}</strong>
        <span className="muted small">
          v{release.version} · {formatLong(release.date).split(', ').slice(1).join(', ')}
        </span>
      </header>
      <ul>
        {release.changes.map((c, i) => (
          <li key={i}>{c}</li>
        ))}
      </ul>
    </article>
  )
}
