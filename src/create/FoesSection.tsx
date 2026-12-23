import type { CraftDef, EnemyDef } from '@questender/engine/types'
import { Area, Check, Item, ListBox, Num, Text } from './fields'
import { removeAt, replaceAt } from './lists'
import { newCraft, newEnemy, uniqueId, type DraftPack } from './model'
import { PortraitImage } from './PortraitImage'
import { imageUrl } from '../ui/imageUrl'
import type { StudioClient } from './studioClient'

/** Foes and enemy craft: what combat and dogfight pages pick from. */
export function FoesSection({ pack, onChange, client }: { pack: DraftPack; onChange: (p: DraftPack) => void; client: StudioClient | null }) {
  const enemies = pack.content.enemies ?? []
  const craft = pack.content.craft ?? []
  const set = (patch: Partial<DraftPack['content']>) => onChange({ ...pack, content: { ...pack.content, ...patch } })
  return (
    <div className="st-section">
      <h2>Foes</h2>
      <p className="st-hint">Combat pages pick foes from here{pack.rulesetId === 'frontier' ? ', and dogfights pick craft' : ''}, along with the shared foes every campaign has.</p>

      <ListBox title="Foes" addLabel="Add a foe" onAdd={() => set({ enemies: [...enemies, newEnemy(uniqueId(pack.id, 'foe', enemies.map((e) => e.id)))] })}>
        {enemies.map((e, i) => {
          const put = (patch: Partial<EnemyDef>) => set({ enemies: replaceAt(enemies, i, { ...e, ...patch }) })
          return (
            <Item
              key={e.id}
              title={e.name || e.id}
              meta={`${e.boss ? 'Boss. ' : ''}Armour ${e.ac}, toughness ${e.toughness}, hits ${e.hits}, damage ${e.dmg}`}
              thumb={e.image ? imageUrl(e.image.key) : null}
              onRemove={() => set({ enemies: removeAt(enemies, i) })}
            >
              <div className="st-cols">
                <div className="st-col">
                  <Text label="Name" value={e.name} onChange={(name) => put({ name })} />
                  <Area label="Description" value={e.text} onChange={(text) => put({ text })} rows={3} />
                  <Check label="A boss: drawn large, with a Boss tag" checked={!!e.boss} onChange={(boss) => put({ boss: boss || undefined })} />
                  <div className="st-grid st-grid-tight">
                    <Num label="Armour (attack to hit)" value={e.ac} min={1} onChange={(ac) => put({ ac })} />
                    <Num label="Toughness" value={e.toughness} min={1} onChange={(toughness) => put({ toughness })} hint="Its health is a multiple of this." />
                    <Num label="Hits (defense to halve damage)" value={e.hits} min={1} onChange={(hits) => put({ hits })} />
                    <Num label="Damage" value={e.dmg} min={0} onChange={(dmg) => put({ dmg })} />
                  </div>
                </div>
                <div className="st-col">
                  <PortraitImage image={e.image} name={e.name} client={client} onChange={(image) => put({ image })} />
                </div>
              </div>
            </Item>
          )
        })}
      </ListBox>

      {pack.rulesetId === 'frontier' && (
        <ListBox title="Enemy craft (dogfights)" addLabel="Add a craft" onAdd={() => set({ craft: [...craft, newCraft(uniqueId(pack.id, 'craft', craft.map((c) => c.id)))] })}>
          {craft.map((c, i) => {
            const put = (patch: Partial<CraftDef>) => set({ craft: replaceAt(craft, i, { ...c, ...patch }) })
            return (
              <Item key={c.id} title={c.name || c.id} meta={`Evade ${c.evade}, aim ${c.aim}, damage ${c.dmg}`} onRemove={() => set({ craft: removeAt(craft, i) })}>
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

    </div>
  )
}
