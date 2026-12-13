// Tags on rolls and abilities: an always-on ability adds its bonus to a roll
// that shares one of its tags (engine/checks.ts).

/** Words separated by commas, trimmed, without blanks or repeats. */
export const parseTags = (text: string) => [...new Set(text.split(',').map((x) => x.trim()).filter(Boolean))]

/** Roll tags the built-in campaigns and abilities use. Any word works, as long as a roll and an ability share it. */
export const COMMON_ROLL_TAGS = ['lockpick', 'stealth', 'perception', 'lore', 'social', 'physical', 'travel', 'tech', 'piloting'] as const

/** The roll tags hint: how tags work, and the tags this campaign's abilities look for. */
export function rollTagsHint(abilityTags: readonly string[] = []): string {
  const own = abilityTags.length ? `This campaign's abilities look for: ${abilityTags.join(', ')}.` : `Common ones: ${COMMON_ROLL_TAGS.join(', ')}.`
  return `Words separated by commas. A hero's always-on ability with a matching tag adds its bonus to this roll. ${own}`
}
