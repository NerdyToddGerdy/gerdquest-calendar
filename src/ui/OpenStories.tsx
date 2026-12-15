// The Shelf's "Open stories": each campaign on the desk as a small book, like
// the Bookshelf's covers. Opening one shows that run's keepsakes.
import { useState } from 'react'
import { campaign } from '@questender/engine/campaign'
import { rewardTheme } from '@questender/engine/rewards'
import { playedDates } from '@questender/engine/state'
import { formatShort, type ISODate } from '@questender/engine/calendar'
import { startingDate } from '@questender/engine/desk'
import { Cover } from './Bookshelf'
import { campaignBaseColor } from './colors'
import type { GameState } from '@questender/engine/types'
import type { DeskSlot } from './Desk'
import { BookLid, TitleLeaf, KeepsakeList } from './Keepsakes'
import { Modal } from './Modal'

/** How many of a run's keepsakes are earned, of how many. */
function keepsakeCount(s: GameState): { earned: number; total: number } {
  const days = playedDates(s).length
  const all = rewardTheme(s.campaignId).keepsakes
  return { earned: all.filter((k) => days >= k.days).length, total: all.length }
}

/** Each open story can jump to its own current page: today's, or the earliest it still needs played. */
export function OpenStories({ desk, today, onGo }: { desk: DeskSlot[]; today: ISODate; onGo: (slotId: string, date: ISODate) => void }) {
  const [openId, setOpenId] = useState<string | null>(null)
  // Where the clicked book sits, so the card grows out of it.
  const [from, setFrom] = useState<DOMRect | null>(null)
  const open = desk.find((s) => s.id === openId)
  return (
    <section aria-labelledby="open-h" className="open-stories">
      <h3 id="open-h">Open stories</h3>
      <p className="muted small">The campaigns on your desk. Open one to see its keepsakes, earned by the days you play in it.</p>
      {desk.length === 0 && <p className="muted">Start a campaign to open a story.</p>}
      <ul className="story-books">
        {desk.map((s) => {
          const c = campaign(s.state.campaignId)
          const n = keepsakeCount(s.state)
          const days = playedDates(s.state).length
          const at = startingDate([s.state], today)
          return (
            <li key={s.id}>
              <button
                className="book-front small-book"
                style={{ ['--camp' as string]: campaignBaseColor(s.state.campaignId) }}
                aria-label={`${c.title} ${s.state.startDate.slice(0, 4)}, ${n.earned} of ${n.total} keepsakes. Open this story.`}
                onClick={(e) => {
                  setFrom(e.currentTarget.getBoundingClientRect())
                  setOpenId(s.id)
                }}
              >
                <Cover state={s.state} />
                <span className="book-title">{c.title}</span>
                <span className="book-sub">
                  {days} {days === 1 ? 'day' : 'days'} played
                </span>
                <span className="book-sub">
                  ✦ {n.earned} of {n.total} keepsakes
                </span>
              </button>
              <button className="story-go" aria-label={`${c.title}: ${at === today ? "go to today's page" : `go to its page for ${formatShort(at)}`}`} onClick={() => onGo(s.id, at)}>
                {at === today ? "Today's page" : `Catch up: ${formatShort(at)}`}
              </button>
            </li>
          )
        })}
      </ul>
      {open && (
        <Modal label={`${campaign(open.state.campaignId).title} ${open.state.startDate.slice(0, 4)}`} onClose={() => setOpenId(null)} className="book-card" growFrom={from} overlay={<BookLid title={campaign(open.state.campaignId).title} color={campaignBaseColor(open.state.campaignId)} credits={campaign(open.state.campaignId).credits} year={open.state.startDate.slice(0, 4)} />}
          lead={<TitleLeaf title={campaign(open.state.campaignId).title} credits={campaign(open.state.campaignId).credits} year={open.state.startDate.slice(0, 4)} />}>
          <div className="book-cover" style={{ ['--camp' as string]: campaignBaseColor(open.state.campaignId) }}>
            <h3>Keepsakes</h3>
            <KeepsakeList state={open.state} />
          </div>
        </Modal>
      )}
    </section>
  )
}
