import { formatLong } from '@questender/engine/calendar'
import { APP_VERSION } from '../appVersion'
import { CHANGELOG, type Release } from '../changelog'
import { Modal } from './Modal'

/** What's new (from the token menu): this version, its release notes, and earlier ones folded away. */
export function WhatsNew({ onClose }: { onClose: () => void }) {
  const [latest, ...rest] = CHANGELOG
  return (
    <Modal label="What’s new" onClose={onClose} className="whats-new">
      <p className="whats-new-version">
        <span className="muted small">You’re playing</span>
        <strong>GerdQuest Calendar v{APP_VERSION}</strong>
      </p>
      <ReleaseNotes release={latest} open />
      {rest.length > 0 && (
        <details>
          <summary className="small">Earlier updates</summary>
          {rest.map((r) => (
            <ReleaseNotes key={r.version} release={r} />
          ))}
        </details>
      )}
    </Modal>
  )
}

function ReleaseNotes({ release, open = false }: { release: Release; open?: boolean }) {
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
