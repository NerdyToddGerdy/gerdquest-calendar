// The campaign studio's page (src/create): each editor renders from a draft,
// with the weekday picker, the calendar of days and the review gate. The model
// behind it is tested in studio-model.test.ts; the API in infra/cdk/test/studio.test.ts.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AchievementsSection } from '../src/create/AchievementsSection'
import { BestiarySection } from '../src/create/BestiarySection'
import { CampaignSection } from '../src/create/CampaignSection'
import { CharactersSection } from '../src/create/CharactersSection'
import { CheckSection } from '../src/create/CheckSection'
import { DaysSection } from '../src/create/DaysSection'
import { datePages, emptyPack, newDay, newEnemy, newHero, setAction } from '../src/create/model'
import { Studio } from '../src/create/Studio'

const noop = () => {}
function week() {
  let p = emptyPack('Seven Doors', '2026-12-12')
  for (let i = 0; i < 6; i++) p = { ...p, pages: [...p.pages, newDay(p)] }
  p.pages[2] = setAction(p.pages[2]!, 'combat', 'thug')
  return datePages(p, { year: 2027, startWeekday: 3, weekendPages: false })
}
const choices = { items: [['ration', 'Ration'] as const], heroes: [], enemies: [['thug', 'Thug'] as const], craft: [] }

describe('campaign studio page', () => {
  it('says so when the studio is not switched on (no studio API in this build)', () => {
    expect(renderToStaticMarkup(<Studio />)).toContain('isn')
  })

  it('picks the start weekday, with every day of the week offered', () => {
    const html = renderToStaticMarkup(<CampaignSection pack={week()} onChange={noop} />)
    expect(html).toContain('Start day of the week')
    for (const d of ['Sunday', 'Monday', 'Wednesday', 'Saturday']) expect(html).toContain(d)
    expect(html).toContain('7 days, starting Wednesday 2027-01-06')
  })

  it('shows the days on their real weekdays, with what the player does', () => {
    const html = renderToStaticMarkup(<DaysSection pack={week()} onChange={noop} choices={choices} client={null} />)
    expect(html.match(/st-cal-day">(\w+)</g)!.map((m) => m.slice(12, -1))).toEqual(['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'])
    expect(html).toContain('Combat')
    expect(html).toContain('What the player does')
    expect(html).toContain('Uploading needs the studio server')
  })

  it('gives every hero and foe a picture, with its description', () => {
    const key = `img/${'d'.repeat(64)}.webp`
    const p = week()
    p.content = { ...p.content, heroes: [{ ...newHero('h1', 'Wren'), image: { key, alt: 'Wren at the door' } }], enemies: [newEnemy('f1', 'Gnasher')] }
    const heroes = renderToStaticMarkup(<CharactersSection pack={p} onChange={noop} baseHeroes={[]} client={null} />)
    expect(heroes).toContain('Picture')
    expect(heroes).toContain('value="Wren at the door"')
    expect(heroes).toContain('Take the picture off')
    const foes = renderToStaticMarkup(<BestiarySection pack={p} onChange={noop} client={null} />)
    expect(foes).toContain('Picture')
    expect(foes).toContain('Uploading needs the studio server')
  })

  it('offers every unlock point for achievements', () => {
    const p = { ...week(), achievements: [{ id: 'one', name: 'One', hint: 'h', text: 't', when: { kind: 'finish' as const } }] }
    const html = renderToStaticMarkup(<AchievementsSection pack={p} onChange={noop} />)
    expect(html).toContain('One (Finish the campaign)')
  })

  it('holds back review while there are problems, and words them for people', () => {
    const draft = { id: 'x'.repeat(22), title: 'T', status: 'draft' as const, revision: 1, problems: 1, updated: '' }
    const html = renderToStaticMarkup(<CheckSection problems={['pages.0.title: Too small']} draft={draft} saved busy={false} onSubmit={noop} savedPack={{}} />)
    expect(html).toContain('Day 1, title: Too small')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Send for review/)
    expect(html).toContain('Fix the problems above first')
  })
})
