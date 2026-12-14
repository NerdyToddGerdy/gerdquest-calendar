import { useState } from 'react'
import { carryLink, hostOf, MAX_CARRY_LENGTH } from '../moved'
import { encodeSave } from '../saveCode'
import { Modal } from './Modal'
import type { ImportResult } from './ImportDialog'

/**
 * The old address (ADR 0008): the game has moved. Campaigns kept in this
 * browser belong to this address, so the notice offers to take them along.
 */
export function MovedNotice({ movedTo, campaigns, payload, signedIn, onClose }: { movedTo: string; campaigns: number; payload: () => unknown; signedIn: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const host = hostOf(movedTo)

  const carry = async () => {
    setBusy(true)
    setError('')
    try {
      const code = await encodeSave(payload())
      if (code.length > MAX_CARRY_LENGTH) {
        setError(`Your campaigns are too big to carry in a link. Use Export all on this desk, then Import on ${host}.`)
        return
      }
      location.assign(carryLink(movedTo, code))
    } catch {
      setError(`Couldn’t pack your campaigns. Use Export all on this desk, then Import on ${host}.`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal label="GerdQuest Calendar has moved" onClose={onClose} className="thank-you">
      <div className="thank-you-body">
        <p>
          GerdQuest Calendar now lives at <strong>{host}</strong>. This old address keeps working for a while, but new things only arrive there.
        </p>
        {campaigns > 0 ? (
          <p>
            Your {campaigns === 1 ? 'campaign is' : `${campaigns} campaigns are`} kept in this browser, at this address. Take {campaigns === 1 ? 'it' : 'them'} with you: they go
            inside the link, and are never sent to any server on the way.
          </p>
        ) : (
          <p>There are no campaigns on this desk to take along.</p>
        )}
        {signedIn && <p>You’re signed in: your campaigns are also in your account, so signing in there brings them back too.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="thank-you-actions">
        {campaigns > 0 ? (
          <button className="primary" disabled={busy} onClick={() => void carry()}>
            {busy ? 'Packing…' : `Take my campaigns to ${host}`}
          </button>
        ) : (
          <button className="primary" onClick={() => location.assign(movedTo)}>
            Go to {host}
          </button>
        )}
        <button onClick={onClose}>Not now</button>
      </div>
    </Modal>
  )
}

/** The new address: campaigns carried over from the old one, imported only if the player says so. */
export function CarriedOver({ code, onImport, onClose }: { code: string; onImport: (raw: string) => Promise<ImportResult>; onClose: () => void }) {
  const [state, setState] = useState<'ask' | 'busy' | 'done' | string>('ask')
  const bring = async () => {
    setState('busy')
    const r = await onImport(code)
    setState(r === 'cancelled' ? 'ask' : r)
  }
  const done = state === 'done'
  const failed = state !== 'ask' && state !== 'busy' && !done
  return (
    <Modal label={done ? 'Your campaigns are here' : 'Bring your campaigns over?'} onClose={onClose} className="thank-you">
      <div className="thank-you-body" aria-live="polite">
        {done ? (
          <p>Everything from the old address is on this desk now. From here on, play at this address.</p>
        ) : (
          <p>You came from GerdQuest Calendar’s old address with your campaigns. Add them to this desk?</p>
        )}
        {failed && <p role="alert">{state}</p>}
      </div>
      <div className="thank-you-actions">
        {done ? (
          <button className="primary" onClick={onClose}>
            To my desk
          </button>
        ) : (
          <>
            <button className="primary" disabled={state === 'busy'} onClick={() => void bring()}>
              {state === 'busy' ? 'Bringing them over…' : 'Bring them over'}
            </button>
            <button onClick={onClose}>No, start fresh</button>
          </>
        )}
      </div>
    </Modal>
  )
}
