// The creator page's Admin tab (ADR 0012). Each service answers for what it
// owns: the identity service for studio people (its account groups), the
// analytics service for campaign totals. Both need an admin's access token.
import type { SetStudioLevels, StudioPeopleResponse, StudioPerson } from '@gerdquest/api-types/account'
import type { CampaignStatsResponse } from '@gerdquest/api-types/analytics'
import type { CloudConfig } from '../cloud/config'
import { signedInRequest } from '../cloud/request'

const trim = (u: string | undefined | null) => u?.replace(/\/+$/, '') || null

/** The analytics service's address (public, also used by the game to post counts). */
export const analyticsApiUrl: string | null = trim(import.meta.env.VITE_ANALYTICS_URL as string | undefined)

export function adminClient(cfg: CloudConfig, identityBase: string | null, analyticsBase: string | null = analyticsApiUrl) {
  const identity = identityBase ? signedInRequest(cfg, identityBase, 'identity', { cache: 'no-store' }) : null
  const analytics = analyticsBase ? signedInRequest(cfg, analyticsBase, 'analytics') : null
  const need = <T>(r: T | null, what: string): T => {
    if (!r) throw new Error(`${what} isn't switched on for this version of the site.`)
    return r
  }
  return {
    people: async () => ((await (await need(identity, 'Studio people')('GET', '/v1/admin/studio/people')).json()) as StudioPeopleResponse).people,
    setLevels: async (body: SetStudioLevels) => (await (await need(identity, 'Studio people')('PUT', '/v1/admin/studio/people', { body })).json()) as StudioPerson,
    remove: async (sub: string) => void (await need(identity, 'Studio people')('DELETE', `/v1/admin/studio/people/${encodeURIComponent(sub)}`)),
    stats: async (days: number) => (await (await need(analytics, 'Campaign analytics')('GET', `/v1/admin/campaigns?days=${days}`)).json()) as CampaignStatsResponse,
  }
}

export type AdminClient = ReturnType<typeof adminClient>
