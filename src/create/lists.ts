// List edits the studio's editors share.

/** Replace one element of a list. */
export const replaceAt = <T>(list: readonly T[], i: number, v: T): T[] => list.map((x, j) => (j === i ? v : x))
/** Drop one element of a list. */
export const removeAt = <T>(list: readonly T[], i: number): T[] => list.filter((_, j) => j !== i)
