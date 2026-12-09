import { describe, expect, it } from 'vitest'
import { blurbOf } from '../src/ui/blurbOf'

describe('blurbOf', () => {
  it('drops a trailing rules sentence', () => {
    expect(blurbOf('A story. Classic rules.')).toBe('A story.')
    expect(blurbOf('A story. Modern rules.')).toBe('A story.')
  })
  it('leaves other text alone', () => {
    expect(blurbOf('Very confusing rules, said the miners.')).toBe('Very confusing rules, said the miners.')
  })
})
