// Feedback from Settings. With the feedback service configured
// (VITE_FEEDBACK_URL), an in-game form sends the message to our own AWS
// endpoint (see api-types/feedback). Without it, plain email links to the
// site's one public contact address (#22) are shown instead.
import type { FeedbackKind, FeedbackRequest } from '@gerdquest/api-types/feedback'

export type { FeedbackKind }

export const FEEDBACK_EMAIL = 'gerdquestcalendar@gmail.com'

/** The feedback endpoint's base URL, or null when this build has none (the email links show instead). */
export const feedbackUrl: string | null = (import.meta.env.VITE_FEEDBACK_URL as string | undefined)?.replace(/\/+$/, '') || null

export const FEEDBACK_KINDS: { kind: FeedbackKind; label: string; short: string; subject: string; prompt: string }[] = [
  { kind: 'idea', label: 'Share an idea', short: 'An idea', subject: 'Idea', prompt: 'What would you like to see in the Calendar?' },
  { kind: 'problem', label: 'Report a problem', short: 'A problem', subject: 'Problem', prompt: 'What happened, and what did you expect? Which campaign and page, if it was in a story?' },
  { kind: 'other', label: 'Anything else', short: 'Something else', subject: 'Feedback', prompt: 'What’s on your mind?' },
]

/** A mailto: link for one kind of feedback, with the subject and a prompt filled in. */
export function feedbackHref(kind: FeedbackKind, version: string): string {
  const k = FEEDBACK_KINDS.find((f) => f.kind === kind)!
  const subject = `GerdQuest Calendar ${k.subject} (v${version})`
  const body = `${k.prompt}\n\n\n\n—\nGerdQuest Calendar v${version}`
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}

export type SendResult = 'sent' | 'full' | 'error'

/**
 * Send one message. text/plain keeps it a "simple" request (no CORS
 * preflight); no cookies or credentials go with it.
 */
export async function sendFeedback(url: string, body: FeedbackRequest, doFetch: typeof fetch = fetch): Promise<SendResult> {
  try {
    const res = await doFetch(`${url}/v1/feedback`, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'content-type': 'text/plain;charset=UTF-8' },
      credentials: 'omit',
      mode: 'cors',
    })
    if (res.status === 204 || res.ok) return 'sent'
    if (res.status === 429) return 'full'
    return 'error'
  } catch {
    return 'error'
  }
}
