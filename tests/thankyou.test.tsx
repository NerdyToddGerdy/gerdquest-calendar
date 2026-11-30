// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { setSignInWelcome, takeSignInWelcome, welcomeFor, welcomeLines } from '../src/cloud/welcome'
import { ThankYou } from '../src/ui/ThankYou'

const changes = (slots: string[]) => ({ slots, removed: [] })

describe('sign-in welcome', () => {
  it('counts campaigns brought in and backed up after a clean first sync', () => {
    const w = welcomeFor(changes(['a', 'b']), 'idle', 5)
    expect(w).toEqual({ synced: true, broughtIn: 2, backedUp: 3 })
    const text = welcomeLines(w).join(' ')
    expect(text).toContain('2 campaigns from your other devices')
    expect(text).toContain('3 campaigns on this desk are backed up')
    expect(text).toContain('your desk will match')
  })
  it('uses singular and handles an empty desk', () => {
    expect(welcomeLines(welcomeFor(changes([]), 'idle', 1)).join(' ')).toContain('1 campaign on this desk is backed up')
    expect(welcomeLines(welcomeFor(changes([]), 'idle', 0)).join(' ')).toContain('will back up on their own')
  })
  it('does not claim a backup when the first sync did not finish or failed', () => {
    for (const w of [welcomeFor(null, 'syncing', 4), welcomeFor(changes([]), 'offline', 4)]) {
      expect(w.synced).toBe(false)
      expect(w.backedUp).toBeNull()
      expect(welcomeLines(w).join(' ')).toContain('hasn’t finished')
    }
  })
  it('is taken once, so a reload shows nothing', () => {
    setSignInWelcome(welcomeFor(changes([]), 'idle', 0))
    expect(takeSignInWelcome()).not.toBeNull()
    expect(takeSignInWelcome()).toBeNull()
  })
})

describe('ThankYou', () => {
  it('is a named dialog with the confirmation and next steps', () => {
    const html = renderToStaticMarkup(
      <ThankYou kind="sign_in" title="You’re signed in" lines={['One.', 'Two.']} primary={{ label: 'Back to your desk', onClick() {} }} secondary={{ label: 'Start a campaign', onClick() {} }} onClose={() => {}} />,
    )
    expect(html).toContain('role="dialog"')
    expect(html).toContain('aria-label="You’re signed in"')
    expect(html).toContain('<p>One.</p>')
    expect(html).toContain('Back to your desk')
    expect(html).toContain('Start a campaign')
  })
})
