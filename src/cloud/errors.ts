import { Offline } from './net'
import { ApiError } from './request'

/** What went wrong with a cloud request, in words that say what to do next. */
export function accountErrorText(e: unknown, what: string): string {
  if (e instanceof Offline) return `Couldn’t reach the save server, so ${what} didn’t finish. Check your connection, then try again.`
  if (e instanceof ApiError && e.api === 'saves') return `The save server answered ${e.status}, so ${what} didn’t finish. Try again in a minute.`
  const msg = e instanceof Error ? e.message : ''
  return msg ? `${msg} ${what[0].toUpperCase()}${what.slice(1)} didn’t finish. Try again.` : `${what[0].toUpperCase()}${what.slice(1)} didn’t finish. Try again.`
}
