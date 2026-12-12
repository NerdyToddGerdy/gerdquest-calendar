import { WEEKDAY_NAMES } from '@questender/engine/calendar'
import type { RulesetId } from '@questender/engine/types'
import { Area, Check, Field, Num, Pick, Text } from './fields'
import { datePages, datingOf, slug, type DraftPack } from './model'

const RULESETS: readonly (readonly [RulesetId, string])[] = [
  ['modern', 'Modern (2024 rules)'],
  ['frontier', 'Frontier (2023 rules: ships and dogfights)'],
  ['classic', 'Classic (2022 rules: spell and chi points, followers)'],
]

export function CampaignSection({ pack, onChange }: { pack: DraftPack; onChange: (p: DraftPack) => void }) {
  const dating = datingOf(pack)
  const redate = (d: Partial<typeof dating>) => onChange(datePages(pack, { ...dating, ...d }))
  const theme = pack.theme ?? { scene: 'inn', mood: 'Adventure', tags: [], color: { light: '#8a5300', dark: '#e8b25a' } }
  return (
    <div className="st-section">
      <h2>Campaign</h2>
      <Text label="Title" value={pack.title} onChange={(title) => onChange({ ...pack, title })} />
      <Text
        label="Campaign id"
        value={pack.id}
        onChange={(id) => onChange({ ...pack, id: slug(id, '') })}
        hint="Lower-case letters, digits and dashes. It can't change once the campaign is published."
      />
      <Area label="Blurb" value={pack.blurb} onChange={(blurb) => onChange({ ...pack, blurb })} hint="One or two sentences on the New Campaign screen. Don't give away the story." rows={3} />
      <Pick label="Rules" value={pack.rulesetId} options={RULESETS} onChange={(rulesetId) => onChange({ ...pack, rulesetId })} />

      <h3>Calendar</h3>
      <fieldset className="st-weekdays">
        <legend>Start day of the week</legend>
        <p className="st-hint">Every run starts on this weekday, so weekend pages and the Sunday lottery line up.</p>
        {WEEKDAY_NAMES.map((name, i) => (
          <label key={name}>
            <input type="radio" name="start-weekday" checked={dating.startWeekday === i} onChange={() => redate({ startWeekday: i })} /> {name}
          </label>
        ))}
      </fieldset>
      <Num label="Written for the year" value={dating.year} min={2020} max={2100} onChange={(year) => redate({ year })} hint="Page dates in the editor come from this year. Players' runs move to their own dates." />
      <Check label="Saturday and Sunday share one page" checked={dating.weekendPages} onChange={(weekendPages) => redate({ weekendPages })} />
      <p className="st-hint">
        {pack.pages.length} day{pack.pages.length === 1 ? '' : 's'}, starting {WEEKDAY_NAMES[dating.startWeekday]} {pack.firstDate}.
      </p>

      <h3>Look on the New Campaign screen</h3>
      <Text label="Mood" value={theme.mood} onChange={(mood) => onChange({ ...pack, theme: { ...theme, mood } })} hint='A word or two, like "Ocean" or "Winter mystery".' />
      <Text
        label="Tags"
        value={theme.tags.join(', ')}
        onChange={(t) => onChange({ ...pack, theme: { ...theme, tags: t.split(',').map((x) => x.trim()).filter(Boolean) } })}
        hint="A few words hinting at the story, separated by commas."
      />
      <div className="st-row">
        <Field label="Colour (light theme)">{(id) => <input id={id} type="color" value={theme.color.light} onChange={(e) => onChange({ ...pack, theme: { ...theme, color: { ...theme.color, light: e.target.value } } })} />}</Field>
        <Field label="Colour (dark theme)">{(id) => <input id={id} type="color" value={theme.color.dark} onChange={(e) => onChange({ ...pack, theme: { ...theme, color: { ...theme.color, dark: e.target.value } } })} />}</Field>
      </div>
    </div>
  )
}
