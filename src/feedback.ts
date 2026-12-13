// In-game feedback: the form sends the message to our own AWS feedback
// service (VITE_FEEDBACK_URL, see api-types/feedback); nothing goes by email.
// A build without the URL still shows the form, with sending turned off.
import type { FeedbackKind, FeedbackRequest } from '@gerdquest/api-types/feedback'
import { inPlaytest } from './playtestMode'

export type { FeedbackKind }

/** The feedback endpoint's base URL, or null when this build has none (the form shows, but can't send), and in the play-test frame. */
export const feedbackUrl: string | null = inPlaytest() ? null : (import.meta.env.VITE_FEEDBACK_URL as string | undefined)?.replace(/\/+$/, '') || null

export const FEEDBACK_KINDS: { kind: FeedbackKind; label: string; short: string; prompt: string }[] = [
  { kind: 'idea', label: 'Share an idea', short: 'An idea', prompt: 'What would you like to see in the Calendar?' },
  { kind: 'problem', label: 'Report a problem', short: 'A problem', prompt: 'What happened, and what did you expect? Which campaign and page, if it was in a story?' },
  { kind: 'other', label: 'Anything else', short: 'Something else', prompt: 'What’s on your mind?' },
]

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
