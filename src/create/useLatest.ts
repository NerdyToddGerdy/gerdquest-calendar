import { useLayoutEffect, useRef } from 'react'

/**
 * The newest props, for work that finishes later. An upload takes seconds, and
 * the creator may type meanwhile: what it adds has to go onto the draft as it
 * is when the upload ends, not as it was when the file was picked. Null once
 * the editor has closed (another day, another section): its last props hold an
 * old draft by then, and saving onto that would undo everything since.
 */
export function useLatest<T>(value: T) {
  const ref = useRef<T | null>(value)
  useLayoutEffect(() => {
    ref.current = value
    return () => {
      ref.current = null
    }
  })
  return ref
}
