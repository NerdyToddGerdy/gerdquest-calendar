import { useState } from 'react'
import { formatLong, type ISODate } from '@questender/engine/calendar'
import { campaign } from '@questender/engine/campaign'
import { heroDef } from '@questender/engine/content'
import type { Progress } from '@questender/engine/progress'
import { bookFacts, bookStatus, canTakeDown, comesBackOn, deskFull } from '@questender/engine/shelf'
import type { GameState } from '@questender/engine/types'
import { campaignBaseColor } from './colors'
import type { DeskSlot } from './Desk'
import { Journal } from './Journal'
import { Modal } from './Modal'
import { Portrait } from './Portrait'

interface Props {
  /** Every shelved run. */
  books: DeskSlot[]
  /** The runs on the desk's tabs (for the campaign limits when taking a book down). */
  desk: DeskSlot[]
  progress: Progress
  today: ISODate
  onTakeDown: (id: string) => void
  onShelve: (id: string, why: 'setAside') => void
  onDelete: (id: string) => void
  onExport: (state: GameState) => void
}

/** What a book says about how its run ended. */
function statusLine(s: GameState, today: ISODate): string {
  const st = bookStatus(s, today)
  const back = comesBackOn(s.campaignId)
  if (st.kind === 'completed') return 'Completed ★'
  if (st.kind === 'notInTime') return `Not completed in time: reached page ${st.page} of ${st.pages}${back ? `. ${campaign(s.campaignId).title} comes back next ${back}` : ''}.`
  return `Set aside: reached page ${st.page} of ${st.pages}.`
}

/** The Bookshelf: each ended or set-aside run as a book (a button; its spine wears the campaign's colour). */
export function Bookshelf({ books, desk, progress, today, onTakeDown, onShelve, onDelete, onExport }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)
  const open = books.find((b) => b.id === openId)
  return (
    <section aria-labelledby="books-h" className="bookshelf">
      <h3 id="books-h">Bookshelf</h3>
      <p className="muted small">Finished and set-aside campaigns rest here as books. Nothing is lost: open one to read its journal.</p>
      {books.length === 0 && <p className="muted">No books yet. A finished campaign moves here a week after its last page, or put any campaign on the shelf from its tab.</p>}
      <ul className="books">
        {books.map((b) => {
          const c = campaign(b.state.campaignId)
          const year = b.state.startDate.slice(0, 4)
          const st = bookStatus(b.state, today)
          const name = `${c.title} ${year}, ${b.state.hero?.name ?? 'no hero'}. ${statusLine(b.state, today)} Open this book.`
          return (
            <li key={b.id}>
              <button className="book" style={{ ['--camp' as string]: campaignBaseColor(b.state.campaignId) }} aria-label={name} onClick={() => setOpenId(b.id)}>
                <span className="book-title">{c.title}</span>
                <span className="book-sub">
                  {year} · {st.kind === 'completed' ? 'Completed ★' : st.kind === 'notInTime' ? 'Not completed in time' : 'Set aside'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      {open && (
        <BookCard
          book={open}
          desk={desk}
          progress={progress}
          today={today}
          onClose={() => setOpenId(null)}
          onTakeDown={() => {
            onTakeDown(open.id)
            setOpenId(null)
          }}
          onShelve={onShelve}
          onDelete={() => {
            onDelete(open.id)
            setOpenId(null)
          }}
          onExport={() => onExport(open.state)}
        />
      )}
    </section>
  )
}

interface CardProps {
  book: DeskSlot
  desk: DeskSlot[]
  progress: Progress
  today: ISODate
  onClose: () => void
  onTakeDown: () => void
  onShelve: Props['onShelve']
  onDelete: () => void
  onExport: () => void
}

function BookCard({ book, desk, progress, today, onClose, onTakeDown, onShelve, onDelete, onExport }: CardProps) {
  const s = book.state
  const c = campaign(s.campaignId)
  const facts = bookFacts(s, progress.achievements)
  const [reading, setReading] = useState(false)
  const full = deskFull(s.campaignId, desk.map((d) => d.state))
  const down = canTakeDown(s, today)
  return (
    <Modal label={`${c.title} ${s.startDate.slice(0, 4)}`} onClose={onClose} className="book-card">
      {reading ? (
        <>
          <button onClick={() => setReading(false)}>Back to the book</button>
          <Journal state={s} />
        </>
      ) : (
        <div className="book-cover" style={{ ['--camp' as string]: campaignBaseColor(s.campaignId) }}>
          {s.hero && (
            <div className="book-hero">
              <Portrait id={s.hero.defId} name={heroDef(s.hero.defId).name} className="pick-portrait" />
              <b>{s.hero.name}</b>
            </div>
          )}
          <p>
            <b>{statusLine(s, today)}</b>
          </p>
          <p className="muted small">
            Begun {formatLong(s.startDate)}
            {s.finished ? `, finished ${formatLong(facts.lastPlayed)}` : `, last played ${formatLong(facts.lastPlayed)}`}
          </p>
          <ul className="book-facts">
            <li>
              {facts.daysPlayed} {facts.daysPlayed === 1 ? 'day' : 'days'} played
            </li>
            <li>
              {facts.keepsakes} {facts.keepsakes === 1 ? 'keepsake' : 'keepsakes'} earned
            </li>
            <li>
              {facts.achievements} {facts.achievements === 1 ? 'achievement' : 'achievements'} earned along the way
            </li>
            {facts.ending && (
              <li>
                Ending reached: {facts.ending.name}. {facts.ending.text}
              </li>
            )}
          </ul>
          {down && full && (
            <div className="field-error" role="alert">
              <p>{full.message}</p>
              <ul>
                {full.candidates.map((d) => {
                  const slot = desk.find((x) => x.state === d)!
                  return (
                    <li key={slot.id}>
                      <button onClick={() => onShelve(slot.id, 'setAside')}>Put {campaign(d.campaignId).title} on the Bookshelf</button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
          {!down && <p className="muted small">This book is closed for good: it can’t be played any more.</p>}
          <div className="row">
            <button className="primary" onClick={() => setReading(true)}>
              Read the journal
            </button>
            {down && (
              <button disabled={!!full} onClick={onTakeDown}>
                Take it back down
              </button>
            )}
            <button onClick={onExport}>Export</button>
            <button
              onClick={() => {
                if (confirm(`Delete this ${c.title} save? This can't be undone.`)) onDelete()
              }}
            >
              Delete
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}
