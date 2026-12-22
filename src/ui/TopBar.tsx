import type { ReactNode } from 'react'

/**
 * The header across the game, the Bookshop and the creator page: the
 * wordmark (a house icon on phones) back to the start page, the views, and
 * the actions on the right. Each page brings its own views and actions; the
 * game's styles are in App.css, the creator page's in create.css.
 */
export function TopBar({ home, views, actions }: { home: string; views?: ReactNode; actions: ReactNode }) {
  return (
    <nav className="topbar" aria-label="Main">
      <a className="brand" href={home} title="Back to the start page">
        GerdQuest Calendar
      </a>
      <a className="home-link" href={home} aria-label="Back to the start page" title="Back to the start page">
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 11.5 12 4l9 7.5" />
          <path d="M5.5 10v9.5h13V10" />
          <path d="M10 19.5v-5h4v5" />
        </svg>
      </a>
      {views && <div className="view-switch">{views}</div>}
      <div className="row">{actions}</div>
    </nav>
  )
}

/** The Bookshop's mark: an open book. */
export function BookshopIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z" />
      <path d="M12 6.5v13" />
    </svg>
  )
}

/** The header's way into the campaign studio, for creators: a pen nib. */
export function StudioLink({ href = '../create/', current = false }: { href?: string; current?: boolean }) {
  return (
    <a className="new-btn studio-btn" href={href} aria-current={current ? 'page' : undefined} title="Studio: write and publish campaigns">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3.5 18.5 10 12 20.5 5.5 10z" />
        <path d="M12 20.5v-7" />
        <circle cx="12" cy="11.5" r="1.6" />
      </svg>
      <span className="new-label">Studio</span>
    </a>
  )
}
