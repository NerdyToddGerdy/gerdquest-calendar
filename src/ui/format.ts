/** A signed number for stats and bonuses: "+2", "+0", "−1" (a true minus sign, not a hyphen). */
export const formatSigned = (n: number): string => (n >= 0 ? `+${n}` : `−${-n}`)
