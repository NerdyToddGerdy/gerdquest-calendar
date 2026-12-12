import type { AchievementUnlock, PackAchievement } from '@questender/engine/types'
import { Area, Item, ListBox, Num, Pick, Text } from './fields'
import { removeAt, replaceAt } from './lists'
import { describeUnlock, newAchievement, uniqueId, unlockChoices, type DraftPack } from './model'

const KINDS = [
  ['page', 'A day is completed'],
  ['flag', 'A story flag is set, or a fight is won'],
  ['legacy', 'A legacy mark is earned'],
  ['finish', 'The campaign is finished'],
  ['daysPlayed', 'A number of days are played'],
  ['fightsWon', 'A number of fights are won'],
] as const
type Kind = AchievementUnlock['kind']

export function AchievementsSection({ pack, onChange }: { pack: DraftPack; onChange: (p: DraftPack) => void }) {
  const list = pack.achievements ?? []
  const set = (achievements: PackAchievement[]) => onChange({ ...pack, achievements })
  const { flags, marks, pages } = unlockChoices(pack)
  const fights = pack.pages.filter((p) => p.combat || p.dogfight).length

  const blank = (kind: Kind): AchievementUnlock => {
    switch (kind) {
      case 'page':
        return { kind, page: pages.at(-1)?.id ?? '' }
      case 'flag':
        return { kind, id: flags[0] ?? '' }
      case 'legacy':
        return { kind, id: marks[0] ?? '' }
      case 'finish':
        return { kind }
      case 'daysPlayed':
        return { kind, n: Math.min(7, pack.pages.length) }
      case 'fightsWon':
        return { kind, n: Math.max(1, Math.min(3, fights)) }
    }
  }

  return (
    <div className="st-section">
      <h2>Achievements</h2>
      <p className="st-hint">Shown on the player's achievements shelf while they play this campaign. The hint shows before it's earned, so never give away what happens later.</p>
      <ListBox title="This campaign's achievements" addLabel="Add an achievement" onAdd={() => set([...list, newAchievement(uniqueId('a', 'achievement', list.map((a) => a.id)).slice(2))])}>
        {list.map((a, i) => {
          const put = (patch: Partial<PackAchievement>) => set(replaceAt(list, i, { ...a, ...patch }))
          const w = a.when
          return (
            <Item key={a.id} title={`${a.name} (${describeUnlock(w, pages)})`} onRemove={() => set(removeAt(list, i))}>
              <Text label="Name" value={a.name} onChange={(name) => put({ name })} />
              <Text label="Hint (before it's earned)" value={a.hint} onChange={(hint) => put({ hint })} />
              <Area label="Text (once earned)" value={a.text} onChange={(text) => put({ text })} rows={2} />
              <Pick label="Unlocks when" value={w.kind} options={KINDS} onChange={(k) => put({ when: blank(k) })} />
              {w.kind === 'page' && <Pick label="Day" value={w.page} options={pages.map((p, j) => [p.id, `Day ${j + 1}: ${p.title}`] as const)} onChange={(page) => put({ when: { kind: 'page', page } })} />}
              {w.kind === 'flag' &&
                (flags.length ? (
                  <Pick label="Flag" value={w.id} options={flags.map((f) => [f, describeUnlock({ kind: 'flag', id: f }, pages)] as const)} onChange={(id) => put({ when: { kind: 'flag', id } })} />
                ) : (
                  <p className="st-hint">No day sets a flag yet: add a "Set a story flag" effect to an option first.</p>
                ))}
              {w.kind === 'legacy' &&
                (marks.length ? (
                  <Pick label="Legacy mark" value={w.id} options={marks.map((m) => [m, m] as const)} onChange={(id) => put({ when: { kind: 'legacy', id } })} />
                ) : (
                  <p className="st-hint">No day gives a legacy mark yet.</p>
                ))}
              {w.kind === 'daysPlayed' && <Num label="Days" value={w.n} min={1} max={pack.pages.length} onChange={(n) => put({ when: { kind: 'daysPlayed', n } })} />}
              {w.kind === 'fightsWon' && <Num label="Fights" value={w.n} min={1} max={Math.max(1, fights)} onChange={(n) => put({ when: { kind: 'fightsWon', n } })} />}
            </Item>
          )
        })}
      </ListBox>
    </div>
  )
}
