import { useState } from 'react'
import { formatLong, formatShort, type ISODate } from '@questender/engine/calendar'
import { campaign } from '@questender/engine/campaign'
import { shownAchievements } from '@questender/engine/achievements'
import { MoreToFind } from './MoreToFind'

/** How many locked achievements show before the rest fold away. */
const NEXT_ACHIEVEMENTS = 3
import { CHEST_DAYS, chestsAvailable, daysInWeek, type Progress } from '@questender/engine/progress'
import { chestLoot } from '@questender/engine/chest'
import { item } from '@questender/engine/content'
import { rules } from '@questender/engine/ruleset'
import { weekStart } from '@questender/engine/calendar'
import type { DeskSlot } from './Desk'
import type { GameState } from '@questender/engine/types'
import { Bookshelf } from './Bookshelf'
import { OpenStories } from './OpenStories'

interface Props {
  /** The runs on the desk's tabs (the chest goes to one of these). */
  slots: DeskSlot[]
  /** Shelved runs. Their keepsakes stay on the shelf; they are ignored by the chest. */
  books: DeskSlot[]
  onTakeDown: (id: string) => void
  onShelve: (id: string, why: 'setAside') => void
  onDelete: (id: string) => void
  onExport: (state: GameState) => void
  progress: Progress
  today: ISODate
  onOpenChest: (week: ISODate, slotId: string) => void
  /** Open a campaign's day view on this date. */
  onGo: (slotId: string, date: ISODate) => void
}

/** The desk's shelf: the weekly chest, each campaign's keepsakes, and the achievements. */
export function Shelf({ slots: desk, books, progress, today, onOpenChest, onTakeDown, onShelve, onDelete, onExport, onGo }: Props) {
  const earned = new Map(progress.achievements.map((a) => [a.id, a.date]))
  // Only the desk-wide ones and those of campaigns on the desk, plus anything already earned.
  const achievements = shownAchievements(desk.map((s) => s.state.campaignId), new Set(earned.keys()))
  const locked = achievements.filter((a) => !earned.has(a.id))
  const lockedAch = (a: (typeof achievements)[number]) => (
    <li key={a.id} className="ach locked">
      <strong aria-label="Not yet earned">???</strong>
      <p>{a.hint}</p>
    </li>
  )
  return (
    <main className="shelf">
      <h2>Shelf</h2>
      <p className="muted small">
        Rewards for days you turned up, not for unbroken streaks. Missing a day never takes anything away.
      </p>
      <Chest slots={desk} progress={progress} today={today} onOpen={onOpenChest} />

      <Bookshelf books={books} desk={desk} progress={progress} today={today} onTakeDown={onTakeDown} onShelve={onShelve} onDelete={onDelete} onExport={onExport} />

      <OpenStories desk={desk} today={today} onGo={onGo} />

      <section aria-labelledby="ach-h">
        <h3 id="ach-h">Achievements</h3>
        <p className="muted small" aria-live="polite">
          {earned.size} of {achievements.length} earned
        </p>
        <ul className="achievements">
          {achievements.filter((a) => earned.has(a.id)).map((a) => (
            <li key={a.id} className="ach earned">
              <strong>{a.name}</strong>
              <p>{a.text}</p>
              <small className="muted">{formatLong(earned.get(a.id)!)}</small>
            </li>
          ))}
          {/* The next few to aim for stay in view; the rest fold behind one tile, as in Keepsakes. */}
          {locked.slice(0, NEXT_ACHIEVEMENTS).map(lockedAch)}
          <MoreToFind count={Math.max(0, locked.length - NEXT_ACHIEVEMENTS)} className="ach locked">
            {locked.slice(NEXT_ACHIEVEMENTS).map(lockedAch)}
          </MoreToFind>
        </ul>
      </section>
    </main>
  )
}

function Chest({ slots, progress, today, onOpen }: { slots: DeskSlot[]; progress: Progress; today: ISODate; onOpen: Props['onOpenChest'] }) {
  const weeks = chestsAvailable(progress, today)
  const eligible = slots.filter((s) => !s.state.finished && !s.state.pending && s.state.hero)
  const [pick, setPick] = useState<string>('')
  const chosen = eligible.find((s) => s.id === pick) ?? eligible[0]
  const thisWeek = weekStart(today)
  const days = daysInWeek(progress, thisWeek)
  const opened = progress.chests.find((c) => c.week === thisWeek)
  const loot = chosen ? chestLoot(chosen.state.campaignId) : null

  return (
    <section className="chest" aria-labelledby="chest-h">
      <h3 id="chest-h">The week’s chest</h3>
      {weeks.length > 0 && chosen && loot ? (
        <>
          <p>
            You played on {CHEST_DAYS} or more days in a week. Choose the campaign that receives it: {loot.currency} {rules(chosen.state).currencyName} and a {item(loot.itemId).name}.
          </p>
          <div className="row">
            <label>
              <span className="sr-only">Campaign for the chest</span>
              <select value={chosen.id} onChange={(e) => setPick(e.target.value)}>
                {eligible.map((s) => (
                  <option key={s.id} value={s.id}>
                    {campaign(s.state.campaignId).title}
                  </option>
                ))}
              </select>
            </label>
            {weeks.map((w) => (
              <button key={w} className="primary" onClick={() => onOpen(w, chosen.id)}>
                {w === thisWeek ? 'Open this week’s chest' : `Open the chest for the week of ${formatShort(w)}`}
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="muted">
          {opened
            ? `Opened this week in ${campaign(opened.campaignId).title}. A new chest can be earned from next Monday.`
            : `Play pages on ${CHEST_DAYS} different days in a Monday to Sunday week to earn a chest. This week: ${Math.min(days, CHEST_DAYS)} of ${CHEST_DAYS}. Catch-up days count.`}
        </p>
      )}
    </section>
  )
}
