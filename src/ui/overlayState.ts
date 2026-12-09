// What is on screen right now, read from the page, so tips and toasts can give way to each other.

/** True while something else owns the screen: the notes or journal, the token menu, or a dialog. */
export function tipsBlocked(): boolean {
  return !!document.querySelector('.day.notes, .journal, .token-menu, [role="dialog"]')
}

/** Something is open that a toast must not cover or compete with: a tutorial tip, or a roll waiting to be accepted. */
export function toastsHeld(): boolean {
  return !!document.querySelector('.tour-tip, .roll-panel')
}
