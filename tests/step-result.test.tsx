// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { StepResult } from '../src/ui/DayView'

const html = (text: string) => renderToStaticMarkup(<StepResult text={text} />)
const plain = (s: string) => s.replace(/<[^>]+>/g, '')

describe('StepResult', () => {
  it('shows the roll as a small label and what happened as the story', () => {
    const out = html('You rolled 14. A clean passage.')
    expect(out).toContain('<span class="result-roll ">You rolled 14.</span>')
    expect(out).toContain('<span class="result-story">A clean passage.</span>')
    // Read aloud (or copied), it is still the one sentence it was.
    expect(plain(out)).toBe('You rolled 14. A clean passage.')
  })

  it('marks a natural 1', () => {
    const out = html('Natural 1 — automatic failure. The rope snaps.')
    expect(out).toContain('class="result-roll nat1">Natural 1 — automatic failure.</span>')
    expect(out).toContain('<span class="result-story">The rope snaps.</span>')
  })

  it('shows a result with no roll as story alone', () => {
    const out = html('You wave, and the boats wave back.')
    expect(out).not.toContain('result-roll')
    expect(plain(out)).toBe('You wave, and the boats wave back.')
  })
})
