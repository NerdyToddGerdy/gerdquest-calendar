// The creator page's Admin tab (ADR 0012). Each service answers for what it
// owns: the identity service for studio people (its account groups), the
// analytics service for campaign totals. All need an admin's access token,
// except `myStats`: a creator's own campaigns' numbers (ADR 0013).
import type { SetStudioLevels, StudioPeopleResponse, StudioPerson } from '@gerdquest/api-types/account'
import type { CampaignStatsResponse } from '@gerdquest/api-types/analytics'
import type { PublishPackResponse, PublishedResponse } from '@gerdquest/api-types/commerce'
import type { CloudConfig } from '../cloud/config'
import { signedInRequest } from '../cloud/request'

const trim = (u: string | undefined | null) => u?.replace(/\/+$/, '') || null

/** The analytics service's address (public, also used by the game to post counts). */
export const analyticsApiUrl: string | null = trim(import.meta.env.VITE_ANALYTICS_URL as string | undefined)

export function adminClient(cfg: CloudConfig, identityBase: string | null, analyticsBase: string | null = analyticsApiUrl, commerceBase: string | null = null) {
  const identity = identityBase ? signedInRequest(cfg, identityBase, 'identity', { cache: 'no-store' }) : null
  const analytics = analyticsBase ? signedInRequest(cfg, analyticsBase, 'analytics') : null
  const commerce = commerceBase ? signedInRequest(cfg, commerceBase, 'commerce', { cache: 'no-store' }) : null
  const need = <T>(r: T | null, what: string): T => {
    if (!r) throw new Error(`${what} isn't switched on for this version of the site.`)
    return r
  }
  return {
    people: async () => ((await (await need(identity, 'Studio people')('GET', '/v1/admin/studio/people')).json()) as StudioPeopleResponse).people,
    setLevels: async (body: SetStudioLevels) => (await (await need(identity, 'Studio people')('PUT', '/v1/admin/studio/people', { body })).json()) as StudioPerson,
    remove: async (sub: string) => void (await need(identity, 'Studio people')('DELETE', `/v1/admin/studio/people/${encodeURIComponent(sub)}`)),
    /** What's published on this stage (the commerce service), archived included. */
    published: async () => ((await (await need(commerce, 'Publishing')('GET', '/v1/admin/packs')).json()) as PublishedResponse).published,
    /** Publish a whole pack here; a pack that doesn't check out is an ApiError whose body lists `problems`. */
    publish: async (pack: Record<string, unknown>, free: boolean) => (await (await need(commerce, 'Publishing')('POST', '/v1/admin/packs', { body: { pack, free } })).json()) as PublishPackResponse,
    archive: async (campaignId: string, archived: boolean) => void (await need(commerce, 'Publishing')('POST', `/v1/admin/packs/${encodeURIComponent(campaignId)}/archive`, { body: { archived } })),
    stats: async (days: number) => (await (await need(analytics, 'Campaign analytics')('GET', `/v1/admin/campaigns?days=${days}`)).json()) as CampaignStatsResponse,
    /** Any creator, not only admins: the numbers of their own published campaigns (ADR 0013). */
    myStats: async (days: number) => (await (await need(analytics, 'Campaign analytics')('GET', `/v1/creator/campaigns?days=${days}`)).json()) as CampaignStatsResponse,
  }
}

export type AdminClient = ReturnType<typeof adminClient>
