import { TRAIT_NAMES, TRAITS, type AbilityDef, type HeroDef } from '@questender/engine/types'
import { Area, Check, Field, Item, ListBox, Num, Pick, Tags, Text } from './fields'
import { removeAt, replaceAt } from './lists'
import { newHero, uniqueId, type DraftPack } from './model'
import { COMMON_ROLL_TAGS } from './tags'
import { PortraitImage } from './PortraitImage'
import type { StudioClient } from './studioClient'

/** A stat is a bonus on d20 rolls; this is the usual span for one. */
const TRAIT_MIN = -5
const TRAIT_MAX = 10

const DICE = [4, 6, 8, 10, 12].map((d) => [String(d), `d${d}`] as const)

/** Heroes the campaign brings, which heroes a player may pick, and their abilities. */
export function CharactersSection({ pack, onChange, baseHeroes, client }: { pack: DraftPack; onChange: (p: DraftPack) => void; baseHeroes: { id: string; name: string }[]; client: StudioClient | null }) {
  const heroes = pack.content.heroes ?? []
  const abilities = pack.content.abilities ?? []
  const setHeroes = (hs: HeroDef[]) => {
    // Keep the pick list in step: a removed hero leaves it.
    const ids = new Set([...hs.map((h) => h.id), ...baseHeroes.map((b) => b.id)])
    onChange({ ...pack, content: { ...pack.content, heroes: hs }, heroIds: pack.heroIds?.filter((h) => ids.has(h)) })
  }
  const setAbilities = (as: AbilityDef[]) => onChange({ ...pack, content: { ...pack.content, abilities: as } })
  const all = [...heroes.map((h) => ({ id: h.id, name: h.name })), ...baseHeroes.map((b) => ({ id: b.id, name: `${b.name} (shared hero)` }))]
  const offered = new Set(pack.heroIds ?? baseHeroes.map((b) => b.id))
  const setOffered = (id: string, on: boolean) => {
    const next = all.map((h) => h.id).filter((h) => (h === id ? on : offered.has(h)))
    onChange({ ...pack, heroIds: next.length ? next : undefined })
  }

  return (
    <div className="st-section">
      <h2>Characters</h2>
      <fieldset>
        <legend>Heroes a player can start with</legend>
        {all.map((h) => (
          <Check key={h.id} label={h.name} checked={offered.has(h.id)} onChange={(on) => setOffered(h.id, on)} />
        ))}
      </fieldset>
      <Pick
        label="Fixed opening hero (optional)"
        value={pack.startHero ?? ''}
        options={[['', 'None: the player picks'], ...all.map((h) => [h.id, h.name] as const)]}
        onChange={(v) => onChange({ ...pack, startHero: v || undefined })}
        hint="For a prologue: play starts as this hero, and the pick above is skipped."
      />

      <ListBox title="This campaign's heroes" addLabel="Add a hero" onAdd={() => setHeroes([...heroes, newHero(uniqueId(pack.id, 'hero', heroes.map((h) => h.id)))])}>
        {heroes.map((h, i) => {
          const set = (patch: Partial<HeroDef>) => setHeroes(replaceAt(heroes, i, { ...h, ...patch }))
          return (
            <Item key={h.id} title={h.name || h.id} onRemove={() => setHeroes(removeAt(heroes, i))}>
              <Text label="Name" value={h.name} onChange={(name) => set({ name })} />
              <Text label="Title" value={h.title} onChange={(title) => set({ title })} hint='Like "Lighthouse keeper".' />
              <Area label="About them" value={h.blurb} onChange={(blurb) => set({ blurb })} rows={2} />
              <Field label="Colour">{(id) => <input id={id} type="color" value={h.color} onChange={(e) => set({ color: e.target.value })} />}</Field>
              <p className="st-hint">Stats are added to the hero's d20 rolls: 0 is average, from {TRAIT_MIN} to +{TRAIT_MAX}. The built-in heroes run from −1 to +3.</p>
              <div className="st-grid">
                {TRAITS.map((t) => (
                  <Num key={t} label={TRAIT_NAMES[t]} value={h.traits[t]} min={TRAIT_MIN} max={TRAIT_MAX} onChange={(v) => set({ traits: { ...h.traits, [t]: v } })} />
                ))}
              </div>
              <div className="st-grid">
                <Num label="Health" value={h.maxHp} min={1} onChange={(maxHp) => set({ maxHp })} />
                <Num label="Attack bonus" value={h.atk} onChange={(atk) => set({ atk })} />
                <Num label="Defense" value={h.def} onChange={(def) => set({ def })} />
                <Pick label="Damage die" value={String(h.dmgDie)} options={DICE} onChange={(d) => set({ dmgDie: Number(d) })} />
                <Num label="Starting coin" value={h.glint} min={0} onChange={(glint) => set({ glint })} />
              </div>
              <Text label="Weapon" value={h.weapon} onChange={(weapon) => set({ weapon })} />
              <PortraitImage image={h.image} name={h.name} client={client} onChange={(image) => set({ image })} />
              <fieldset>
                <legend>Abilities</legend>
                {abilities.length === 0 && <p className="st-hint">Add abilities below, then tick them here.</p>}
                {abilities.map((a) => (
                  <Check key={a.id} label={a.name} checked={h.abilities.includes(a.id)} onChange={(on) => set({ abilities: on ? [...h.abilities, a.id] : h.abilities.filter((x) => x !== a.id) })} />
                ))}
              </fieldset>
            </Item>
          )
        })}
      </ListBox>

      <ListBox
        title="Abilities"
        addLabel="Add an ability"
        onAdd={() => setAbilities([...abilities, { id: uniqueId(pack.id, 'ability', abilities.map((a) => a.id)), name: 'New ability', text: '', kind: 'passive', bonus: 1, tags: [] }])}
      >
        {abilities.map((a, i) => (
          <Item key={a.id} title={a.name || a.id} onRemove={() => setAbilities(removeAt(abilities, i))}>
            <AbilityEditor ability={a} onChange={(v) => setAbilities(replaceAt(abilities, i, v))} />
          </Item>
        ))}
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

function AbilityEditor({ ability: a, onChange }: { ability: AbilityDef; onChange: (a: AbilityDef) => void }) {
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
          <Tags label="Tags" tags={a.tags} onChange={(tags) => onChange({ ...a, tags })} hint={`Rolls with one of these tags get the bonus (give them "Roll tags" in Days). Separate tags with commas; common ones: ${COMMON_ROLL_TAGS.join(', ')}.`} />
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
