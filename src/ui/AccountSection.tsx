import { useState } from 'react'
import { account, useAccount } from '../cloud'
import type { SyncStatus } from '../cloud/sync'

function syncText(s: SyncStatus): string {
  if (s.phase === 'syncing') return 'Syncing…'
  if (s.phase === 'offline') return 'Offline. Your changes are saved here and will sync when you’re back online.'
  if (s.phase === 'error') return s.error ?? 'Sync stopped. Try again later.'
  if (s.lastSync === null) return 'Not synced yet.'
  return `Synced at ${new Date(s.lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
}

/**
 * Settings → Account (#2): optional sign-in that backs up the desk and keeps
 * it the same on every device. Shown only where cloud saves are configured.
 */
export function AccountSection() {
  const a = useAccount()
  const [busy, setBusy] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  if (!a.available) return null

  const run = (job: () => Promise<unknown> | undefined, done?: string) => async () => {
    setBusy(true)
    setMessage(null)
    try {
      await job()
      if (done) setMessage(done)
    } catch (e) {
      setMessage((e as Error).message || 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="settings-section account" aria-label="Account">
      <h3>Account</h3>
      {a.email === null ? (
        <>
          <p className="muted small">Sign in to back up your campaigns, notes and progress, and to play them on any device. Without an account, everything stays in this browser, as it does now.</p>
          <div className="row">
            <button className="primary" disabled={busy} onClick={run(account.signIn)}>
              Sign in or create an account
            </button>
          </div>
          <p className="muted small">
            <a href="../privacy.html#accounts">What an account keeps</a>
          </p>
        </>
      ) : (
        <>
          <p className="small">
            Signed in{a.email ? ' as ' : ''}
            {a.email && <strong>{a.email}</strong>}
          </p>
          <output className="muted small sync-status">{syncText(a.sync)}</output>
          <div className="row">
            <button disabled={busy || a.sync.phase === 'syncing'} onClick={run(account.syncNow)}>
              Sync now
            </button>
            <button disabled={busy} onClick={run(account.signOut, 'Signed out. Your campaigns are still on this device.')}>
              Sign out
            </button>
          </div>
          <details className="delete-account">
            <summary className="small">Delete account</summary>
            <p className="small">This deletes your account and every save, note and progress record kept in the cloud. It can’t be undone. The campaigns on this device stay.</p>
            <label className="small">
              Type DELETE to confirm
              <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" spellCheck={false} />
            </label>
            <div className="row">
              <button className="danger" disabled={busy || confirmText !== 'DELETE'} onClick={run(account.deleteAccount, 'Your account and its cloud saves are deleted.')}>
                Delete my account
              </button>
            </div>
          </details>
        </>
      )}
      {message && (
        <p className="small" role="alert">
          {message}
        </p>
      )}
    </section>
  )
}
