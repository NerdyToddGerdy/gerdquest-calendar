// The campaign studio's one table (src/create/campaignRows.ts): rows from
// drafts and the catalog, filters, and which toolbar actions a selection allows.
// The table itself renders in studio-page.test.tsx.
import { describe, expect, it } from 'vitest'
import type { PublishedCampaign } from '@gerdquest/api-types/commerce'
import type { DraftSummary } from '@gerdquest/api-types/studio'
import { actionsFor, campaignRows, completion, confirmWarnings, sentLabel, filterRows, NO_FILTERS, ownerChoices, pagesPerRun, statusCounts, statusLabel, trend, type CampaignRow } from '../src/create/campaignRows'

const d = (id: string, extra: Partial<DraftSummary> = {}): DraftSummary => ({ id, title: id, status: 'draft', revision: 1, problems: 0, updated: '2026-12-14T12:00:00Z', mine: true, ...extra })
const live = (campaignId: string, archived: string | null = null): PublishedCampaign => ({ campaignId, title: campaignId, version: '1', free: true, updated: '2026-12-01T00:00:00Z', archived })
const admin = { admin: true, stage: 'dev' }
const creator = { admin: false, stage: 'dev' }
const can = (rows: CampaignRow[], who = admin) => Object.fromEntries(actionsFor(rows, who).map((a) => [a.id, a.enabled]))

describe('campaign rows', () => {
  it('names each owner from the viewer side', () => {
    const rows = campaignRows([d('mine'), d('theirs', { mine: false, ownerEmail: 'amy@example.test' }), d('game', { builtIn: 'starwake', mine: false }), d('lent', { shared: true, mine: undefined })])
    expect(rows.map((r) => [r.owner, r.ownerLabel])).toEqual([
      ['you', 'You'],
      ['other', 'amy@example.test'],
      ['game', 'The game'],
      ['shared', 'Shared with you'],
    ])
  })

  it('names a built-in owned by an account (studio:adopt) as that account, not the game', () => {
    const rows = campaignRows([d('mine', { builtIn: 'santa', mine: true }), d('theirs', { builtIn: 'thaw', mine: false, ownerEmail: 'boss@example.test' }), d('game', { builtIn: 'verdant', mine: false })])
    expect(rows.map((r) => r.ownerLabel)).toEqual(['You', 'boss@example.test', 'The game'])
  })

  it('adds catalog entries no draft matches, and lets the catalog say whether a published one is taken down', () => {
    const rows = campaignRows([d('a', { status: 'published', published: { campaignId: 'alpha', at: 'x', free: true } }), d('b', { status: 'draft', campaignId: 'beta' })], [live('alpha', '2026-12-10T00:00:00Z'), live('beta'), live('gamma')])
    expect(rows.map((r) => [r.key, r.status])).toEqual([
      ['a', 'taken_down'],
      // A newer draft of a live campaign stays a draft.
      ['b', 'draft'],
      ['live:gamma', 'published'],
    ])
    expect(rows[2]).toMatchObject({ owner: 'none', ownerLabel: '—', campaignId: 'gamma' })
  })

  it('shows a built-in nobody has changed as it is in the game', () => {
    const [r] = campaignRows([d('g', { builtIn: 'starwake', revision: 0 })])
    expect(statusLabel(r!)).toBe('As in the game')
  })
})

describe('filters', () => {
  const rows = campaignRows([d('Alpha', { status: 'submitted' }), d('Beta'), d('Gamma', { mine: false, ownerEmail: 'amy@example.test', status: 'submitted', campaignId: 'gamma-1' })])
  const titles = (f: Partial<typeof NO_FILTERS>) => filterRows(rows, { ...NO_FILTERS, ...f }).map((r) => r.title)

  it('narrows by status, owner and a search of title, owner and id', () => {
    expect(titles({})).toEqual(['Alpha', 'Beta', 'Gamma'])
    expect(titles({ statuses: ['submitted'] })).toEqual(['Alpha', 'Gamma'])
    expect(titles({ owner: 'you' })).toEqual(['Alpha', 'Beta'])
    expect(titles({ owner: 'email:amy@example.test' })).toEqual(['Gamma'])
    expect(titles({ q: 'AMY' })).toEqual(['Gamma'])
    expect(titles({ q: 'gamma-1' })).toEqual(['Gamma'])
  })

  it('counts each status under the other filters', () => {
    expect([...statusCounts(rows, { ...NO_FILTERS, owner: 'you' })]).toEqual([
      ['submitted', 1],
      ['draft', 1],
    ])
  })

  it('offers only the owners present, then each creator', () => {
    expect(ownerChoices(rows)).toEqual([
      ['all', 'Everyone'],
      ['you', 'You'],
      ['email:amy@example.test', 'amy@example.test'],
    ])
  })
})

describe('actions on the ticked campaigns', () => {
  const rows = (...ds: DraftSummary[]) => campaignRows(ds)

  it('offers nothing until something is ticked, and says so', () => {
    const acts = actionsFor([], admin)
    expect(acts.every((a) => !a.enabled && a.why === 'Select campaigns first')).toBe(true)
  })

  it('keeps review and publishing for admins', () => {
    expect(actionsFor(rows(d('a')), creator).map((a) => a.id)).toEqual(['export', 'delete'])
  })

  it('walks the review: start, approve or send back as needs fixes', () => {
    expect(can(rows(d('a', { status: 'submitted', mine: false })))).toMatchObject({ startReview: true, approve: true, needsFixes: true, publishFree: false })
    expect(can(rows(d('a', { status: 'in_review', mine: false })))).toMatchObject({ startReview: false, approve: true, needsFixes: true })
    expect(can(rows(d('a', { status: 'approved', mine: false })))).toMatchObject({ approve: false, needsFixes: true, publishFree: true })
    expect(can(rows(d('a', { status: 'needs_fixes', mine: false })))).toMatchObject({ approve: false, needsFixes: false })
  })

  it('lets an admin send several drafts for review at once, once their problems are fixed', () => {
    expect(can(rows(d('a'), d('b', { status: 'needs_fixes', mine: false })))).toMatchObject({ sendForReview: true })
    const acts = actionsFor(rows(d('a'), d('Broken', { problems: 2 })), admin)
    expect(acts.find((a) => a.id === 'sendForReview')).toMatchObject({ enabled: false, why: '"Broken" has 2 problems to fix first' })
    expect(can(rows(d('a', { status: 'submitted' })))).toMatchObject({ sendForReview: false })
    expect(actionsFor(rows(d('a')), creator).map((a) => a.id)).not.toContain('sendForReview')
  })

  it('sends only campaigns published here on to the next stage, and only where there is one', () => {
    const pub = { campaignId: 'alpha', at: 'x', free: true }
    const dev = { admin: true, stage: 'dev', promoteTo: 'prod' }
    expect(can(rows(d('a', { status: 'published', published: pub })), dev)).toMatchObject({ sendOn: true })
    expect(actionsFor(rows(d('a', { status: 'published', published: pub })), dev).find((a) => a.id === 'sendOn')!.label).toBe('Send to prod…')
    expect(can(rows(d('a', { status: 'approved' })), dev)).toMatchObject({ sendOn: false })
    expect(can(rows(d('a', { status: 'published', published: pub, builtIn: 'santa' })), dev)).toMatchObject({ sendOn: false })
    expect(actionsFor(rows(d('a')), admin).map((a) => a.id)).not.toContain('sendOn')
    expect(actionsFor(rows(d('a')), { ...creator, promoteTo: 'prod' }).map((a) => a.id)).not.toContain('sendOn')
  })

  it('warns before publishing over a live version or sending on again, and labels what the other stage did', () => {
    const dev = { admin: true, stage: 'dev', promoteTo: 'prod' }
    const live = { campaignId: 'alpha', title: 'Alpha', free: true, archived: false, updated: '2026-11-02T10:00:00Z' } as never
    const [published] = campaignRows([d('a', { status: 'approved', campaignId: 'alpha' } as never)], [live])
    expect(confirmWarnings('publishFree', [published], dev)).toEqual([expect.stringContaining('is live on dev (since 2026-11-02)')])
    expect(confirmWarnings('publishFree', rows(d('b', { status: 'approved' })), dev)).toEqual([])
    const sent = (sentTo: object) => rows(d('a', { status: 'published', sentTo: { stage: 'prod', at: '2026-12-21T11:00:00Z', ...sentTo } } as never))
    expect(confirmWarnings('sendOn', sent({}), dev)).toEqual([expect.stringContaining('was sent to prod on 2026-12-21: sending again replaces that copy')])
    expect(confirmWarnings('sendOn', sent({ result: 'refused', reason: 'a draft of alpha was written here' }), dev)).toEqual([expect.stringContaining('refused there (a draft of alpha was written here)')])
    expect(confirmWarnings('sendOn', rows(d('a', { status: 'published' })), dev)).toEqual([])
    expect(sentLabel({ stage: 'prod', at: 'x' }).label).toBe('sent to prod')
    expect(sentLabel({ stage: 'prod', at: 'x', result: 'ready' }).label).toBe('ready on prod')
    expect(sentLabel({ stage: 'prod', at: 'x', result: 'needs_fixes', reason: '2 problems to fix on prod' }).tip).toContain('2 problems to fix on prod')
    expect(sentLabel({ stage: 'prod', at: 'x', result: 'refused', reason: 'nope' })).toMatchObject({ label: 'refused by prod', tip: expect.stringContaining('nope') })
  })

  it('enables an action only when it applies to every row, naming the first that stops it', () => {
    const acts = actionsFor(rows(d('Ready', { status: 'approved' }), d('Rough')), admin)
    const approve = acts.find((a) => a.id === 'publishFree')!
    expect(approve.enabled).toBe(false)
    expect(approve.why).toBe('"Rough" is draft, not ready to publish')
  })

  it('sells only campaigns whose creator said the art is their own; built-ins ship with the game', () => {
    const own = { version: 2, at: '', aiArt: false }
    expect(can(rows(d('a', { status: 'approved', rights: own })))).toMatchObject({ publishFree: true, publishSale: true })
    expect(can(rows(d('a', { status: 'approved', rights: { ...own, aiArt: true } })))).toMatchObject({ publishFree: true, publishSale: false })
    expect(can(rows(d('a', { status: 'approved' })))).toMatchObject({ publishSale: false })
    expect(can(rows(d('a', { status: 'approved', builtIn: 'starwake' })))).toMatchObject({ publishFree: false })
  })

  it('takes down what is published and restores what is taken down, catalog-only rows too', () => {
    const pub = { campaignId: 'alpha', at: 'x', free: true }
    expect(can(rows(d('a', { status: 'published', published: pub })))).toMatchObject({ takeDown: true, restore: false })
    expect(can(rows(d('a', { status: 'taken_down', published: pub })))).toMatchObject({ takeDown: false, restore: true })
    expect(can(campaignRows([], [live('gamma')]))).toMatchObject({ takeDown: true, export: false, delete: false })
  })

  it('deletes only drafts the viewer may: never a built-in or one shared with them', () => {
    expect(can(rows(d('a')), creator)).toMatchObject({ delete: true, export: true })
    expect(can(rows(d('a', { shared: true })), creator)).toMatchObject({ delete: false, export: true })
    expect(can(rows(d('a', { builtIn: 'starwake' })))).toMatchObject({ delete: false })
    expect(can(rows(d('a', { mine: false })), creator)).toMatchObject({ delete: false })
    expect(can(rows(d('a', { mine: false })))).toMatchObject({ delete: true })
  })
})

describe('monitoring numbers', () => {
  const s = (started: number, finished: number, pages: number) => ({ campaign: 'x', started, finished, pages, ratings: 0, stars: null })

  it('works out completion and pages per run, with nothing to say before any run', () => {
    expect(completion(s(8, 2, 40))).toBe(25)
    expect(pagesPerRun(s(3, 0, 10))).toBe(3.3)
    expect(completion(s(0, 0, 5))).toBeNull()
    expect(pagesPerRun(undefined)).toBeNull()
  })

  it('compares the second half of the period with the first', () => {
    expect(trend([1, 1, 2, 2])).toBe(100)
    expect(trend([4, 4, 2, 2])).toBe(-50)
    expect(trend([0, 0, 0, 3])).toBe('new')
    expect(trend([0, 0, 0, 0])).toBeNull()
    // An odd number of days leaves the oldest out.
    expect(trend([9, 1, 1])).toBe(0)
  })
})
