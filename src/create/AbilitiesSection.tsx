import type { AbilityDef } from '@questender/engine/types'
import { Area, Item, ListBox, MultiSelect, Num, Pick, Text, type MultiOption } from './fields'
import { removeAt, replaceAt } from './lists'
import { DICE, uniqueId, type DraftPack } from './model'
import { rollTagsIn, tagOptions, tidyTag } from './tags'

/** The campaign's abilities. Heroes take them on the Characters page. */
export function AbilitiesSection({ pack, onChange }: { pack: DraftPack; onChange: (p: DraftPack) => void }) {
  const abilities = pack.content.abilities ?? []
  const heroes = pack.content.heroes ?? []
  const setAbilities = (as: AbilityDef[]) => {
    // A removed ability leaves the heroes that had it.
    const ids = new Set(as.map((a) => a.id))
    const kept = heroes.map((h) => (h.abilities.every((x) => ids.has(x)) ? h : { ...h, abilities: h.abilities.filter((x) => ids.has(x)) }))
    onChange({ ...pack, content: { ...pack.content, abilities: as, ...(pack.content.heroes ? { heroes: kept } : {}) } })
  }
  const tags = tagOptions([
    [rollTagsIn(pack.pages), 'on a roll'],
    [abilities.flatMap((a) => (a.kind === 'passive' ? a.tags : [])), 'on an ability'],
  ])
  const holders = (id: string) => heroes.filter((h) => h.abilities.includes(id)).map((h) => h.name || h.id)

  return (
    <div className="st-section">
      <h2>Abilities</h2>
      <p className="st-hint">What heroes can do: an always-on bonus to tagged rolls, a reroll, an extra die or a heal. Give them to heroes on the Characters page.</p>
      <ListBox
        title="This campaign's abilities"
        addLabel="Add an ability"
        onAdd={() => setAbilities([...abilities, { id: uniqueId(pack.id, 'ability', abilities.map((a) => a.id)), name: 'New ability', text: '', kind: 'passive', bonus: 1, tags: [] }])}
      >
        {abilities.map((a, i) => {
          const who = holders(a.id)
          return (
            <Item key={a.id} title={a.name || a.id} onRemove={() => setAbilities(removeAt(abilities, i))}>
              <p className="st-hint">{who.length ? `Heroes with it: ${who.join(', ')}.` : 'No hero has it yet.'}</p>
              <AbilityEditor ability={a} onChange={(v) => setAbilities(replaceAt(abilities, i, v))} tags={tags} />
            </Item>
          )
        })}
      </ListBox>
    </div>
  )
}

const KINDS = [
  ['passive', 'Always on: a bonus to tagged checks'],
  ['reroll', 'Reroll a die'],
  ['addDie', 'Add a die to a roll'],
  ['heal', 'Heal'],
] as const

function AbilityEditor({ ability: a, onChange, tags }: { ability: AbilityDef; onChange: (a: AbilityDef) => void; tags: readonly MultiOption[] }) {
  const base = { id: a.id, name: a.name, text: a.text }
  const switchKind = (kind: AbilityDef['kind']) => {
    if (kind === 'passive') onChange({ ...base, kind, bonus: 1, tags: [] })
    if (kind === 'reroll') onChange({ ...base, kind, per: 'page', uses: 1 })
    if (kind === 'addDie') onChange({ ...base, kind, per: 'page', uses: 1, die: 4, slots: ['check'] })
    if (kind === 'heal') onChange({ ...base, kind, per: 'rest', uses: 1, die: 6, bonus: 0 })
  }
  return (
    <>
      <Text label="Name" value={a.name} onChange={(name) => onChange({ ...a, name })} />
      <Area label="What it does (shown to players)" value={a.text} onChange={(text) => onChange({ ...a, text })} rows={2} />
      <Pick label="Kind" value={a.kind} options={KINDS} onChange={switchKind} />
      {a.kind === 'passive' && (
        <>
          <Num label="Bonus" value={a.bonus} onChange={(bonus) => onChange({ ...a, bonus })} />
          <MultiSelect
            label="Tags"
            values={a.tags}
            options={tags}
            create={tidyTag}
            onChange={(tags) => onChange({ ...a, tags })}
            hint='Rolls with one of these tags get the bonus (give them "Roll tags" in Days). Pick tags, or type a new one.'
          />
        </>
      )}
      {a.kind !== 'passive' && (
        <div className="st-grid">
          <Pick label="Uses per" value={a.per} options={[['page', 'Page'], ['rest', 'Rest']]} onChange={(per) => onChange({ ...a, per })} />
          <Num label="Uses" value={a.uses} min={1} onChange={(uses) => onChange({ ...a, uses })} />
          {(a.kind === 'addDie' || a.kind === 'heal') && <Pick label="Die" value={String(a.die)} options={DICE} onChange={(d) => onChange({ ...a, die: Number(d) })} />}
          {a.kind === 'heal' && <Num label="Plus" value={a.bonus} onChange={(bonus) => onChange({ ...a, bonus })} />}
        </div>
      )}
    </>
  )
}
