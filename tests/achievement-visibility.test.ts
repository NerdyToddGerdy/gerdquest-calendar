// The shelf only lists a campaign's own achievements while a run of it is on
// the desk, or once earned: no achievements for campaigns you aren't playing.
import { describe, expect, it } from 'vitest'
import { allAchievements, shownAchievements } from '@questender/engine/achievements'

const ids = (active: string[], earned: string[] = []) => shownAchievements(active, new Set(earned)).map((a) => a.id)

describe('shownAchievements', () => {
  it('tags every campaign-specific achievement with its campaign', () => {
    const tagged = new Map(allAchievements().map((a) => [a.id, a.campaign]))
    expect(tagged.get('jy-every-page')).toBe('newyear')
    expect(tagged.get('jy-resolutions')).toBe('newyear')
    expect(tagged.get('jy-back-next-year')).toBe('newyear')
    expect(tagged.get('every-door')).toBe('santa')
    expect(tagged.get('nice-list')).toBe('santa')
    expect(tagged.get('back-next-year')).toBe('santa')
    expect(tagged.get('both-roads')).toBe('verdant')
    expect(tagged.get('finish-newyear')).toBe('newyear')
    expect(tagged.get('first-light')).toBeUndefined()
  })

  it('hides a campaign’s achievements while it isn’t on the desk', () => {
    const shown = ids(['emberroad'])
    expect(shown).not.toContain('jy-every-page')
    expect(shown).not.toContain('finish-newyear')
    expect(shown).not.toContain('every-door')
    expect(shown).toContain('finish-emberroad')
    // Desk-wide ones always show.
    expect(shown).toContain('first-light')
    expect(shown).toContain('every-road')
  })

  it('shows them while a run is on the desk', () => {
    const shown = ids(['newyear'])
    for (const id of ['jy-every-page', 'jy-resolutions', 'jy-back-next-year', 'finish-newyear']) expect(shown).toContain(id)
  })

  it('keeps an earned achievement on the shelf after its campaign leaves the desk', () => {
    const shown = ids([], ['jy-resolutions'])
    expect(shown).toContain('jy-resolutions')
    expect(shown).not.toContain('jy-every-page')
  })

  it('with an empty desk, shows only the desk-wide achievements', () => {
    expect(shownAchievements([], new Set()).every((a) => !a.campaign)).toBe(true)
  })
})
