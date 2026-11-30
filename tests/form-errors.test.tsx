// Form error states (#16): the wording and wiring of inline field messages.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ENTRY_TEXT_MAX, validateEntry } from '../src/calendarNotes'
import { accountErrorText } from '../src/cloud/errors'
import { Offline, ApiError } from '../src/cloud/savesClient'
import { DayPanel } from '../src/ui/DayPanel'
import { parseSaves } from '../src/save'

describe('validateEntry', () => {
  it('accepts text up to the limit and a good or empty time', () => {
    expect(validateEntry('x'.repeat(ENTRY_TEXT_MAX), '14:30')).toEqual({})
    expect(validateEntry('Dentist', '')).toEqual({})
  })
  it('asks for text instead of silently ignoring a blank entry', () => {
    expect(validateEntry('   ', '').text).toMatch(/Write something/)
  })
  it('says how far over the limit text is, and how to fix it', () => {
    const m = validateEntry('x'.repeat(ENTRY_TEXT_MAX + 3), '').text
    expect(m).toContain('3 characters over the 500-character limit')
    expect(m).toMatch(/Shorten/)
    expect(validateEntry('x'.repeat(ENTRY_TEXT_MAX + 1), '').text).toContain('1 character over')
  })
  it('explains a bad time, from the browser or a typed value', () => {
    expect(validateEntry('a', '25:99').time).toMatch(/like 14:30/)
    expect(validateEntry('a', '', true).time).toMatch(/like 14:30/)
  })
})

describe('account errors', () => {
  it('says what failed and what to do, without apologising', () => {
    expect(accountErrorText(new Offline(), 'the sync')).toMatch(/Check your connection, then try again/)
    expect(accountErrorText(new ApiError(503, null), 'deleting your account')).toContain('answered 503')
    expect(accountErrorText(new Error('boom'), 'the sync')).toContain('boom')
    expect(accountErrorText('?', 'the sync')).toBe('The sync didn’t finish. Try again.')
  })
})

describe('import errors', () => {
  it('say what was wrong with a file', () => {
    expect(() => parseSaves('not json', '2026-11-23')).toThrow(/not a save code .* or a \.json export/)
    expect(() => parseSaves('{"a":1}', '2026-11-23')).toThrow(/missing the data a campaign needs/)
  })
})

describe('day panel form', () => {
  it('is not natively validated, so our messages show, and has no silent length cap', () => {
    const html = renderToStaticMarkup(
      <DayPanel date="2026-03-18" entries={[]} campaigns={[]} notedBy={[]} canOpen={false} onOpen={() => {}} onClose={() => {}} onSave={() => {}} onDelete={() => {}} />,
    )
    expect(html).toContain('noValidate')
    expect(html).not.toContain('maxLength')
    expect(html).not.toContain('aria-invalid')
  })
})
