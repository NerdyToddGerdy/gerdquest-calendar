// Month files carry the foes first met in them, so an assembled pack lists its
// definitions in a different order than the source. Compare them by id.
type WithContent = { content?: Record<string, { id: string }[] | undefined> }

export function contentById<T>(c: T): T {
  const content = (c as WithContent).content
  if (!content) return c
  const sorted = Object.fromEntries(Object.entries(content).map(([k, v]) => [k, v && [...v].sort((a, b) => a.id.localeCompare(b.id))]))
  return { ...c, content: sorted }
}
