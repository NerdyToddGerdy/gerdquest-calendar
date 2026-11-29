/**
 * Shown when the next month of a campaign couldn't be downloaded (issue #95):
 * its pages stay locked until it arrives, so say why instead of leaving the
 * desk looking stuck. Retries on its own when the connection or tab comes
 * back (see Game in App.tsx); Try again retries now.
 */
export function MonthsNotice({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (!error) return null
  return (
    <section className="update-prompt months-notice" aria-label="Pages not downloaded">
      <output className="update-text">
        Some new pages couldn’t be downloaded, so they stay locked for now. You may be offline: they’ll load when you’re back online.
      </output>
      <button type="button" className="update-btn" onClick={onRetry}>Try again</button>
    </section>
  )
}
