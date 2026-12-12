import { APP_VERSION } from '../appVersion'
import { useAccount } from '../cloud'
import { feedbackUrl } from '../feedback'
import { FeedbackForm } from './FeedbackForm'
import { Panel } from './Modal'

/** The in-game feedback form. Shared by Settings and the top-bar panel; neither shows without a feedback URL. */
export function FeedbackBody() {
  const account = useAccount()
  if (!feedbackUrl) return null
  return (
    <>
      <p className="muted small">Ideas, problems, kind words: they all help.</p>
      <FeedbackForm url={feedbackUrl} version={APP_VERSION} accountEmail={account.email} />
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
