// When a month of pages can't be downloaded mid-session (issue #95 follow-up),
// the desk says why those pages stay locked and offers a retry.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MonthsNotice } from '../src/ui/MonthsNotice'

describe('MonthsNotice', () => {
  it('shows nothing while downloads are fine', () => {
    expect(renderToStaticMarkup(<MonthsNotice error={null} onRetry={() => {}} />)).toBe('')
  })

  it('explains locked pages and offers Try again', () => {
    const html = renderToStaticMarkup(<MonthsNotice error="Failed to fetch" onRetry={() => {}} />)
    expect(html).toContain('aria-label="Pages not downloaded"')
    expect(html).toMatch(/stay locked for now/)
    expect(html).toMatch(/back online/)
    expect(html).toContain('>Try again</button>')
    // The raw network error isn't shown to players.
    expect(html).not.toContain('Failed to fetch')
  })
})
