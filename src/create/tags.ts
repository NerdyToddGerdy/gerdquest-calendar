// Tags on rolls and abilities: an always-on ability adds its bonus to a roll
// that shares one of its tags (engine/checks.ts).

/** Words separated by commas, trimmed, without blanks or repeats. */
export const parseTags = (text: string) => [...new Set(text.split(',').map((x) => x.trim()).filter(Boolean))]

/** Roll tags the built-in campaigns and abilities use. Any word works, as long as a roll and an ability share it. */
export const COMMON_ROLL_TAGS = ['lockpick', 'stealth', 'perception', 'lore', 'social', 'physical', 'travel', 'tech', 'piloting'] as const

/** A tag as typed into the picker, tidied: no commas or spaces round it. '' when nothing is left. */
export const tidyTag = (typed: string) => typed.replace(/,/g, ' ').trim()

/** Every tag the campaign's rolls use, in the order they first appear. */
export function rollTagsIn(pages: readonly { steps: readonly { options: readonly { check?: { tags?: readonly string[] } }[] }[] }[]): string[] {
  return [...new Set(pages.flatMap((p) => p.steps.flatMap((s) => s.options.flatMap((o) => o.check?.tags ?? []))))]
}

/**
 * The tags to offer in a tag picker: the ones that matter most first, each
 * with a note saying where it's used, then the common ones.
 */
export function tagOptions(groups: readonly (readonly [tags: readonly string[], note: string])[]): (readonly [string, string, string?])[] {
  const seen = new Set<string>()
  const out: (readonly [string, string, string?])[] = []
  for (const [tags, note] of [...groups, [COMMON_ROLL_TAGS, ''] as const])
    for (const t of tags)
      if (!seen.has(t)) {
        seen.add(t)
        out.push(note ? [t, t, note] : [t, t])
      }
  return out
}

/** The roll tags hint: how tags work, and the tags this campaign's abilities look for. */
export function rollTagsHint(abilityTags: readonly string[] = []): string {
  const own = abilityTags.length ? `This campaign's abilities look for: ${abilityTags.join(', ')}.` : `Common ones: ${COMMON_ROLL_TAGS.join(', ')}.`
  return `Pick tags, or type a new one. A hero's always-on ability with a matching tag adds its bonus to this roll. ${own}`
}
