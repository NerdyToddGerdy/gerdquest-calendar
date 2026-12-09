// Tips and toasts give way to each other (#170, #171, #172).
import { afterEach, expect, test, vi } from 'vitest'
import { tipsBlocked, toastsHeld } from '../src/ui/overlayState'

/** A page with only the given selectors on screen. */
function page(...present: string[]) {
  vi.stubGlobal('document', { querySelector: (sel: string) => (sel.split(',').some((s) => present.includes(s.trim())) ? {} : null) })
}

afterEach(() => vi.unstubAllGlobals())

test('toasts wait while a tutorial tip or a pending roll is on screen', () => {
  page()
  expect(toastsHeld()).toBe(false)
  page('.tour-tip')
  expect(toastsHeld()).toBe(true)
  page('.roll-panel')
  expect(toastsHeld()).toBe(true)
})

test('tips step aside for notes, the journal, the token menu and dialogs', () => {
  page('.hero-sheet')
  expect(tipsBlocked()).toBe(false)
  for (const sel of ['.day.notes', '.journal', '.token-menu', '[role="dialog"]']) {
    page(sel)
    expect(tipsBlocked()).toBe(true)
  }
})
