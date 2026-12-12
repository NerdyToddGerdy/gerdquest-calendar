// Settings → Feedback: the in-game form and how it sends. The server side
// (validation, bot checks, daily cap) is tested in infra/cdk/test/feedback.test.ts.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { feedbackSchema } from '@gerdquest/api-types/feedback'
import { sendFeedback } from '../src/feedback'
import { FeedbackForm, PROMISE_ANONYMOUS, PROMISE_WITH_EMAIL } from '../src/ui/FeedbackForm'

const body = { kind: 'idea' as const, message: 'Hi', version: '0.49.0', elapsedMs: 5000 }
const fakeFetch = (status: number | 'throw') => {
  const calls: [string, RequestInit][] = []
  const f = (async (url: string, init: RequestInit) => {
    calls.push([url, init])
    if (status === 'throw') throw new TypeError('offline')
    return new Response(null, { status })
  }) as unknown as typeof fetch
  return { f, calls }
}

describe('sendFeedback', () => {
  it('posts the message as plain text, with no credentials, to /v1/feedback', async () => {
    const { f, calls } = fakeFetch(204)
    expect(await sendFeedback('https://api.example', body, f)).toBe('sent')
    const [url, init] = calls[0]
    expect(url).toBe('https://api.example/v1/feedback')
    expect(init).toMatchObject({ method: 'POST', credentials: 'omit', headers: { 'content-type': 'text/plain;charset=UTF-8' } })
    expect(JSON.parse(String(init.body))).toEqual(body)
  })
  it('tells a full day apart from a failure', async () => {
    expect(await sendFeedback('u', body, fakeFetch(429).f)).toBe('full')
    expect(await sendFeedback('u', body, fakeFetch(400).f)).toBe('error')
    expect(await sendFeedback('u', body, fakeFetch('throw').f)).toBe('error')
  })
})

describe('FeedbackForm', () => {
  const html = renderToStaticMarkup(<FeedbackForm url="u" version="0.49.0" accountEmail="me@example.com" />)

  it('asks what it is about, for a message, and offers to include an email', () => {
    expect(html).toMatch(/<legend>What is it about\?<\/legend>/)
    expect(html.match(/type="radio"/g)).toHaveLength(3)
    expect(html).toMatch(/<label[^>]*for="feedback-message"[^>]*>Your message<\/label>/)
    expect(html).toContain('maxLength="1000"')
    expect(html).toContain('Include my email')
  })

  it('shows no email box or “OK to reach out” until “Include my email” is ticked', () => {
    expect(html).not.toContain('id="feedback-email"')
    expect(html).not.toContain('OK to reach out')
  })

  it('promises the feedback is never shared before anything is sent', () => {
    expect(html).toContain(PROMISE_ANONYMOUS)
    for (const p of [PROMISE_ANONYMOUS, PROMISE_WITH_EMAIL]) expect(p).toMatch(/never shared with anyone else.*deleted after 90 days/)
  })

  it('hides the bot trap from people and screen readers, and keeps it out of the tab order', () => {
    const trap = /<div class="feedback-hp" aria-hidden="true">.*?<\/div>/.exec(html)?.[0] ?? ''
    expect(trap).toContain('name="website"')
    expect(trap).toContain('tabindex="-1"')
  })

  it('sends only what the schema allows: never an email the player did not include', () => {
    expect(feedbackSchema.safeParse({ ...body, contactOk: true }).success).toBe(false)
    expect(feedbackSchema.safeParse({ ...body, email: 'me@example.com', contactOk: false }).success).toBe(true)
  })
})

describe('feedback stays in the game', () => {
  it('never falls back to email: no mailto link in the form, even when sending fails', async () => {
    const { readFileSync } = await import('node:fs')
    for (const f of ['src/feedback.ts', 'src/ui/Feedback.tsx', 'src/ui/FeedbackForm.tsx']) expect(readFileSync(f, 'utf8')).not.toMatch(/mailto:/)
  })

  it('still shows the form in a build without the feedback service, with sending turned off', async () => {
    const { FeedbackBody } = await import('../src/ui/Feedback')
    const { feedbackUrl } = await import('../src/feedback')
    expect(feedbackUrl).toBeNull()
    const html = renderToStaticMarkup(<FeedbackBody />)
    expect(html).toContain('Your message')
    expect(html).toContain('Sending opens soon')
    expect(html).toMatch(/<button type="submit"[^>]*disabled=""/)
  })
})
