import { DEFAULT_SEAT, TRAIT_NAMES, TRAITS, type FriendDef, type HeroDef } from '@questender/engine/types'
import { Area, Field, Item, ListBox, MultiSelect, Num, Pick, Text } from './fields'
import { removeAt, replaceAt } from './lists'
import { DICE, newFriend, newHero, uniqueId, type DraftPack } from './model'
import { PortraitImage } from './PortraitImage'
import { imageUrl } from '../ui/imageUrl'
import type { StudioClient } from './studioClient'

/** A stat is a bonus on d20 rolls; this is the usual span for one. */
const TRAIT_MIN = -5
const TRAIT_MAX = 10

/** Heroes and friends the campaign brings, which heroes a player may pick, and which abilities each has. */
export function CharactersSection({ pack, onChange, baseHeroes, client }: { pack: DraftPack; onChange: (p: DraftPack) => void; baseHeroes: { id: string; name: string }[]; client: StudioClient | null }) {
  const heroes = pack.content.heroes ?? []
  const abilities = pack.content.abilities ?? []
  const friends = pack.content.friends ?? []
  const setFriends = (fs: FriendDef[]) => onChange({ ...pack, content: { ...pack.content, friends: fs } })
  const setHeroes = (hs: HeroDef[]) => {
    // Keep the pick list in step: a removed hero leaves it.
    const ids = new Set([...hs.map((h) => h.id), ...baseHeroes.map((b) => b.id)])
    onChange({ ...pack, content: { ...pack.content, heroes: hs }, heroIds: pack.heroIds?.filter((h) => ids.has(h)) })
  }
  const all = [...heroes.map((h) => ({ id: h.id, name: h.name })), ...baseHeroes.map((b) => ({ id: b.id, name: `${b.name} (shared hero)` }))]
  const offered = new Set(pack.heroIds ?? baseHeroes.map((b) => b.id))
  const setOffered = (ids: string[]) => {
    // Kept in the order the heroes are listed, as the ticks used to give.
    const next = all.map((h) => h.id).filter((h) => ids.includes(h))
    onChange({ ...pack, heroIds: next.length ? next : undefined })
  }

  return (
    <div className="st-section">
      <h2>Characters</h2>
      <div className="st-cols">
      <MultiSelect
        label="Heroes a player can start with"
        values={all.filter((h) => offered.has(h.id)).map((h) => h.id)}
        options={[...heroes.map((h) => [h.id, h.name || h.id] as const), ...baseHeroes.map((b) => [b.id, b.name, 'shared hero'] as const)]}
        onChange={setOffered}
        hint="Search this campaign's heroes and the shared ones. With none picked, players choose from the shared heroes."
      />
      <Pick
        label="Fixed opening hero (optional)"
        value={pack.startHero ?? ''}
        options={[['', 'None: the player picks'], ...all.map((h) => [h.id, h.name] as const)]}
        onChange={(v) => onChange({ ...pack, startHero: v || undefined })}
        hint="For a prologue: play starts as this hero, and the pick above is skipped."
      />
      </div>

      <ListBox title="This campaign's heroes" addLabel="Add a hero" onAdd={() => setHeroes([...heroes, newHero(uniqueId(pack.id, 'hero', heroes.map((h) => h.id)))])}>
        {heroes.map((h, i) => {
          const set = (patch: Partial<HeroDef>) => setHeroes(replaceAt(heroes, i, { ...h, ...patch }))
          return (
            <Item
              key={h.id}
              title={h.name || h.id}
              meta={[h.title, `${h.maxHp} health`, `d${h.dmgDie} ${h.weapon || 'weapon'}`, `${h.abilities.length} abilit${h.abilities.length === 1 ? 'y' : 'ies'}`].filter(Boolean).join(', ')}
              thumb={h.image ? imageUrl(h.image.key) : null}
              onRemove={() => setHeroes(removeAt(heroes, i))}
            >
              <div className="st-cols">
                <div className="st-col">
                  <Text label="Name" value={h.name} onChange={(name) => set({ name })} />
                  <Text label="Title" value={h.title} onChange={(title) => set({ title })} hint='Like "Lighthouse keeper".' />
                  <Area label="About them" value={h.blurb} onChange={(blurb) => set({ blurb })} rows={3} />
                  <div className="st-row">
                    <Text label="Weapon" value={h.weapon} onChange={(weapon) => set({ weapon })} />
                    <Field label="Colour">{(id) => <input id={id} type="color" value={h.color} onChange={(e) => set({ color: e.target.value })} />}</Field>
                  </div>
                  <MultiSelect
                    label="Abilities"
                    values={h.abilities}
                    options={abilities.map((a) => [a.id, a.name || a.id, a.kind === 'passive' ? `+${a.bonus} to ${a.tags.join(', ') || 'no tags yet'}` : undefined] as const)}
                    onChange={(abilities) => set({ abilities })}
                    empty="No abilities yet: add them on the Abilities page."
                    hint="Search this campaign's abilities. Make new ones on the Abilities page."
                  />
                </div>
                <div className="st-col">
                  <fieldset className="st-stats">
                    <legend>Stats</legend>
                    <p className="st-hint">Added to the hero's d20 rolls: 0 is average, from {TRAIT_MIN} to +{TRAIT_MAX}. The built-in heroes run from −1 to +3.</p>
                    <div className="st-grid st-grid-tight">
                      {TRAITS.map((t) => (
                        <Num key={t} label={TRAIT_NAMES[t]} value={h.traits[t]} min={TRAIT_MIN} max={TRAIT_MAX} onChange={(v) => set({ traits: { ...h.traits, [t]: v } })} />
                      ))}
                    </div>
                  </fieldset>
                  <fieldset className="st-stats">
                    <legend>In a fight</legend>
                    <div className="st-grid st-grid-tight">
                      <Num label="Health" value={h.maxHp} min={1} onChange={(maxHp) => set({ maxHp })} />
                      <Num label="Attack bonus" value={h.atk} onChange={(atk) => set({ atk })} />
                      <Num label="Defense" value={h.def} onChange={(def) => set({ def })} />
                      <Pick label="Damage die" value={String(h.dmgDie)} options={DICE} onChange={(d) => set({ dmgDie: Number(d) })} />
                      <Num label="Starting coin" value={h.glint} min={0} onChange={(glint) => set({ glint })} />
                    </div>
                  </fieldset>
                  <PortraitImage image={h.image} name={h.name} client={client} onChange={(image) => set({ image })} />
                </div>
              </div>
            </Item>
          )
        })}
      </ListBox>

      <p className="st-hint">Friends are people in your story who can stand beside the hero in a day's scene. They only show: they don't fight or roll. Put them on a day under Days → Picture.</p>
      <ListBox title="This campaign's friends" addLabel="Add a friend" onAdd={() => setFriends([...friends, newFriend(uniqueId(pack.id, 'friend', friends.map((f) => f.id)))])}>
        {friends.map((f, i) => {
          const set = (patch: Partial<FriendDef>) => setFriends(replaceAt(friends, i, { ...f, ...patch }))
          return (
            <Item key={f.id} title={f.name || f.id} meta={f.image ? undefined : 'Needs a picture'} thumb={f.image ? imageUrl(f.image.key) : null} onRemove={() => setFriends(removeAt(friends, i))}>
              <Text label="Name" value={f.name} onChange={(name) => set({ name })} />
              <PortraitImage friend image={f.image} name={f.name} client={client} onChange={(image) => set({ image })} />
              {f.image && <Seat friend={f} onChange={(seat) => set({ seat })} />}
            </Item>
          )
        })}
      </ListBox>
    </div>
  )
}

/** Where the hero sits on a friend, for days they ride them: click the picture, or type the place. */
function Seat({ friend, onChange }: { friend: FriendDef; onChange: (s: FriendDef['seat']) => void }) {
  const seat = friend.seat ?? DEFAULT_SEAT
  const src = friend.image ? imageUrl(friend.image.key) : null
  const put = (x: number, y: number) => {
    const inside = (n: number) => Math.round(Math.min(100, Math.max(0, n)))
    onChange({ x: inside(x), y: inside(y) })
  }
  return (
    <details className="st-seat">
      <summary>If the hero rides them</summary>
      <p className="st-hint">Works best with a picture of them flying to the right, wings behind the seat. The game draws the hero sitting here, with their legs sunk into the friend's back.</p>
      <div className="st-portrait-body">
        {/* A shortcut for the mouse; the two numbers do the same. */}
        <div className="st-preview st-seat-picture st-placing" aria-hidden="true" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); put(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100) }}>
          {src && <img src={src} alt="" />}
          <span className="st-pin" style={{ left: `${seat.x}%`, top: `${seat.y}%` }}>✚</span>
        </div>
        <div className="st-grid st-grid-tight">
          <Num label="Seat, across (%)" value={seat.x} min={0} max={100} onChange={(x) => put(x, seat.y)} />
          <Num label="Seat, down (%)" value={seat.y} min={0} max={100} onChange={(y) => put(seat.x, y)} />
        </div>
      </div>
    </details>
  )
}
