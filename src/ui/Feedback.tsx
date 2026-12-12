import { APP_VERSION } from '../appVersion'
import { useAccount } from '../cloud'
import { FEEDBACK_EMAIL, FEEDBACK_KINDS, feedbackHref, feedbackUrl } from '../feedback'
import { FeedbackForm } from './FeedbackForm'
import { Panel } from './Modal'

/** The feedback form once the service is on, else email links. Shared by Settings and the top-bar panel. */
export function FeedbackBody() {
  const account = useAccount()
  return feedbackUrl ? (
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
  )
}

/** Feedback from the top-bar button (temporary, while the game is new). */
export function FeedbackPanel({ onClose }: { onClose: () => void }) {
  return (
    <Panel label="Feedback" onClose={onClose}>
      <section className="settings-section" aria-label="Feedback">
        <FeedbackBody />
      </section>
    </Panel>
  )
}
