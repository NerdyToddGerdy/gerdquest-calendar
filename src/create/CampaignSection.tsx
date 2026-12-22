import { WEEKDAY_NAMES } from '@questender/engine/calendar'
import type { Credit, RulesetId } from '@questender/engine/types'
import { CoverImage } from './CoverImage'
import { Area, Check, Field, MultiSelect, Num, Pick, Tags, Text } from './fields'
import type { StudioClient } from './studioClient'
import { datePages, datingOf, daysInMonth, monthName, seasonLabel, slug, type DraftPack } from './model'

const RULESETS: readonly (readonly [RulesetId, string])[] = [
  ['modern', 'Modern (2024 rules)'],
  ['frontier', 'Frontier (2023 rules: ships and dogfights)'],
  ['classic', 'Classic (2022 rules: spell and chi points, followers)'],
]

export function CampaignSection({ pack, onChange, client = null }: { pack: DraftPack; onChange: (p: DraftPack) => void; client?: StudioClient | null }) {
  const dating = datingOf(pack)
  const season = dating.season
  const redate = (d: Partial<typeof dating>) => onChange(datePages(pack, { ...dating, ...d }))
  const credits = pack.credits ?? []
  // Every name already credited, so a writer can be picked as the artist too (and the other way round).
  const known = [...new Set(credits.map((c) => c.name))].map((n) => [n, n] as const)
  const setCredits = (role: Credit['role'], picked: string[]) => {
    const kept = (n: string) => credits.find((c) => c.role === role && c.name === n) ?? { role, name: n }
    const next = [...credits.filter((c) => c.role !== role), ...picked.map(kept)].sort((a, b) => (a.role === b.role ? 0 : a.role === 'writer' ? -1 : 1))
    onChange({ ...pack, credits: next.length ? next : undefined })
  }
  const theme = pack.theme ?? { scene: 'inn', mood: 'Adventure', tags: [], color: { light: '#8a5300', dark: '#e8b25a' } }
  return (
    <div className="st-section">
      <h2>Campaign</h2>
      <div className="st-cols">
      <div className="st-col">
      <Text label="Title" value={pack.title} onChange={(title) => onChange({ ...pack, title })} />
      <Text
        label="Campaign id"
        value={pack.id}
        onChange={(id) => onChange({ ...pack, id: slug(id, '') })}
        hint="Lower-case letters, digits and dashes. It can't change once the campaign is published."
      />
      <Area label="Blurb" value={pack.blurb} onChange={(blurb) => onChange({ ...pack, blurb })} hint="One or two sentences on the New Campaign screen. Don't give away the story." rows={3} />
      <Pick label="Rules" value={pack.rulesetId} options={RULESETS} onChange={(rulesetId) => onChange({ ...pack, rulesetId })} />

      <h3>Credits</h3>
      <p className="st-hint">Printed on the book's title page and in the Bookshop. Type a name and press Enter to add it.</p>
      <MultiSelect
        label="Written by"
        values={credits.filter((c) => c.role === 'writer').map((c) => c.name)}
        options={known}
        create={(typed) => typed.trim().slice(0, 80)}
        onChange={(v) => setCredits('writer', v)}
        empty="No names yet: type one."
      />
      <MultiSelect
        label="Art by"
        values={credits.filter((c) => c.role === 'artist').map((c) => c.name)}
        options={known}
        create={(typed) => typed.trim().slice(0, 80)}
        onChange={(v) => setCredits('artist', v)}
        empty="No names yet: type one."
      />

      </div>
      <div className="st-col">
      <h3>Calendar</h3>
      <fieldset className="st-weekdays">
        <legend>When a run starts</legend>
        <label>
          <input type="radio" name="start-kind" checked={!dating.season} onChange={() => redate({ season: undefined })} /> Any time, on a set day of the week
        </label>
        <label>
          <input type="radio" name="start-kind" checked={!!dating.season} onChange={() => redate({ season: { month: 4, label: seasonLabel(4) } })} /> Every year, on the 1st of a month (a seasonal event)
        </label>
      </fieldset>
      {season ? (
        <>
          <Pick
            label="Month"
            value={String(season.month)}
            options={Array.from({ length: 12 }, (_, i) => [String(i + 1), monthName(i + 1)] as const)}
            onChange={(m) => redate({ season: { month: Number(m), label: season.label === seasonLabel(season.month) ? seasonLabel(Number(m)) : season.label } })}
          />
          <Text label="Event name" value={season.label} onChange={(label) => redate({ season: { ...season, label } })} hint='Shown in the Bookshop, like "April event".' />
          <p className="st-hint">
            Every run starts on {monthName(season.month)} 1, one page a day. Players can start it from then until a week after its last page, and it comes back every year.
          </p>
          {pack.pages.length > daysInMonth(dating.year, season.month) && (
            <p className="st-hint">
              {pack.pages.length} days run past the end of {monthName(season.month)} ({daysInMonth(dating.year, season.month)} days).
            </p>
          )}
        </>
      ) : (
        <>
          <fieldset className="st-weekdays">
            <legend>Start day of the week</legend>
            <p className="st-hint">Every run starts on this weekday, so weekend pages and the Sunday lottery line up.</p>
            {WEEKDAY_NAMES.map((name, i) => (
              <label key={name}>
                <input type="radio" name="start-weekday" checked={dating.startWeekday === i} onChange={() => redate({ startWeekday: i })} /> {name}
              </label>
            ))}
          </fieldset>
          <Check label="Saturday and Sunday share one page" checked={dating.weekendPages} onChange={(weekendPages) => redate({ weekendPages })} />
        </>
      )}
      <Num label="Written for the year" value={dating.year} min={2020} max={2100} onChange={(year) => redate({ year })} hint="Page dates in the editor come from this year. Players' runs move to their own dates." />
      <p className="st-hint">
        {pack.pages.length} day{pack.pages.length === 1 ? '' : 's'}, starting {WEEKDAY_NAMES[dating.startWeekday]} {pack.firstDate}.
      </p>

      <h3>Look on the New Campaign screen</h3>
      <Text label="Mood" value={theme.mood} onChange={(mood) => onChange({ ...pack, theme: { ...theme, mood } })} hint='A word or two, like "Ocean" or "Winter mystery".' />
      <Tags label="Tags" tags={theme.tags} onChange={(tags) => onChange({ ...pack, theme: { ...theme, tags } })} hint="A few words hinting at the story, separated by commas." />
      <div className="st-row">
        <Field label="Colour (light theme)">{(id) => <input id={id} type="color" value={theme.color.light} onChange={(e) => onChange({ ...pack, theme: { ...theme, color: { ...theme.color, light: e.target.value } } })} />}</Field>
        <Field label="Colour (dark theme)">{(id) => <input id={id} type="color" value={theme.color.dark} onChange={(e) => onChange({ ...pack, theme: { ...theme, color: { ...theme.color, dark: e.target.value } } })} />}</Field>
      </div>
      <CoverImage
        cover={theme.cover}
        firstDay={pack.pages.find((p) => p.image)?.image}
        title={pack.title}
        client={client}
        onChange={(cover) => {
          const { cover: _old, ...rest } = theme
          onChange({ ...pack, theme: cover ? { ...rest, cover } : rest })
        }}
      />
      </div>
      </div>
    </div>
  )
}
