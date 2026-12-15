import { useEffect, useState } from 'react'
import { CREATOR_REQUEST_MESSAGE_MAX } from '@gerdquest/api-types/studio'
import { myCreatorRequest, sendCreatorRequest } from '../cloud/creatorRequest'
import { ApiError, SignedOut } from '../cloud/request'
import { Modal } from './Modal'

// "Want to be a creator?": what creators do, an optional note, and Send
// request. Opened from the token menu by signed-in players without creator
// access. Asks the studio first whether this account already sent one (on
// another device, say), so nobody is asked twice.

type State = 'checking' | 'ready' | 'sending' | 'sent'

export function CreatorRequestDialog({ email, onClose, onSent }: { email: string; onClose: () => void; onSent: () => void }) {
  const [state, setState] = useState<State>('checking')
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    myCreatorRequest(email).then(
      (r) => {
        if (!live) return
        setState(r ? 'sent' : 'ready')
        if (r) onSent()
      },
      () => live && setState('ready'),
    )
    return () => {
      live = false
    }
    // Once, when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function send() {
    setState('sending')
    setError(null)
    try {
      await sendCreatorRequest(email, message)
      setState('sent')
      onSent()
    } catch (e) {
      setState('ready')
      if (e instanceof SignedOut) setError('Your sign-in has expired. Sign in again, then send it.')
      else if (e instanceof ApiError && e.code === 'already_creator') setError('This account is already a creator. The Creator page shows in your menu after your next sign-in.')
      else if (e instanceof ApiError && e.code === 'no_email') setError("This account has no confirmed email address, so we couldn't answer you.")
      else setError("The request didn't go through. Check your connection and try again.")
    }
  }

  const left = CREATOR_REQUEST_MESSAGE_MAX - message.length
  return (
    <Modal label="Want to be a creator?" onClose={onClose}>
      {state === 'sent' ? (
        <div className="creator-request">
          <p>
            <output>
              <strong>Creator request sent.</strong> We'll look at it soon. Once you're in, <em>Creator page</em> appears in your menu (after your next sign-in).
            </output>
          </p>
          <div className="row">
            <button className="primary" onClick={onClose}>Done</button>
          </div>
        </div>
      ) : (
        <form
          className="creator-request feedback-form"
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
        >
          <p>Creators write campaigns for GerdQuest Calendar: the pages, heroes, foes and keepsakes, in the creator page's editor. Finished campaigns are reviewed, then published to the Bookshop.</p>
          <p className="muted small">We'll see your account's email ({email}) and your note. Nothing else.</p>
          <label className="feedback-label" htmlFor="creator-request-note">
            What would you like to write? (optional)
          </label>
          <textarea id="creator-request-note" rows={4} maxLength={CREATOR_REQUEST_MESSAGE_MAX} value={message} onChange={(e) => setMessage(e.target.value)} aria-describedby="creator-request-count" disabled={state === 'checking'} />
          <p id="creator-request-count" className="muted small">
            {left} {left === 1 ? 'character' : 'characters'} left
          </p>
          {error && (
            <p role="alert" className="field-error">
              {error}
            </p>
          )}
          <div className="row">
            <button type="button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary" disabled={state !== 'ready'}>
              {state === 'sending' ? 'Sending…' : 'Send request'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}
