/** The game's views, in the order the header shows them (src/ui/TopBar.tsx). */
export const VIEWS = [
  ['day', 'Day'],
  ['calendar', 'Calendar'],
  ['shelf', 'Shelf'],
] as const
export type View = (typeof VIEWS)[number][0]
