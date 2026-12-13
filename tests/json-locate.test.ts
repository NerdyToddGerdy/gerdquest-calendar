// The Campaign JSON section places each pack problem in the editor's text.
import { describe, expect, it } from 'vitest'
import { locate, problemPath } from '../src/create/jsonLocate'

const text = JSON.stringify(
  { title: 'T', pages: [{ id: 'a', title: 'One' }, { id: 'b', combat: { enemies: ['x'] } }], content: { heroes: [{ id: 'wren', abilities: [] }] }, achievements: [{ id: 'win' }] },
  null,
  2,
)
const line = (p: string) => {
  const at = locate(text, problemPath(p))
  return at && text.slice(at.from, at.to)
}

describe('placing pack problems in the JSON', () => {
  it('follows schema paths, down to the field', () => expect(line('pages.1.combat.enemies: Too small')).toBe('"enemies": ['))
  it('stops at the deepest part that exists (a missing field marks its object)', () => expect(line('pages.0.text: Required')).toBe('{'))
  it('reads "page N (id)" as that day', () => expect(locate(text, problemPath('page 2 (b): unknown enemy "x"'))!.from).toBe(text.indexOf('{', text.indexOf('"id": "a"') + 20)))
  it('finds heroes and achievements by id', () => {
    expect(problemPath('hero wren: unknown ability "z"')).toEqual(['content', 'heroes', { id: 'wren' }])
    expect(text.slice(locate(text, problemPath('achievement win: no page "q"'))!.from).startsWith('{\n      "id": "win"')).toBe(true)
  })
  it('gives up quietly on text that is not JSON', () => expect(locate('{"pages": [', ['pages'])).toBeNull())
  it('reads the whole campaign for root problems', () => expect(problemPath('pageCount is 3 but the pack has 2 pages')).toEqual([]))
})
