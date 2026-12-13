// Where a pack problem sits in the campaign JSON text, so the editor can mark
// it and jump to it. Problems name a place two ways: a schema path
// ("pages.3.combat.enemies: …") or words ("page 4 (gate): …", "hero wren: …",
// "achievement first-blood: …").

/** One step of a path: a key, an index, or "the list entry with this id". */
export type Step = string | number | { id: string }

/** The path a problem names, or [] for the whole campaign. */
export function problemPath(problem: string): Step[] {
  let m = /^page (\d+) \(/.exec(problem)
  if (m) return ['pages', Number(m[1]) - 1]
  m = /^(hero|member|achievement) ([^\s:]+)/.exec(problem)
  if (m) {
    const list = { hero: ['content', 'heroes'], member: ['content', 'members'], achievement: ['achievements'] }[m[1] as 'hero' | 'member' | 'achievement']
    return [...list, { id: m[2]! }]
  }
  m = /^([\w$-]+(?:\.[\w$-]+)*): /.exec(problem)
  if (!m || m[1] === '(root)') return []
  return m[1]!.split('.').map((k) => (/^\d+$/.test(k) ? Number(k) : k))
}

interface Node {
  from: number
  to: number
  /** Where the key starts, for an object member (the line to mark). */
  keyFrom?: number
  kids?: Map<string | number, Node>
  /** For an object: its "id" member's value, when it's a string. */
  id?: string
}

/** Parse JSON keeping each value's place; null when the text isn't JSON. */
function parse(text: string): Node | null {
  let i = 0
  const ws = () => {
    while (i < text.length && ' \t\n\r'.includes(text[i]!)) i++
  }
  const str = (): string => {
    const start = i
    i++
    while (i < text.length && text[i] !== '"') i += text[i] === '\\' ? 2 : 1
    i++
    return JSON.parse(text.slice(start, i)) as string
  }
  const value = (): Node => {
    ws()
    const from = i
    const c = text[i]
    if (c === '{') {
      i++
      const kids = new Map<string | number, Node>()
      let id: string | undefined
      ws()
      if (text[i] === '}') i++
      else
        for (;;) {
          ws()
          const keyFrom = i
          if (text[i] !== '"') throw new Error('key')
          const k = str()
          ws()
          if (text[i++] !== ':') throw new Error(':')
          const v = value()
          v.keyFrom = keyFrom
          kids.set(k, v)
          if (k === 'id' && text[v.from] === '"') id = JSON.parse(text.slice(v.from, v.to)) as string
          ws()
          if (text[i] === ',') i++
          else if (text[i] === '}') {
            i++
            break
          } else throw new Error('}')
        }
      return { from, to: i, kids, id }
    }
    if (c === '[') {
      i++
      const kids = new Map<string | number, Node>()
      ws()
      if (text[i] === ']') i++
      else
        for (let n = 0; ; n++) {
          kids.set(n, value())
          ws()
          if (text[i] === ',') i++
          else if (text[i] === ']') {
            i++
            break
          } else throw new Error(']')
        }
      return { from, to: i, kids }
    }
    if (c === '"') {
      str()
      return { from, to: i }
    }
    const m = /^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(text.slice(i, i + 40))
    if (!m) throw new Error('value')
    i += m[0].length
    return { from, to: i }
  }
  try {
    const root = value()
    ws()
    return i === text.length ? root : null
  } catch {
    return null
  }
}

/**
 * The place in `text` a path points at: the deepest part of it that exists
 * (a missing field marks the object that should have it). From the key, so
 * the mark lands on the line a person reads.
 */
export function locate(text: string, path: Step[]): { from: number; to: number } | null {
  const root = parse(text)
  if (!root) return null
  let at = root
  for (const step of path) {
    const kids = at.kids
    if (!kids) break
    const next = typeof step === 'object' ? [...kids.values()].find((k) => k.id === step.id) : kids.get(step)
    if (!next) break
    at = next
  }
  const from = at.keyFrom ?? at.from
  // Mark one line at most: a whole day would paint half the file.
  const eol = text.indexOf('\n', from)
  return { from, to: Math.min(at.to, eol < 0 ? text.length : eol) }
}
