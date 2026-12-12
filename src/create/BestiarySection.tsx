import type { CraftDef, EnemyDef, GearSlot, ItemDef, StatKey } from '@questender/engine/types'
import { Area, Item, ListBox, Num, Pick, Text } from './fields'
import { removeAt, replaceAt } from './lists'
import { newCraft, newEnemy, newItem, uniqueId, type DraftPack } from './model'
import { PortraitImage } from './PortraitImage'
import type { StudioClient } from './studioClient'

/** Foes, enemy craft and items: what combat, dogfight and shop pages pick from. */
export function BestiarySection({ pack, onChange, client }: { pack: DraftPack; onChange: (p: DraftPack) => void; client: StudioClient | null }) {
  const enemies = pack.content.enemies ?? []
  const craft = pack.content.craft ?? []
  const items = pack.content.items ?? []
  const set = (patch: Partial<DraftPack['content']>) => onChange({ ...pack, content: { ...pack.content, ...patch } })
  return (
    <div className="st-section">
      <h2>Foes and goods</h2>
      <p className="st-hint">Combat pages pick foes from here, dogfights pick craft, and shops sell these items (or the shared ones every campaign has).</p>

      <ListBox title="Foes" addLabel="Add a foe" onAdd={() => set({ enemies: [...enemies, newEnemy(uniqueId(pack.id, 'foe', enemies.map((e) => e.id)))] })}>
        {enemies.map((e, i) => {
          const put = (patch: Partial<EnemyDef>) => set({ enemies: replaceAt(enemies, i, { ...e, ...patch }) })
          return (
            <Item key={e.id} title={e.name || e.id} onRemove={() => set({ enemies: removeAt(enemies, i) })}>
              <Text label="Name" value={e.name} onChange={(name) => put({ name })} />
              <Area label="Description" value={e.text} onChange={(text) => put({ text })} rows={2} />
              <div className="st-grid">
                <Num label="Armour (attack to hit)" value={e.ac} min={1} onChange={(ac) => put({ ac })} />
                <Num label="Toughness" value={e.toughness} min={1} onChange={(toughness) => put({ toughness })} hint="Its health is a multiple of this." />
                <Num label="Hits (defense to halve damage)" value={e.hits} min={1} onChange={(hits) => put({ hits })} />
                <Num label="Damage" value={e.dmg} min={0} onChange={(dmg) => put({ dmg })} />
              </div>
              <PortraitImage image={e.image} name={e.name} client={client} onChange={(image) => put({ image })} />
            </Item>
          )
        })}
      </ListBox>

      {pack.rulesetId === 'frontier' && (
        <ListBox title="Enemy craft (dogfights)" addLabel="Add a craft" onAdd={() => set({ craft: [...craft, newCraft(uniqueId(pack.id, 'craft', craft.map((c) => c.id)))] })}>
          {craft.map((c, i) => {
            const put = (patch: Partial<CraftDef>) => set({ craft: replaceAt(craft, i, { ...c, ...patch }) })
            return (
              <Item key={c.id} title={c.name || c.id} onRemove={() => set({ craft: removeAt(craft, i) })}>
                <Text label="Name" value={c.name} onChange={(name) => put({ name })} />
                <Area label="Description" value={c.text} onChange={(text) => put({ text })} rows={2} />
                <div className="st-grid">
                  <Num label="Evade (d100 + Aim to down it)" value={c.evade} onChange={(evade) => put({ evade })} />
                  <Num label="Aim" value={c.aim} onChange={(aim) => put({ aim })} />
                  <Num label="Damage" value={c.dmg} onChange={(dmg) => put({ dmg })} />
                  <Num label="Reduced damage" value={c.reduced} onChange={(reduced) => put({ reduced })} />
                </div>
              </Item>
            )
          })}
        </ListBox>
      )}

      <ListBox title="Items" addLabel="Add an item" onAdd={() => set({ items: [...items, newItem(uniqueId(pack.id, 'item', items.map((x) => x.id)))] })}>
        {items.map((it, i) => (
          <Item key={it.id} title={it.name || it.id} onRemove={() => set({ items: removeAt(items, i) })}>
            <ItemEditor item={it} onChange={(v) => set({ items: replaceAt(items, i, v) })} />
          </Item>
        ))}
      </ListBox>
    </div>
  )
}

const ITEM_KINDS = [
  ['heal', 'Healing (a die plus a bonus)'],
  ['gear', 'Gear (worn for a bonus)'],
  ['pageBonus', 'A bonus for one page'],
  ['ration', 'Ration (for travel)'],
  ['cure', 'Cure (poison and curses)'],
] as const
const SLOTS: readonly (readonly [GearSlot, string])[] = [['head', 'Head'], ['body', 'Body'], ['hands', 'Hands'], ['feet', 'Feet'], ['trinket', 'Trinket']]
const STATS: readonly (readonly [StatKey, string])[] = [
  ['atk', 'Attack'], ['def', 'Defense'], ['dmg', 'Damage'], ['maxHp', 'Health'], ['roll', 'Every roll'],
  ['str', 'Strength'], ['dex', 'Dexterity'], ['con', 'Constitution'], ['int', 'Intellect'], ['wis', 'Wisdom'], ['cha', 'Charisma'],
]

function ItemEditor({ item: it, onChange }: { item: ItemDef; onChange: (i: ItemDef) => void }) {
  const base = { id: it.id, name: it.name, text: it.text, price: it.price }
  const switchKind = (kind: (typeof ITEM_KINDS)[number][0]) => {
    if (kind === 'heal') onChange({ ...base, kind, die: 4, bonus: 1 })
    if (kind === 'gear') onChange({ ...base, kind, slot: 'trinket', bonus: { def: 1 } })
    if (kind === 'pageBonus') onChange({ ...base, kind, stat: 'roll', amount: 1 })
    if (kind === 'ration' || kind === 'cure') onChange({ ...base, kind })
  }
  const known = ITEM_KINDS.some(([k]) => k === it.kind)
  return (
    <>
      <Text label="Name" value={it.name} onChange={(name) => onChange({ ...it, name })} />
      <Area label="Description" value={it.text} onChange={(text) => onChange({ ...it, text })} rows={2} />
      <Num label="Price" value={it.price} min={0} onChange={(price) => onChange({ ...it, price })} />
      {known ? <Pick label="Kind" value={it.kind as (typeof ITEM_KINDS)[number][0]} options={ITEM_KINDS} onChange={switchKind} /> : <p className="st-hint">Kind: {it.kind} (edit in the pack file)</p>}
      {it.kind === 'heal' && (
        <div className="st-grid">
          <Num label="Die" value={it.die} min={2} onChange={(die) => onChange({ ...it, die })} />
          <Num label="Plus" value={it.bonus} onChange={(bonus) => onChange({ ...it, bonus })} />
        </div>
      )}
      {it.kind === 'gear' && (
        <div className="st-grid">
          <Pick label="Worn on" value={it.slot} options={SLOTS} onChange={(slot) => onChange({ ...it, slot })} />
          <Pick
            label="Bonus to"
            value={(Object.keys(it.bonus)[0] as StatKey) ?? 'def'}
            options={STATS}
            onChange={(stat) => onChange({ ...it, bonus: { [stat]: Object.values(it.bonus)[0] ?? 1 } })}
          />
          <Num label="Bonus" value={Object.values(it.bonus)[0] ?? 1} onChange={(v) => onChange({ ...it, bonus: { [Object.keys(it.bonus)[0] ?? 'def']: v } })} />
        </div>
      )}
      {it.kind === 'pageBonus' && (
        <div className="st-grid">
          <Pick label="Bonus to" value={it.stat} options={STATS} onChange={(stat) => onChange({ ...it, stat })} />
          <Num label="Bonus" value={it.amount} onChange={(amount) => onChange({ ...it, amount })} />
        </div>
      )}
    </>
  )
}
