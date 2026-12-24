import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import type { Progress } from '@questender/engine/progress'
import { account, useAccount } from '../cloud'
import { creatorRequestSent, creatorRequestsOn } from '../cloud/creatorRequest'
import { CreatorRequestDialog } from './lazyScreens'
import { APP_VERSION } from '../appVersion'
import { nextUnlock, shareHighlight, titleFor } from '@questender/engine/rank'
import { useRank } from '../rank/RankContext'
import { RankedToken } from './rank/RankRing'
import { rankLabel } from './rank/rankHelpers'
import { Token } from './Token'
import { avatarName, borderName, tokenLabel } from './tokenNames'

interface Props {
  token: Progress['token']
  /** There are release notes the player hasn't opened yet. */
  news: boolean
  onCustomize: () => void
  onSettings: () => void
  onNews: () => void
}

const icons: Record<'customize' | 'share' | 'settings' | 'news' | 'create' | 'signIn' | 'signOut', ReactNode> = {
  // A brush: everything about how the desk looks.
  customize: <path d="M14.5 4.5l5 5L11 18H6v-5zM12.5 6.5l5 5M6 18c-.5 1.5-1.5 2.3-3 2.5 1-1 1-2 1-3" />,
  // A card with a seal on it.
  share: <path d="M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 15h4M8 11h2M16 11.5a2 2 0 1 1 0 .01" />,
  settings: (
    <>
      <circle cx="12" cy="12" r="8.6" strokeWidth="3" strokeDasharray="3 3.67" />
      <circle cx="12" cy="12" r="6.6" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  // A scroll: the release notes.
  news: <path d="M7 4h10a2 2 0 0 1 2 2v1h-3M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V7M7 4a2 2 0 0 1 2 2v13M12 10h3M12 14h3" />,
  // A quill: writing campaigns.
  create: <path d="M20 4c-6 1-10 5-12 11l-2 5M8 15c3 0 6-1 8-4M20 4c0 5-2 9-6 11" />,
  signIn: <path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M4 12h11M11 8l4 4-4 4" />,
  signOut: <path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10M9 12h11M16 8l4 4-4 4" />,
}

/**
 * Sign out, which takes this account's campaigns off this device. If the
 * last changes couldn't reach the cloud first, ask before losing them.
 */
async function signOutOfDesk() {
  if ((await account.signOut()) === 'signedOut') return
  const sure = window.confirm(
    'Some of your latest play hasn’t reached the cloud yet (no connection, or the save server didn’t answer). Signing out now removes it from this device for good.\n\nSign out anyway? Choose Cancel to stay signed in and try again later.',
  )
  if (sure) await account.signOut({ force: true })
}

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg className="menu-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  )
}

/**
 * The token in the top corner is the player's menu: a small list that drops
 * down from it with Keepsakes (token, border, campaign looks), Settings,
 * What's new (with the version), and, last, Sign in or Sign out where cloud
 * saves exist. Keepsakes and Settings open as pop-out panels; What's new is a
 * modal.
 */
export function TokenMenu({ token, news, onCustomize, onSettings, onNews }: Props) {
  const [open, setOpen] = useState(false)
  const acct = useAccount()
  // "Want to be a creator?": signed in, not a creator yet. The dialog outlives the menu.
  const [asking, setAsking] = useState(false)
  const [sentBy, setSentBy] = useState<string | null>(null)
  const sent = (!!acct.email && sentBy === acct.email) || creatorRequestSent(acct.email)
  const mayAsk = creatorRequestsOn && !!acct.email && !acct.creator
  const wrap = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const id = useId()
  const rank = useRank()

  const items = () => [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) button.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    items()[0]?.focus()
    // A click or tap anywhere else closes it.
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const onMenuKey = (e: ReactKeyboardEvent) => {
    const list = items()
    const at = list.indexOf(document.activeElement as HTMLElement)
    const go = (i: number) => {
      e.preventDefault()
      list[(i + list.length) % list.length]?.focus()
    }
    if (e.key === 'ArrowDown') go(at + 1)
    else if (e.key === 'ArrowUp') go(at - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(list.length - 1)
    else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'Tab') close(false)
  }

  // Focus goes back to the token first, so a panel or modal opened from here returns focus to it on close.
  const choose = (fn: () => void) => () => {
    close()
    fn()
  }

  const next = rank ? nextUnlock(rank.status.rank) : null
  // No finish date is stored, so a just-finished campaign can't be told apart yet: only gold weeks highlight.
  const hot = !!rank && shareHighlight(rank.record, rank.today, false)
  const who = acct.email ? acct.email : acct.email === '' ? 'Signed in' : acct.available ? 'Saved in this browser' : null

  return (
    <div className="token-menu-wrap" ref={wrap}>
      <button
        ref={button}
        className="icon-btn token-btn"
        aria-label={`${tokenLabel(token.avatar, token.border)}${rank ? `. ${rankLabel(rank.status)}` : ''}. Menu${news ? ' (new updates)' : ''}`}
        title="Your menu"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && !open) {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        {rank ? <RankedToken avatar={token.avatar} border={token.border} frame={rank.record.frame} status={rank.status} size={40} /> : <Token avatar={token.avatar} border={token.border} size={36} />}
        {news && <span className="news-dot" aria-hidden="true" />}
      </button>
      {open && (
        <div id={id} ref={menu} className="token-menu" role="menu" tabIndex={-1} aria-label="Menu" onKeyDown={onMenuKey}>
          <div className="token-menu-head" role="presentation">
            <Token avatar={token.avatar} border={token.border} frame={rank?.record.frame} size={44} />
            <div>
              <strong>{avatarName(token.avatar)}</strong>
              <small>{who ?? borderName(token.border)}</small>
            </div>
          </div>
          {rank && (
            <div className="rank-menu-card" role="presentation">
              <strong>
                Rank {rank.status.rank} {titleFor(rank.status.rank)}
              </strong>
              <progress max={100} value={Math.round(rank.status.progress * 100)} aria-label={`Progress to rank ${rank.status.rank + 1}`} />
              <small className="rank-line">
                {Math.max(1, Math.ceil(rank.status.next - rank.status.xp))} XP to rank {rank.status.rank + 1}
              </small>
              {next && (
                <small className="rank-line">
                  Next: {next.name}, rank {next.rank}
                </small>
              )}
            </div>
          )}
          <button role="menuitem" onClick={choose(onCustomize)}>
            <Icon name="customize" />
            <span>
              Keepsakes
              <small>Token, border, campaign looks</small>
            </span>
          </button>
          {rank && (
            <button role="menuitem" className={hot ? 'share-hot' : undefined} onClick={choose(rank.openShare)}>
              <Icon name="share" />
              <span>
                Share card
                <small>{hot ? 'Something worth sharing' : 'Your rank and seals as a picture'}</small>
              </span>
            </button>
          )}
          <button role="menuitem" onClick={choose(onSettings)}>
            <Icon name="settings" />
            <span>
              Settings
              <small>Light or dark, sound, your data</small>
            </span>
          </button>
          <button role="menuitem" onClick={choose(onNews)}>
            <Icon name="news" />
            <span>
              What’s new
              <small>Version {APP_VERSION}</small>
            </span>
            {news && <span className="menu-new">New</span>}
          </button>
          {acct.available && (
            <>
              <hr />
              {acct.email === null ? (
                <>
                <button role="menuitem" onClick={choose(() => void account.signIn())}>
                  <Icon name="signIn" />
                  <span>
                    Sign in
                    <small>Back up and play on any device</small>
                  </span>
                </button>
                <p className="token-menu-legal" role="presentation">
                  Making an account means you agree to the{' '}
                  <a role="menuitem" href="../terms.html">terms</a> and have read the{' '}
                  <a role="menuitem" href="../privacy.html">privacy page</a>. You must be 13 or older.
                </p>
                </>
              ) : (
                <>
                  {mayAsk && (
                    <button role="menuitem" onClick={choose(() => setAsking(true))}>
                      <Icon name="create" />
                      <span>
                        {sent ? 'Creator request sent' : 'Want to be a creator?'}
                        <small>{sent ? 'We’ll look at it soon' : 'Ask to write campaigns'}</small>
                      </span>
                    </button>
                  )}
                  {acct.creator && (
                    <a role="menuitem" href="../create/" onClick={() => close(false)}>
                      <Icon name="create" />
                      <span>
                        Creator page
                        <small>Write and edit campaigns</small>
                      </span>
                    </a>
                  )}
                  <button role="menuitem" onClick={choose(() => void signOutOfDesk())}>
                    <Icon name="signOut" />
                    <span>
                      Sign out
                      <small>Your campaigns leave this device until you sign in</small>
                    </span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}
      {asking && acct.email && <CreatorRequestDialog email={acct.email} onClose={() => setAsking(false)} onSent={() => setSentBy(acct.email)} />}
    </div>
  )
}
