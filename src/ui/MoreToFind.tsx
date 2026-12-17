// The last tile of a locked list: "+N more to find" opens the rest in place,
// and "Show fewer" folds them away again.
import { useState, type ReactNode } from 'react'

/** `className`: the list's own locked-item class (token tiles by default). */
export function MoreToFind({ count, children, className = 'token-opt locked' }: { count: number; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false)
  if (count === 0) return null
  const cls = `${className} more-to-find`
  return (
    <>
      {open && children}
      <li className={cls}>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="token-q" aria-hidden="true">
            {open ? '−' : '???'}
          </span>
          <small>{open ? 'Show fewer' : `+${count} more to find`}</small>
        </button>
      </li>
    </>
  )
}
