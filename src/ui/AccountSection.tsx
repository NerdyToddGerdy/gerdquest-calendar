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
 * Settings → Account (#2), while signed in: who, how sync is going, Sync now
 * and Delete account. Signing in and out is in the token menu.
 */
export function AccountSection() {
  const a = useAccount()
  const [busy, setBusy] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  // Signed out, sign-in is the last item of the token menu; this section is for the account itself.
  if (!a.available || (a.email === null && !message)) return null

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
      {a.email !== null && (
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
