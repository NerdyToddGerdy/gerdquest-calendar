// A pack from storage may name scene art the app doesn't have yet (issue #90):
// it draws the generic fallback instead of breaking the page.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Scene as SceneKind } from '@questender/engine/types'
import { Scene } from '../src/ui/Scene'
import { drawableScene, FALLBACK_SCENE } from '../src/ui/sceneSkies'

describe('unknown scene art', () => {
  it('falls back to the generic scene, and keeps known ones', () => {
    expect(drawableScene('brand_new_place')).toBe(FALLBACK_SCENE)
    expect(drawableScene('constructor')).toBe(FALLBACK_SCENE)
    expect(drawableScene('ss_village')).toBe('ss_village')
  })

  it('renders instead of throwing', () => {
    const html = renderToStaticMarkup(<Scene scene={'brand_new_place' as SceneKind} icons={[]} found={[]} disabled onFind={() => {}} />)
    expect(html).toContain(`sky-${FALLBACK_SCENE}`)
  })
})

describe('uploaded page images', () => {
  it('draw the page\'s scene when the app has no assets host', () => {
    const image = { key: `img/${'b'.repeat(64)}.webp`, alt: 'A harbour at dusk' }
    const html = renderToStaticMarkup(<Scene scene="harbor" image={image} icons={[]} found={[]} disabled onFind={() => {}} />)
    expect(html).not.toContain('<img')
    expect(html).toContain('sky-harbor')
  })
})
