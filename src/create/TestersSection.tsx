import { useState } from 'react'
import { MAX_TESTERS_PER_DRAFT } from '@gerdquest/api-types/studio'
import type { StudioClient } from './studioClient'

const looksLikeEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)

/**
 * Who this draft is shared with. A tester signs in to the creator page with
 * that email address and finds the draft under "Shared with you": they can
 * read it and play-test it, never change it. They always see the latest save.
 */
export function TestersSection({ client, id, testers, onChange }: { client: StudioClient; id: string; testers: string[]; onChange: (testers: string[]) => void }) {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const link = new URL('./', location.href).href

  const save = async (next: string[]) => {
    setBusy(true)
    try {
      onChange((await client.setTesters(id, next)).testers)
      setError(null)
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    } finally {
      setBusy(false)
    }
  }
  const add = async () => {
    const e = email.trim().toLowerCase()
    if (!looksLikeEmail(e)) return setError("That doesn't look like an email address.")
    if (testers.includes(e)) return setError(`${e} can already play-test it.`)
    if (await save([...testers, e])) setEmail('')
  }

  return (
    <div className="st-section">
      <h2>Testers</h2>
      <p>
        Share this draft before it's published. Each tester signs in at <a href={link}>{link}</a> with the email address you add here (a GerdQuest account, with that
        address confirmed), and finds it under "Shared with you". They can read it and play-test it in the real game, but never change it, and they don't see who else
        has it. They always get your latest saved version.
      </p>
      {testers.length === 0 ? (
        <p>Not shared with anyone yet.</p>
      ) : (
        <ul className="st-drafts" aria-label="Testers">
          {testers.map((t) => (
            <li key={t}>
              {t}{' '}
              <button type="button" className="st-small" disabled={busy} onClick={() => void save(testers.filter((x) => x !== t))} aria-label={`Stop sharing with ${t}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {testers.length < MAX_TESTERS_PER_DRAFT ? (
        <form
          className="st-row"
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <label>
            Tester's email address <input type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} />
          </label>
          <button type="submit" disabled={busy || !email.trim()}>Share with them</button>
        </form>
      ) : (
        <p className="st-hint">That's the most testers one draft can have ({MAX_TESTERS_PER_DRAFT}).</p>
      )}
      {error && <p role="alert" className="st-error">{error}</p>}
    </div>
  )
}
