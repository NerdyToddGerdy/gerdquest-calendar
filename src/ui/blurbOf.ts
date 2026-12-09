/** The card footer already names the rules, so a blurb's closing "Classic rules." / "Modern rules." is dropped. */
export function blurbOf(blurb: string): string {
  return blurb.replace(/\s*(Classic|Modern) rules\.?$/, '')
}
