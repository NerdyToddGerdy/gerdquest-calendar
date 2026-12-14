// A last line of defence for the page: if a render throws, show a calm
// message with a reload button instead of a blank page. Saves live in the
// browser's storage, which a render error never touches, so they're safe.
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { APP_VERSION } from '../appVersion'

interface Props {
  children: ReactNode
  /** Where this is, for the console line: 'play' or 'create'. */
  where: string
  /** Reload the page; replaced in tests. */
  reload?: () => void
}

// Inline, so the message looks right even if a stylesheet failed, and adds nothing to the pages' CSS budgets.
const box = { maxWidth: 520, margin: '15vh auto', padding: 24, background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 'var(--radius)', color: 'var(--text)', fontFamily: 'var(--body)' }
const button = { font: 'inherit', padding: '8px 16px', borderRadius: 'var(--radius)', border: '1px solid var(--accent)', background: 'var(--accent)', color: 'var(--accent-ink)', cursor: 'pointer' }

export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error(`GerdQuest ${APP_VERSION} (${this.props.where}) hit an error:`, error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    const reload = this.props.reload ?? (() => location.reload())
    return (
      <main style={box} role="alert">
        <h1 style={{ fontFamily: 'var(--display)', marginTop: 0 }}>Something went wrong</h1>
        <p>The page hit a problem it couldn't recover from. Your campaigns are saved on this device, so nothing is lost.</p>
        <p>Reloading usually fixes it. If it keeps happening, tell us through Settings → Feedback and mention version {APP_VERSION}.</p>
        <button type="button" style={button} onClick={reload}>
          Reload
        </button>
      </main>
    )
  }
}
