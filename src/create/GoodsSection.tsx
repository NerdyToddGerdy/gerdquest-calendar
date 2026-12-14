import type { GearSlot, ItemDef, StatKey } from '@questender/engine/types'
import { Area, Item, ListBox, Num, Pick, Text } from './fields'
import { removeAt, replaceAt } from './lists'
import { newItem, uniqueId, type DraftPack } from './model'

/** Items: what shop pages sell and pages give. */
export function GoodsSection({ pack, onChange }: { pack: DraftPack; onChange: (p: DraftPack) => void }) {
  const items = pack.content.items ?? []
  const set = (patch: Partial<DraftPack['content']>) => onChange({ ...pack, content: { ...pack.content, ...patch } })
  return (
    <div className="st-section">
      <h2>Goods</h2>
      <p className="st-hint">Shops sell these items, and pages can give them, along with the shared ones every campaign has.</p>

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
