// Bringing a fresh result into view: after Accept result on a roll, or when a
// fight ends, the outcome is the point of the page, so the page moves to it.
// Only for results that just happened; a page opened with its results already
// there stays where it is.
import { useEffect, useRef, useState } from 'react'

/** Scroll `el` to the middle of the screen unless it is already fully in view, and move focus to it (for screen readers). */
export function revealElement(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  const inView = r.top >= 0 && r.bottom <= (window.innerHeight || document.documentElement.clientHeight)
  if (!inView) {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
  }
  el.focus({ preventScroll: true })
}

/** A ref for a result element: when `reveal` is true as it appears (or turns true later), it is brought into view. */
export function useReveal<T extends HTMLElement>(reveal: boolean) {
  const ref = useRef<T>(null)
  useEffect(() => {
    if (reveal && ref.current) revealElement(ref.current)
  }, [reveal])
  return ref
}

/** True from the render where `cond` turns from false to true (not when it starts out true), until it turns false. */
export function useBecameTrue(cond: boolean): boolean {
  const [prev, setPrev] = useState(cond)
  const [fresh, setFresh] = useState(false)
  if (cond !== prev) {
    setPrev(cond)
    setFresh(cond)
  }
  return fresh
}

/** The step whose roll was just accepted: the step that was rolling on the last render and no longer is. */
export function useJustRolled(rollingStep: number | null): number | null {
  const [prev, setPrev] = useState(rollingStep)
  const [done, setDone] = useState<number | null>(null)
  if (rollingStep !== prev) {
    setPrev(rollingStep)
    setDone(rollingStep === null ? prev : null)
  }
  return done
}
