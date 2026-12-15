import { useState, type KeyboardEvent } from 'react'
import { formatLong, type ISODate } from '@questender/engine/calendar'
import { campaign } from '@questender/engine/campaign'
import { heroDef } from '@questender/engine/content'
import type { Progress } from '@questender/engine/progress'
import { bookCompletion, shelfOrder } from '@questender/engine/bookshelf'
import { bookFacts, bookStatus, canTakeDown, comesBackOn, deskFull } from '@questender/engine/shelf'
import type { GameState } from '@questender/engine/types'
import { useSignedIn } from '../cloud'
import { campaignTheme } from './campaignThemes'
import { campaignBaseColor } from './colors'
import type { DeskSlot } from './Desk'
import { Journal } from './Journal'
import { BookLid, TitleLeaf, KeepsakeList } from './Keepsakes'
import { Modal } from './Modal'
import { Portrait } from './Portrait'
import { Scene } from './Scene'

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

const SPINES_EACH_SIDE = 3

/** "Saving Santa 2026, Juniper. 56% complete. Not completed in time: ..." */
function bookName(b: DeskSlot, today: ISODate): string {
  const c = campaign(b.state.campaignId)
  const year = b.state.startDate.slice(0, 4)
  return `${c.title} ${year}, ${b.state.hero?.name ?? 'no hero'}. ${bookCompletion(b.state, today).percent}% complete. ${statusLine(b.state, today)}`
}

const shortStatus = (s: GameState, today: ISODate) => {
  const k = bookStatus(s, today).kind
  return k === 'completed' ? 'Finished ★' : k === 'notInTime' ? 'Not completed in time' : 'Set aside'
}

/**
 * The Bookshelf: one book stands in the centre showing its cover; the rest stand
 * on either side as spines (each with its completion %). Arrows, the arrow keys or
 * a click on a spine bring another book to the centre. Most recently shelved first.
 */
export function Bookshelf({ books, desk, progress, today, onTakeDown, onShelve, onDelete, onExport }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)
  // Where the clicked book sits, so the card grows out of it.
  const [from, setFrom] = useState<DOMRect | null>(null)
  const [pos, setPos] = useState(0)
  const [dir, setDir] = useState<'next' | 'prev' | null>(null)
  const ordered = shelfOrder(books)
  const open = books.find((b) => b.id === openId)
  const at = Math.min(pos, Math.max(0, ordered.length - 1))
  const centre = ordered[at]
  const go = (to: number) => {
    const next = Math.min(ordered.length - 1, Math.max(0, to))
    if (next === at) return
    setDir(next > at ? 'next' : 'prev')
    setPos(next)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go(at - 1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      go(at + 1)
    }
  }
  const spine = (b: DeskSlot, i: number) => {
    const c = campaign(b.state.campaignId)
    const pct = bookCompletion(b.state, today).percent
    return (
      <li key={b.id} className="spine-item" data-dist={Math.abs(i - at)}>
        <button
          className="book-spine"
          style={{ ['--camp' as string]: campaignBaseColor(b.state.campaignId) }}
          aria-label={`${c.title} ${b.state.startDate.slice(0, 4)}, ${pct}% complete. Bring this book to the centre.`}
          onClick={() => go(i)}
        >
          <span className="spine-title">{c.title}</span>
          <span className="spine-pct">{pct}%</span>
        </button>
      </li>
    )
  }
  const near = (i: number) => i !== at && Math.abs(i - at) <= SPINES_EACH_SIDE
  return (
    <section aria-labelledby="books-h" className="bookshelf">
      <h3 id="books-h">Bookshelf</h3>
      <p className="muted small">Finished and set-aside campaigns rest here as books. Nothing is lost: open one to read its journal.</p>
      {ordered.length === 0 && <p className="muted">No books yet. A finished campaign moves here a week after its last page, or put any campaign on the shelf from its tab.</p>}
      {centre && (
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/prefer-tag-over-role -- a labelled carousel group: the arrow keys are a shortcut for the two real buttons (a fieldset would add form semantics)
        <div className="shelf-stage" role="group" aria-roledescription="carousel" aria-label="Books on the shelf" onKeyDown={onKey}>
          {ordered.length > 1 && (
            <button className="shelf-arrow" aria-label="Previous book" aria-disabled={at === 0} onClick={() => go(at - 1)}>
              ‹
            </button>
          )}
          <ul className="shelf-row left" aria-label="Books before this one">
            {ordered.map((b, i) => (i < at && near(i) ? spine(b, i) : null))}
          </ul>
          <div key={centre.id} className={`shelf-centre ${dir ? `from-${dir}` : ''}`}>
            <button
              className="book-front"
              style={{ ['--camp' as string]: campaignBaseColor(centre.state.campaignId) }}
              aria-label={`${bookName(centre, today)} Open this book.`}
              onClick={(e) => {
                setFrom(e.currentTarget.getBoundingClientRect())
                setOpenId(centre.id)
              }}
            >
              <Cover state={centre.state} />
              <span className="book-title">{campaign(centre.state.campaignId).title}</span>
              <span className="book-sub">
                {centre.state.startDate.slice(0, 4)} · {centre.state.hero?.name ?? 'no hero'}
              </span>
              <span className="book-sub">
                <b>{shortStatus(centre.state, today)}</b> · {bookCompletion(centre.state, today).percent}%
              </span>
            </button>
          </div>
          <ul className="shelf-row right" aria-label="Books after this one">
            {ordered.map((b, i) => (i > at && near(i) ? spine(b, i) : null))}
          </ul>
          {ordered.length > 1 && (
            <button className="shelf-arrow" aria-label="Next book" aria-disabled={at === ordered.length - 1} onClick={() => go(at + 1)}>
              ›
            </button>
          )}
          <output className="sr-only">
            Book {at + 1} of {ordered.length}: {campaign(centre.state.campaignId).title} {centre.state.startDate.slice(0, 4)}, {bookCompletion(centre.state, today).percent}% complete.
          </output>
        </div>
      )}
      {open && (
        <BookCard
          book={open}
          from={from}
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

/** The campaign's own scene art, with the run's hero standing in front. Decorative: the text beside it says the same. */
export function Cover({ state }: { state: GameState }) {
  const theme = campaignTheme(state.campaignId)
  return (
    <span className="cover-art" aria-hidden="true">
      {theme && <Scene scene={theme.scene} icons={[]} found={[]} disabled onFind={() => {}} />}
      {state.hero && <Portrait id={state.hero.defId} name={heroDef(state.hero.defId).name} className="cover-hero" />}
    </span>
  )
}

interface CardProps {
  book: DeskSlot
  from: DOMRect | null
  desk: DeskSlot[]
  progress: Progress
  today: ISODate
  onClose: () => void
  onTakeDown: () => void
  onShelve: Props['onShelve']
  onDelete: () => void
  onExport: () => void
}

function BookCard({ book, from, desk, progress, today, onClose, onTakeDown, onShelve, onDelete, onExport }: CardProps) {
  const s = book.state
  const c = campaign(s.campaignId)
  const facts = bookFacts(s, progress.achievements)
  const [reading, setReading] = useState(false)
  const signedIn = useSignedIn()
  const full = deskFull(s.campaignId, desk.map((d) => d.state))
  const down = canTakeDown(s, today)
  const lid = <BookLid title={c.title} color={campaignBaseColor(s.campaignId)} credits={c.credits} year={s.startDate.slice(0, 4)} />
  return (
    <Modal label={`${c.title} ${s.startDate.slice(0, 4)}`} onClose={onClose} className="book-card" growFrom={from} overlay={lid} lead={<TitleLeaf title={c.title} credits={c.credits} year={s.startDate.slice(0, 4)} />}>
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
            {s.rating && (
              <li>
                Your rating: <span aria-hidden="true">{'★'.repeat(s.rating) + '☆'.repeat(5 - s.rating)}</span>
                <span className="sr-only">{s.rating} of 5 stars</span>
              </li>
            )}
            {facts.ending && (
              <li>
                Ending reached: {facts.ending.name}. {facts.ending.text}
              </li>
            )}
          </ul>
          <h3>Keepsakes</h3>
          <KeepsakeList state={s} />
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
            {!signedIn && <button onClick={onExport}>Export</button>}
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
