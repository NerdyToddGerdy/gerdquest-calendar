import { useRef, useState } from 'react'
import { account, useAccount } from '../cloud'
import { syncText } from '../cloud/sync'
import { accountErrorText } from '../cloud/errors'

const CONFIRM_WORD = 'DELETE'


/**
 * Settings → Account (#2), while signed in: who, how sync is going, Sync now
 * and Delete account. Signing in and out is in the token menu.
 */
export function AccountSection() {
  const a = useAccount()
  const [busy, setBusy] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [retry, setRetry] = useState<(() => void) | null>(null)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const confirmField = useRef<HTMLInputElement>(null)
  // Signed out, sign-in is the last item of the token menu; this section is for the account itself.
  if (!a.available || (a.email === null && !message)) return null

  const run = (job: () => Promise<unknown> | undefined, what: string, done?: string) => {
    const go = async () => {
      setBusy(true)
      setMessage(null)
      setRetry(null)
      try {
        await job()
        if (done) setMessage(done)
      } catch (e) {
        setMessage(accountErrorText(e, what))
        setRetry(() => go)
      } finally {
        setBusy(false)
      }
    }
    return go
  }

  const checkConfirm = () => {
    const bad = confirmText.length > 0 && confirmText !== CONFIRM_WORD
    setConfirmError(bad ? `Type ${CONFIRM_WORD} in capital letters, exactly as shown, to confirm.` : null)
    return confirmText === CONFIRM_WORD
  }
  const deleteNow = () => {
    if (confirmText !== CONFIRM_WORD) {
      setConfirmError(confirmText ? `Type ${CONFIRM_WORD} in capital letters, exactly as shown, to confirm.` : `Type ${CONFIRM_WORD} in the box to confirm you want to delete your account.`)
      confirmField.current?.focus()
      return
    }
    setConfirmError(null)
    void run(account.deleteAccount, 'deleting your account', 'Your account and its cloud saves are deleted.')()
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
            <button disabled={busy || a.sync.phase === 'syncing'} onClick={run(account.syncNow, 'the sync')}>
              Sync now
            </button>
          </div>
          {a.creator && (
            <p className="small creator-link">
              You have creator access: <a href="../create/">open the creator page</a> to write and edit campaigns.
            </p>
          )}
          {a.canLink && a.google === 'linked' && <p className="muted small">You can also sign in to this account with Google.</p>}
          {a.canLink && (a.google === 'none' || a.google === 'only') && (
            <div className="link-account">
              <p className="small">
                {a.google === 'none'
                  ? 'Also signed in with Google before? Link it, and both sign-ins open the same campaigns. Nothing from either account is lost.'
                  : 'Also have an email account here? Link it, and both sign-ins open the same campaigns. Nothing from either account is lost.'}
              </p>
              <div className="row">
                <button disabled={busy} onClick={run(account.link, 'linking')}>
                  {a.google === 'none' ? 'Link Google' : 'Link email account'}
                </button>
              </div>
            </div>
          )}
          <details className="delete-account">
            <summary className="small">Delete account</summary>
            <p className="small">This deletes your account and every save, note and progress record kept in the cloud. It can’t be undone. The campaigns on this device stay.</p>
            <label className="small">
              Type DELETE to confirm
              <input
                ref={confirmField}
                value={confirmText}
                onChange={(e) => {
                  setConfirmText(e.target.value)
                  if (e.target.value === CONFIRM_WORD) setConfirmError(null)
                }}
                onBlur={checkConfirm}
                aria-invalid={confirmError ? true : undefined}
                aria-describedby={confirmError ? 'delete-confirm-error' : undefined}
                autoComplete="off"
                spellCheck={false}
              />
            </label>
            {confirmError && (
              <p id="delete-confirm-error" className="field-error" role="alert">
                {confirmError}
              </p>
            )}
            <div className="row">
              <button className="danger" disabled={busy} onClick={deleteNow}>
                Delete my account
              </button>
            </div>
          </details>
        </>
      )}
      {message && (
        <div className="row">
          <p className="small" role="alert">
            {message}
          </p>
          {retry && (
            <button disabled={busy} onClick={retry}>
              Try again
            </button>
          )}
        </div>
      )}
    </section>
  )
}
