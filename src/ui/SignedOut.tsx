import { useState } from 'react'
import './SignedOut.css'

/**
 * In place of the desk when a sign-in ran out (#2): the account's campaigns
 * stay hidden on this device until it signs in again, so nobody plays on
 * unaware that nothing reaches their account.
 */
export function SignedOut({ email, onSignIn, onLeave }: { email: string; onSignIn: () => void; onLeave: () => void }) {
  const [leaving, setLeaving] = useState(false)
  return (
    <main className="title-screen signed-out">
      <section className="signed-out-card" role="alert" aria-labelledby="signed-out-h">
        <h1 id="signed-out-h">You’ve been signed out</h1>
        <p>
          {email ? (
            <>
              Your sign-in for <strong>{email}</strong> ran out on this device.
            </>
          ) : (
            'Your sign-in ran out on this device.'
          )}{' '}
          Sign in again to get back to your campaigns. They’re kept here until you do, and anything not yet saved to your account goes up as soon as you’re back.
        </p>
        <button className="primary" onClick={onSignIn}>
          Sign in again
        </button>
        {leaving ? (
          <div className="signed-out-leave">
            <p className="small">
              This takes the account’s campaigns, notes and progress off this device. Anything played here since it last synced is lost; what reached your account stays there.
            </p>
            <div className="row">
              <button onClick={onLeave}>Remove them and play without an account</button>
              <button className="linkish small" onClick={() => setLeaving(false)}>
                Keep them
              </button>
            </div>
          </div>
        ) : (
          <button className="linkish small" onClick={() => setLeaving(true)}>
            Play without an account instead
          </button>
        )}
      </section>
    </main>
  )
}
