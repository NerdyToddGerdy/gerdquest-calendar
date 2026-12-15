// The Bookshop's public catalog (#3): every campaign the commerce service
// offers, free and paid, as cards. Listings carry only what a card shows
// (LISTING_FIELDS), never anything from inside the story, and need no
// sign-in. They change only when a campaign is published or archived, so the
// browser keeps the answer for a while (the server's cache-control), and this
// asks at most once per visit.
import { useEffect, useState } from 'react'
import type { CatalogResponse } from '@gerdquest/api-types/commerce'
import type { CampaignRewards } from '@questender/engine/types'
import type { Listing } from '@questender/engine/packSchema'
import { daysBetween, type ISODate } from '@questender/engine/calendar'
import { commerceApiUrl } from './cloud/config'

export interface ShopListing {
  entry: Listing
  free: boolean
}

/** The public catalog, checked entry by entry; [] when there's no server, no connection or a bad answer. */
export async function fetchListings(base: string | null = commerceApiUrl, get: typeof fetch = fetch): Promise<ShopListing[]> {
  if (!base) return []
  try {
    const res = await get(`${base}/v1/catalog`)
    if (!res.ok) return []
    const body = (await res.json()) as CatalogResponse
    const { listingSchema } = await import('@questender/engine/packSchema')
    return (body.campaigns ?? []).flatMap((c) => {
      const p = listingSchema.safeParse(c.entry)
      return p.success ? [{ entry: p.data, free: c.free === true }] : []
    })
  } catch {
    return []
  }
}

let asked: Promise<ShopListing[]> | null = null

/** The listings, fetched once per visit ([] until they arrive). */
export function useListings(): ShopListing[] {
  const [listings, setListings] = useState<ShopListing[]>([])
  useEffect(() => {
    let live = true
    asked ??= fetchListings()
    void asked.then((l) => live && setListings(l))
    return () => {
      live = false
    }
  }, [])
  return listings
}

/** What a campaign's card says it earns by playing. Cosmetics are only ever earned, never sold (docs/PRINCIPLES.md). */
export function rewardsLine(r: CampaignRewards | undefined): string | null {
  if (!r) return null
  const looks = [r.styles.dice.name, r.styles.paper.name, r.styles.edge.name, r.emblem.name]
  return `Earned by playing: ${looks.join(', ')} and ${r.keepsakes.length} keepsakes`
}

/** How long until a locked book opens, counted in days: "Opens tomorrow", "Opens in 12 days". */
export const opensIn = (today: ISODate, d: ISODate) => {
  const n = daysBetween(today, d)
  return n <= 1 ? 'Opens tomorrow' : `Opens in ${n} days`
}
