import { describe, expect, it } from 'vitest'
import { formatCompactSpan } from '../src/ui/format'

describe('formatCompactSpan', () => {
  it('drops the year in the current year', () => {
    expect(formatCompactSpan('2026-03-14', '2026-03-15', 2026)).toBe('Mar 14–15')
    expect(formatCompactSpan('2026-03-16', '2026-03-16', 2026)).toBe('Mar 16')
  })
  it('keeps the year otherwise', () => {
    expect(formatCompactSpan('2025-03-14', '2025-03-15', 2026)).toBe('Mar 14–15, 2025')
  })
  it('handles cross-month and cross-year ranges', () => {
    expect(formatCompactSpan('2026-03-31', '2026-04-01', 2026)).toBe('Mar 31 – Apr 1')
    expect(formatCompactSpan('2026-12-31', '2027-01-01', 2026)).toBe('Dec 31, 2026 – Jan 1, 2027')
  })
})
