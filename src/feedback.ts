// Feedback from Settings: plain email links to the site's one public contact
// address (#22). The player's own mail app opens with a subject and a short
// prompt filled in; nothing is sent or stored by the game, so this costs
// nothing to run and needs no server. The only detail added is the app
// version, which the player can see (and delete) before sending.

export const CONTACT_EMAIL = 'toadimous+calendarquest@gmail.com'

export type FeedbackKind = 'idea' | 'problem' | 'other'

export const FEEDBACK_KINDS: { kind: FeedbackKind; label: string; subject: string; prompt: string }[] = [
  { kind: 'idea', label: 'Share an idea', subject: 'Idea', prompt: 'What would you like to see in the Calendar?' },
  { kind: 'problem', label: 'Report a problem', subject: 'Problem', prompt: 'What happened, and what did you expect? Which campaign and page, if it was in a story?' },
  { kind: 'other', label: 'Anything else', subject: 'Feedback', prompt: 'What’s on your mind?' },
]

/** A mailto: link for one kind of feedback, with the subject and a prompt filled in. */
export function feedbackHref(kind: FeedbackKind, version: string): string {
  const k = FEEDBACK_KINDS.find((f) => f.kind === kind)!
  const subject = `GerdQuest Calendar ${k.subject} (v${version})`
  const body = `${k.prompt}\n\n\n\n—\nGerdQuest Calendar v${version}`
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
}
