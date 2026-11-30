// Analytics hook point (issue #21). Intentionally a no-op: GerdQuest Calendar
// has no analytics provider and sends nothing. When #21 decides on one, wire it
// here, in this single function, and every caller picks it up. Event names are
// short snake_case; props never include personal data (no email, no save data).
export function trackEvent(name: string, props: Record<string, string | number | boolean> = {}): void {
  void name
  void props
}
