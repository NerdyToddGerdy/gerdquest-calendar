// Whether scenes move: the characters' small idle motion and a page's weather.
// On unless the device asks for reduced motion or the player turns it off in
// Settings, and only while the scene is on screen.
import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'
import { readString, writeString } from '../storage'

const PREF_KEY = 'questender.motion'
const REDUCED = '(prefers-reduced-motion: reduce)'
const listeners = new Set<() => void>()
const reduced = () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED) : null)

/** The player's choice in Settings: on unless turned off. */
export const motionEnabled = (): boolean => readString(PREF_KEY) !== 'off'

export function setMotionEnabled(on: boolean) {
  writeString(PREF_KEY, on ? 'on' : 'off')
  listeners.forEach((l) => l())
}

function subscribe(l: () => void): () => void {
  const q = reduced()
  listeners.add(l)
  q?.addEventListener?.('change', l)
  return () => {
    listeners.delete(l)
    q?.removeEventListener?.('change', l)
  }
}

const allowed = () => motionEnabled() && !reduced()?.matches

/** True while the element may move: motion is allowed and it is on screen. `wanted` is false for a scene with nothing to move. */
export function useSceneMotion(ref: RefObject<Element | null>, wanted: boolean): boolean {
  const on = useSyncExternalStore(subscribe, allowed, () => false) && wanted
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (!on || !el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((entries) => setSeen(entries[entries.length - 1]!.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [ref, on])
  return on && seen
}
