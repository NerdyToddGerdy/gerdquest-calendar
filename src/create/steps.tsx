// Editors for what happens on a page: steps, their options, skill checks with
// result bands, and the effects each outcome has.
import { TRAIT_NAMES, TRAITS, type Band, type Effect, type MapSpot, type Option, type Step, type Trait } from '@questender/engine/types'
import { Area, Check, MultiSelect, Num, Pick, Text } from './fields'
import { removeAt, replaceAt } from './lists'
import { newStep } from './model'
import { rollTagsHint, tagOptions, tidyTag } from './tags'

export interface Choices {
  /** Items a page can give or sell: [id, name]. */
  items: (readonly [string, string])[]
  heroes: (readonly [string, string])[]
  /** Tags the campaign's always-on abilities give a bonus to, for the roll tags hint. */
  abilityTags?: string[]
  /** Tags already on the campaign's rolls, offered first after the abilities' ones. */
  rollTags?: string[]
}

const EFFECTS = [
  ['glint', 'Gain or lose coin'],
  ['damage', 'Take damage'],
  ['heal', 'Heal'],
  ['item', 'Get an item'],
  ['virtue', 'Virtue'],
  ['flag', 'Set a story flag'],
  ['legacy', 'Earn a legacy mark'],
  ['condition', 'Poisoned or cursed'],
  ['levelUp', 'Level up'],
  ['boon', 'Gain a boon'],
] as const
type EffectKind = (typeof EFFECTS)[number][0]

function blankEffect(kind: EffectKind, c: Choices): Effect {
  switch (kind) {
    case 'glint':
    case 'damage':
    case 'heal':
    case 'virtue':
      return { type: kind, amount: 1 }
    case 'item':
      return { type: 'item', id: c.items[0]?.[0] ?? '', qty: 1 }
    case 'flag':
    case 'legacy':
      return { type: kind, id: '' }
    case 'condition':
      return { type: 'condition', poisoned: true }
    case 'levelUp':
    case 'boon':
      return { type: kind }
  }
}

export function EffectsEditor({ effects = [], onChange, choices }: { effects?: Effect[]; onChange: (e: Effect[] | undefined) => void; choices: Choices }) {
  const set = (list: Effect[]) => onChange(list.length ? list : undefined)
  const known = (e: Effect) => EFFECTS.some(([k]) => k === e.type)
  return (
    <div className="st-effects">
      {effects.map((e, i) => (
        <div key={i} className="st-effect">
          {known(e) ? (
            <Pick label="Effect" value={e.type as EffectKind} options={EFFECTS} onChange={(k) => set(replaceAt(effects, i, blankEffect(k, choices)))} />
          ) : (
            <p className="st-hint">Effect "{e.type}" (edit in the pack file)</p>
          )}
          {'amount' in e && <Num label="Amount" value={e.amount} onChange={(amount) => set(replaceAt(effects, i, { ...e, amount }))} />}
          {e.type === 'item' && (
            <>
              <Pick label="Item" value={e.id} options={choices.items} onChange={(id) => set(replaceAt(effects, i, { ...e, id }))} />
              <Num label="How many" value={e.qty ?? 1} min={1} onChange={(qty) => set(replaceAt(effects, i, { ...e, qty }))} />
            </>
          )}
          {(e.type === 'flag' || e.type === 'legacy') && (
            <Text
              label={e.type === 'flag' ? 'Flag name' : 'Mark name'}
              value={e.id}
              onChange={(id) => set(replaceAt(effects, i, { ...e, id: id.replace(/[^a-z0-9_:-]/gi, '_') }))}
              hint="Later options can require it; achievements can wait for it."
            />
          )}
          {e.type === 'condition' && (
            <Pick label="Condition" value={e.cursed ? 'cursed' : 'poisoned'} options={[['poisoned', 'Poisoned'], ['cursed', 'Cursed']]} onChange={(v) => set(replaceAt(effects, i, { type: 'condition', [v]: true }))} />
          )}
          <button type="button" className="st-small" onClick={() => set(removeAt(effects, i))}>
            Remove effect
          </button>
        </div>
      ))}
      <button type="button" className="st-small" onClick={() => set([...effects, blankEffect('glint', choices)])}>
        Add an effect
      </button>
    </div>
  )
}

function BandsEditor({ bands, onChange, choices }: { bands: Band[]; onChange: (b: Band[]) => void; choices: Choices }) {
  return (
    <div className="st-bands">
      {bands.map((b, i) => (
        <fieldset key={i}>
          <legend>
            Result {i + 1}: total {b.min ?? '…'} to {b.max ?? '…'}
          </legend>
          <div className="st-grid">
            <Num label="From total" value={b.min ?? 0} onChange={(min) => onChange(replaceAt(bands, i, { ...b, min: min || undefined }))} hint="0 = any low roll" />
            <Num label="To total" value={b.max ?? 0} onChange={(max) => onChange(replaceAt(bands, i, { ...b, max: max || undefined }))} hint="0 = any high roll" />
          </div>
          <Area label="What happens" value={b.text} onChange={(text) => onChange(replaceAt(bands, i, { ...b, text }))} rows={2} />
          <EffectsEditor effects={b.effects} onChange={(effects) => onChange(replaceAt(bands, i, { ...b, effects }))} choices={choices} />
          <button type="button" className="st-small" onClick={() => onChange(removeAt(bands, i))}>
            Remove result
          </button>
        </fieldset>
      ))}
      <button type="button" className="st-small" onClick={() => onChange([...bands, { text: '' }])}>
        Add a result
      </button>
    </div>
  )
}

function OptionEditor({ option: o, onChange, choices }: { option: Option; onChange: (o: Option) => void; choices: Choices }) {
  const toggleCheck = (on: boolean) => {
    if (on) {
      const { result: _r, ...rest } = o
      onChange({ ...rest, check: { trait: 'str' }, bands: [{ max: 9, text: 'It goes badly.' }, { min: 10, text: 'It goes well.' }] })
    } else {
      const { check: _c, bands: _b, ...rest } = o
      onChange({ ...rest, result: '' })
    }
  }
  return (
    <>
      <Text label="Choice label" value={o.label} onChange={(label) => onChange({ ...o, label })} hint='What the button says, like "Climb the wall".' />
      <Check label="Roll a skill check" checked={!!o.check} onChange={toggleCheck} />
      {o.check ? (
        <>
          <Pick
            label="Skill"
            value={o.check.trait}
            options={TRAITS.map((t) => [t, TRAIT_NAMES[t]] as const)}
            onChange={(trait: Trait) => onChange({ ...o, check: { ...o.check!, trait } })}
            hint="A d20 plus the hero's skill. Each result below covers a range of totals."
          />
          <MultiSelect
            label="Roll tags (optional)"
            values={o.check.tags ?? []}
            options={tagOptions([
              [choices.abilityTags ?? [], 'an ability looks for it'],
              [choices.rollTags ?? [], 'on another roll'],
            ])}
            create={tidyTag}
            onChange={(tags) => {
              const { tags: _t, ...check } = o.check!
              onChange({ ...o, check: tags.length ? { ...check, tags } : check })
            }}
            hint={rollTagsHint(choices.abilityTags)}
          />
          <BandsEditor bands={o.bands ?? []} onChange={(bands) => onChange({ ...o, bands })} choices={choices} />
        </>
      ) : (
        <Area label="What happens" value={o.result ?? ''} onChange={(result) => onChange({ ...o, result })} rows={2} />
      )}
      <h5>Effects whatever the result</h5>
      <EffectsEditor effects={o.effects} onChange={(effects) => onChange({ ...o, effects })} choices={choices} />
      <MapSpotEditor at={o.at} onChange={(at) => onChange({ ...o, at })} />
      <Text
        label="Only with (optional)"
        value={o.requires ?? ''}
        onChange={(r) => onChange({ ...o, requires: r.trim() || undefined })}
        hint='A flag or legacy mark from an earlier page; start with "!" for "only without". To count them, write prefix*>=n, like tb_guest_*>=12.'
      />
    </>
  )
}

/** An option's place on the page's picture: shown there as a pin the player can pick (a map choice). */
function MapSpotEditor({ at, onChange }: { at: MapSpot | undefined; onChange: (at: MapSpot | undefined) => void }) {
  if (!at)
    return (
      <p className="st-hint">
        <button type="button" className="st-small" onClick={() => onChange({ x: 50, y: 50 })}>
          Put it on the map
        </button>{' '}
        Shows this choice as a pin on the page's picture, too.
      </p>
    )
  return (
    <fieldset className="st-map-spot">
      <legend>On the map</legend>
      <div className="st-grid">
        <Num label="From the left (%)" value={at.x} min={0} max={100} onChange={(x) => onChange({ ...at, x })} />
        <Num label="From the top (%)" value={at.y} min={0} max={100} onChange={(y) => onChange({ ...at, y })} />
      </div>
      <p className="st-hint">Or pick it under the page's picture and click where it goes.</p>
      <button type="button" className="st-small" onClick={() => onChange(undefined)}>
        Take it off the map
      </button>
    </fieldset>
  )
}

export function StepsEditor({ steps, onChange, choices }: { steps: Step[]; onChange: (s: Step[]) => void; choices: Choices }) {
  return (
    <div className="st-steps">
      {steps.map((st, i) => (
        <fieldset key={i} className="st-step">
          <legend>Step {i + 1}</legend>
          <Text label="Step title (optional)" value={st.title ?? ''} onChange={(title) => onChange(replaceAt(steps, i, { ...st, title: title || undefined }))} />
          <p className="st-hint">{st.options.length === 1 ? 'One option: the player just does it.' : `${st.options.length} options: the player picks one.`}</p>
          {st.options.map((o, j) => (
            <details key={j} className="st-option" open={st.options.length === 1}>
              <summary>Option {j + 1}: {o.label || '(no label)'}</summary>
              <OptionEditor option={o} onChange={(v) => onChange(replaceAt(steps, i, { ...st, options: replaceAt(st.options, j, v) }))} choices={choices} />
              {st.options.length > 1 && (
                <button type="button" className="st-small" onClick={() => onChange(replaceAt(steps, i, { ...st, options: removeAt(st.options, j) }))}>
                  Remove option
                </button>
              )}
            </details>
          ))}
          <button type="button" className="st-small" onClick={() => onChange(replaceAt(steps, i, { ...st, options: [...st.options, { label: 'Another way', result: '' }] }))}>
            Add an option
          </button>
          <button type="button" className="st-small st-danger" onClick={() => onChange(removeAt(steps, i))}>
            Remove step {i + 1}
          </button>
        </fieldset>
      ))}
      <button type="button" onClick={() => onChange([...steps, newStep()])}>
        Add a step
      </button>
    </div>
  )
}
