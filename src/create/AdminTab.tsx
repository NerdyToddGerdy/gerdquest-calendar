import { useCallback, useEffect, useMemo, useState } from 'react'
import type { StudioPerson } from '@gerdquest/api-types/account'
import { STUDIO_GROUP_LABELS, STUDIO_GROUPS, type DraftSummary, type StudioGroup } from '@gerdquest/api-types/studio'
import { peopleRows, type PersonRow } from './adminPeople'
import { ApiError, SignedOut } from '../cloud/request'
import type { AdminClient } from './adminClient'
import { COLUMNS, shortTime, statsColumns, type StatsById } from './draftColumns'
import { DraftTable } from './DraftTable'
import { SortTable, type Column } from './SortTable'

// The creator page's Admin tab (ADR 0012), for admins only: everyone with
// studio access or with campaigns here, what each has made, and their levels.
// Levels are the identity service's account groups; a change applies at the
// person's next sign-in, when their token carries the new groups.

const lastSaved = (r: PersonRow) => r.drafts.reduce((m, d) => (d.updated > m ? d.updated : m), '')
const count = (r: PersonRow, s: DraftSummary['status']) => r.drafts.filter((d) => d.status === s).length
const tick = (on: boolean) => (on ? '✓' : '—')

export function AdminTab({ admin, drafts, stats, days, me, onOpen, onRefreshDrafts }: { admin: AdminClient; drafts: DraftSummary[]; stats: StatsById; days: number; me: string | null; onOpen: (id: string) => void; onRefreshDrafts: () => void }) {
  const [people, setPeople] = useState<StudioPerson[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [picked, setPicked] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [level, setLevel] = useState<StudioGroup>('creators')
  const [busy, setBusy] = useState(false)

  const load = useCallback(() => {
    admin.people().then(setPeople, (e: unknown) => setError(e instanceof SignedOut ? 'Your sign-in has expired: sign in again.' : (e as Error).message))
  }, [admin])
  useEffect(load, [load])

  const rows = useMemo(() => peopleRows(people ?? [], drafts), [people, drafts])
  const person = rows.find((r) => r.key === picked) ?? null

  async function change(what: string, act: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    setDone(null)
    try {
      await act()
      setDone(`${what} They'll see the change the next time they sign in.`)
      load()
      onRefreshDrafts()
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  const columns: Column<PersonRow>[] = [
    {
      key: 'email',
      label: 'Person',
      sort: (r) => r.email.toLocaleLowerCase(),
      cell: (r) => (
        <button type="button" className="st-link" onClick={() => setPicked(r.key)} aria-label={`${r.email}: details`}>
          {r.email}
        </button>
      ),
    },
    ...STUDIO_GROUPS.map((g) => ({ key: g, label: STUDIO_GROUP_LABELS[g], sort: (r: PersonRow) => (r.levels.includes(g) ? 1 : 0), cell: (r: PersonRow) => tick(r.levels.includes(g)) })),
    { key: 'drafts', label: 'Campaigns', sort: (r) => r.drafts.length },
    { key: 'review', label: 'In review', sort: (r) => count(r, 'submitted') },
    { key: 'approved', label: 'Approved', sort: (r) => count(r, 'approved') },
    { key: 'updated', label: 'Last saved', sort: lastSaved, cell: (r) => (lastSaved(r) ? shortTime(lastSaved(r)) : '—') },
    { key: 'account', label: 'Account', sort: (r) => (r.levels.length ? (r.enabled ? 'active' : 'disabled') : 'no access'), cell: (r) => (r.levels.length ? (r.enabled ? 'Active' : 'Disabled') : 'No access') },
  ]

  return (
    <section aria-labelledby="admin-h">
      <h2 id="admin-h">Studio people</h2>
      <p className="st-hint">Everyone with studio access, and anyone who made campaigns here. Choose a person to see their campaigns and change their access. Changes apply the next time they sign in.</p>
      {error && <p role="alert" className="st-error">{error}</p>}
      {done && <output className="st-ok st-block">{done}</output>}
      {!people && !error ? <output>Loading people…</output> : <SortTable label="Studio people" rows={rows} columns={columns} rowKey={(r) => r.key} initial="email" />}

      <form
        className="st-row"
        onSubmit={(e) => {
          e.preventDefault()
          const who = email.trim()
          if (!who) return
          void change(`${who} is now a ${STUDIO_GROUP_LABELS[level]}.`, async () => {
            const existing = people?.find((p) => p.email.toLowerCase() === who.toLowerCase())
            await admin.setLevels({ email: who, levels: [...new Set([...(existing?.levels ?? []), level])] })
            setEmail('')
          })
        }}
      >
        <label>
          Add a person (their account's email) <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} />
        </label>
        <label>
          as{' '}
          <select value={level} onChange={(e) => setLevel(e.target.value as StudioGroup)}>
            {STUDIO_GROUPS.map((g) => (
              <option key={g} value={g}>
                {STUDIO_GROUP_LABELS[g]}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={busy || !email.trim()}>Add</button>
      </form>
      <p className="st-hint">They need to have signed in to the game once, so their account exists.</p>

      {person && <PersonDetails key={person.key} person={person} me={me} busy={busy} stats={stats} days={days} onOpen={onOpen} onClose={() => setPicked(null)} change={change} admin={admin} />}
    </section>
  )
}

function PersonDetails({ person, me, busy, stats, days, admin, onOpen, onClose, change }: { person: PersonRow; me: string | null; busy: boolean; stats: StatsById; days: number; admin: AdminClient; onOpen: (id: string) => void; onClose: () => void; change: (what: string, act: () => Promise<unknown>) => Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const self = !!me && person.email.toLowerCase() === me.toLowerCase()
  const known = person.email !== 'unknown account'
  const setTo = (levels: StudioGroup[]) => change(`${person.email}'s access is updated.`, () => admin.setLevels({ email: person.email, levels }))
  return (
    <section className="st-person" aria-labelledby="person-h">
      <div className="st-row">
        <h3 id="person-h">{person.email}</h3>
        <button type="button" onClick={onClose}>Close</button>
      </div>
      <fieldset disabled={busy || !known}>
        <legend>Access</legend>
        {STUDIO_GROUPS.map((g) => {
          const on = person.levels.includes(g)
          const locked = self && g === 'owners'
          return (
            <label key={g} className="st-check">
              <input type="checkbox" checked={on} disabled={locked} onChange={() => void setTo(on ? person.levels.filter((x) => x !== g) : [...person.levels, g])} /> {STUDIO_GROUP_LABELS[g]}
              {locked && <span className="st-hint"> (you can't remove your own Admin level)</span>}
            </label>
          )
        })}
      </fieldset>
      {person.levels.length > 0 &&
        !self &&
        (confirming ? (
          <p className="st-row">
            Remove {person.email} from the studio? Their campaigns stay here.{' '}
            <button type="button" className="st-danger" disabled={busy} onClick={() => void change(`${person.email} no longer has studio access.`, () => admin.remove(person.sub!)).then(() => setConfirming(false))}>
              Yes, remove
            </button>{' '}
            <button type="button" onClick={() => setConfirming(false)}>Cancel</button>
          </p>
        ) : (
          <button type="button" className="st-danger" disabled={busy || !person.sub} onClick={() => setConfirming(true)}>
            Remove from the studio
          </button>
        ))}
      <h4>Their campaigns</h4>
      {person.drafts.length === 0 ? (
        <p>None yet.</p>
      ) : (
        <>
          <p className="st-hint">Analytics cover the last {days} days, for campaigns that have been published.</p>
          <DraftTable label={`${person.email}'s campaigns`} drafts={person.drafts} columns={[COLUMNS.title(onOpen), COLUMNS.status, COLUMNS.problems, ...statsColumns(stats), COLUMNS.updated]} />
        </>
      )}
    </section>
  )
}
