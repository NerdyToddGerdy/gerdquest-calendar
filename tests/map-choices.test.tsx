// @vitest-environment node
// Map choices (pack format 4): an option with a spot (`at`) also shows as a
// pin on the page's picture, picked exactly like its button. Uses a test-only
// campaign built from the tutorial's pages, so nothing here depends on any
// written story.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { campaign, registerCampaign } from '@questender/engine/campaign'
import { KNOWN_IDS } from '@questender/engine/content'
import { BUNDLED_CATALOG } from '@questender/engine/content/bundled'
import { PACK_FORMAT } from '@questender/engine/packFormat'
import { PackError, parsePack } from '@questender/engine/packSchema'
import { reduce } from '@questender/engine/state'
import type { Campaign, Day, GameState } from '@questender/engine/types'
import { withSpot } from '../src/create/mapSpots'
import { mapPlaces } from '../src/ui/mapPlaces'
import { Scene } from '../src/ui/Scene'
import { newRun } from './helpers/play'

const json = <T,>(x: T): T => JSON.parse(JSON.stringify(x))
void BUNDLED_CATALOG

/** A crossroads: pick one of three places (one needs a flag), then a camp to visit. */
const MAP_PAGE: Partial<Day> = {
  steps: [
    {
      title: 'Where to?',
      options: [
        { label: 'The north road', result: 'Cold wind.', at: { x: 20, y: 30 } },
        { label: 'The south ford', result: 'Wet boots.', at: { x: 70, y: 80 } },
        { label: 'The old mine', result: 'Dark.', at: { x: 50, y: 50 }, requires: 'maptest_lamp' },
        { label: 'Stay put', result: 'Nothing happens.' },
      ],
    },
    { options: [{ label: 'Make camp', result: 'A quiet night.', at: { x: 10, y: 90 } }] },
  ],
}

function mapPack(): Campaign {
  const c = json(campaign('tutorial'))
  const first = { ...c.pages[0]!, ...json(MAP_PAGE), combat: undefined, dogfight: undefined, shop: undefined, icons: undefined, anyOrder: undefined }
  return { ...c, id: 'maptest', title: 'Map test', tutorial: undefined, packFormat: PACK_FORMAT, pages: [first, ...c.pages.slice(1)] }
}
const pack = mapPack()
registerCampaign(pack)

const picks: [number, number][] = []
const placesOf = (s: GameState) => mapPlaces(s, pack.pages[0]!, 'ABCDEFG', (st, op) => picks.push([st, op]))

describe('map choices: pack format', () => {
  it('accepts spots on options in pack format 4', () => {
    expect(PACK_FORMAT).toBeGreaterThanOrEqual(4)
    expect(() => parsePack(json(pack), KNOWN_IDS, 'maptest')).not.toThrow()
  })

  it('asks for pack format 4, and keeps spots on the picture', () => {
    expect(() => parsePack({ ...json(pack), packFormat: 3 }, KNOWN_IDS, 'maptest')).toThrow(/map choices need packFormat 4/)
    const off = json(pack)
    off.pages[0]!.steps[0]!.options[0]!.at = { x: 120, y: 30 }
    expect(() => parsePack(off, KNOWN_IDS, 'maptest')).toThrow(PackError)
  })
})

describe('map choices in the game', () => {
  it('pin every shown option with a spot: letters for a pick, the step number for a single option', () => {
    const s = newRun('maptest')
    const places = placesOf(s)
    expect(places.map((p) => [p.mark, p.label, p.disabled])).toEqual([
      ['A', 'The north road', false],
      ['B', 'The south ford', false],
      ['C', 'The old mine', true], // needs a flag this run hasn't got
      ['2', 'Make camp', true], // step 1 comes first
    ])
    places[1]!.onPick()
    expect(picks.at(-1)).toEqual([0, 1])
  })

  it('keep only the chosen place once a step is picked, marked as visited', () => {
    let s = newRun('maptest')
    s = reduce(s, { type: 'CHOOSE', step: 0, option: 1 })
    const places = placesOf(s)
    expect(places.map((p) => [p.label, p.visited, p.disabled])).toEqual([
      ['The south ford', true, true],
      ['Make camp', false, false],
    ])
  })

  it('draw pins on the scene, as a mouse shortcut beside the buttons', () => {
    const s = newRun('maptest')
    const html = renderToStaticMarkup(<Scene scene="harbor" icons={[]} found={[]} disabled={false} onFind={() => {}} places={placesOf(s)} />)
    expect(html.match(/class="map-pin /g)).toHaveLength(4)
    expect(html).toContain('left:20%;top:30%')
    expect(html).toContain('title="The south ford"')
    expect(html).toMatch(/tabindex="-1" aria-hidden="true"/)
  })
})

describe('map choices in the studio', () => {
  it('set and take off an option\'s spot', () => {
    const day = json(pack.pages[0]!)
    const placed = withSpot(day, 0, 3, { x: 5, y: 6 })
    expect(placed.steps[0]!.options[3]!.at).toEqual({ x: 5, y: 6 })
    expect(placed.steps[0]!.options[0]!.at).toEqual({ x: 20, y: 30 })
    expect(withSpot(placed, 0, 3, undefined).steps[0]!.options[3]!.at).toBeUndefined()
  })
})
