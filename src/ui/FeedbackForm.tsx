import { useRef, useState } from 'react'
import { FEEDBACK_MESSAGE_MAX } from '@gerdquest/api-types/feedback'
import { FEEDBACK_KINDS, sendFeedback, type FeedbackKind, type SendResult } from '../feedback'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** What we promise, shown before sending (and repeated after): with an included email, and without. */
export const PROMISE_WITH_EMAIL = 'Only the GerdQuest Calendar team reads your feedback and email. They are never shared with anyone else, and are deleted after 90 days.'
export const PROMISE_ANONYMOUS = 'Without your email this is anonymous, so we can’t reply. Only the GerdQuest Calendar team reads it. It is never shared with anyone else, and is deleted after 90 days.'
const KEPT = 'Only the GerdQuest Calendar team reads it, and it is deleted after 90 days.'

interface Props {
  /** The feedback service; null while this build has none (the form shows, but can't send yet). */
  url: string | null
  version: string
  /** The signed-in player's email, offered when they choose to include one. */
  accountEmail?: string | null
  /** For tests: when the form was opened, and how to send. */
  now?: () => number
  send?: typeof sendFeedback
}

/**
 * Settings → Feedback: kind, message, and an optional email. The email (and
 * "OK to reach out") is only sent when the player ticks "Include my email".
 * A hidden field and the time taken to fill it in let the server drop bots.
 */
export function FeedbackForm({ url, version, accountEmail, now = Date.now, send = sendFeedback }: Props) {
  const opened = useRef(now())
  const [kind, setKind] = useState<FeedbackKind>('idea')
  const [message, setMessage] = useState('')
  const [includeEmail, setIncludeEmail] = useState(false)
  const [email, setEmail] = useState(accountEmail ?? '')
  const [contactOk, setContactOk] = useState(false)
  const [website, setWebsite] = useState('')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<SendResult | null>(null)
  const [sentWith, setSentWith] = useState<{ email: boolean; contactOk: boolean } | null>(null)
  const [error, setError] = useState<{ field: 'message' | 'email'; text: string } | null>(null)
  const messageField = useRef<HTMLTextAreaElement>(null)
  const emailField = useRef<HTMLInputElement>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!message.trim()) {
      setError({ field: 'message', text: 'Write a message first.' })
      messageField.current?.focus()
      return
    }
    if (includeEmail && !EMAIL_RE.test(email.trim())) {
      setError({ field: 'email', text: 'Enter your email address, like name@example.com, or untick “Include my email”.' })
      emailField.current?.focus()
      return
    }
    if (!url) return
    setError(null)
    setBusy(true)
    const r = await send(url, {
      kind,
      message: message.trim(),
      ...(includeEmail ? { email: email.trim(), contactOk } : {}),
      version,
      elapsedMs: Math.max(0, Math.round(now() - opened.current)),
      ...(website ? { website } : {}),
    })
    setBusy(false)
    setResult(r)
    if (r === 'sent') {
      setSentWith({ email: includeEmail, contactOk: includeEmail && contactOk })
      setMessage('')
    }
  }

  if (result === 'sent' && sentWith)
    return (
      <div className="feedback-sent">
        <output>
          <b>Thank you! Your feedback was sent.</b>
          <span className="small">
            {sentWith.email
              ? sentWith.contactOk
                ? 'We may email you about it. Your email is used only for that, and is never shared with anyone else.'
                : 'We won’t contact you, as you asked. Your email is never shared with anyone else.'
              : 'It was sent without your email, so nothing identifies you and it is never shared with anyone else.'}{' '}
            {KEPT}
          </span>
        </output>
        <button
          onClick={() => {
            setResult(null)
            setSentWith(null)
            opened.current = now()
          }}
        >
          Send more feedback
        </button>
      </div>
    )

  const left = FEEDBACK_MESSAGE_MAX - message.length
  return (
    <form className="feedback-form" onSubmit={(e) => void submit(e)} noValidate>
      <fieldset className="feedback-kind">
        <legend>What is it about?</legend>
        {FEEDBACK_KINDS.map((k) => (
          <label key={k.kind} className="toggle">
            <input type="radio" name="feedback-kind" value={k.kind} checked={kind === k.kind} onChange={() => setKind(k.kind)} />
            {k.short}
          </label>
        ))}
      </fieldset>

      <label className="feedback-label" htmlFor="feedback-message">
        Your message
      </label>
      <textarea
        id="feedback-message"
        ref={messageField}
        rows={5}
        maxLength={FEEDBACK_MESSAGE_MAX}
        value={message}
        placeholder={FEEDBACK_KINDS.find((k) => k.kind === kind)!.prompt}
        onChange={(e) => setMessage(e.target.value)}
        aria-invalid={error?.field === 'message' || undefined}
        aria-describedby={`feedback-count${error?.field === 'message' ? ' feedback-error' : ''}`}
      />
      <p id="feedback-count" className="muted small">
        {left} {left === 1 ? 'character' : 'characters'} left
      </p>

      <label className="toggle">
        <input
          type="checkbox"
          checked={includeEmail}
          onChange={(e) => {
            setIncludeEmail(e.target.checked)
            if (!e.target.checked) setContactOk(false)
          }}
        />
        Include my email
      </label>
      {includeEmail && (
        <div className="feedback-email">
          <label className="feedback-label" htmlFor="feedback-email">
            Your email
          </label>
          <input
            id="feedback-email"
            ref={emailField}
            type="email"
            autoComplete="email"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={error?.field === 'email' || undefined}
            aria-describedby={error?.field === 'email' ? 'feedback-error' : undefined}
          />
          <label className="toggle">
            <input type="checkbox" checked={contactOk} onChange={(e) => setContactOk(e.target.checked)} />
            OK to reach out to me about this
          </label>
        </div>
      )}
      <p className="muted small feedback-promise">{includeEmail ? PROMISE_WITH_EMAIL : PROMISE_ANONYMOUS}</p>

      {/* People never see or reach this field; bots that fill it in are dropped. */}
      <div className="feedback-hp" aria-hidden="true">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>

      {error && (
        <p id="feedback-error" className="field-error" role="alert">
          {error.text}
        </p>
      )}
      {result === 'full' && (
        <p className="field-error" role="alert">
          The feedback box is full for today. Please try again tomorrow.
        </p>
      )}
      {result === 'error' && (
        <p className="field-error" role="alert">
          Your feedback couldn’t be sent. Check your connection and try again in a little while.
        </p>
      )}
      {!url && <p className="muted small">Sending opens soon: the feedback service is still being set up.</p>}
      <div className="row">
        <button type="submit" className="primary" disabled={busy || !url}>
          {busy ? 'Sending…' : 'Send feedback'}
        </button>
      </div>
    </form>
  )
}
