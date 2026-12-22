// The creator page's calls to the studio API (ADR 0007). The server decides
// everything from the caller's access token: its `cognito:groups`, and for
// testers the verified email address behind it.
import { RIGHTS_STATEMENT_VERSION, type CreatorRequestsResponse, type DraftListResponse, type DraftResponse, type DraftSummary, type ImageResponse, type TestersResponse } from '@gerdquest/api-types/studio'
import type { CloudConfig } from '../cloud/config'
import { signedInRequest } from '../cloud/request'

export function studioClient(cfg: CloudConfig, base: string) {
  const request = signedInRequest(cfg, base, 'studio', { cache: 'no-store' })
  const json = async <T>(r: Response) => (await r.json()) as T
  return {
    list: async () => json<DraftListResponse>(await request('GET', '/v1/drafts')),
    create: async (title: string) => json<DraftResponse>(await request('POST', '/v1/drafts', { body: { title } })),
    get: async (id: string) => json<DraftResponse>(await request('GET', `/v1/drafts/${id}`)),
    save: async (id: string, revision: number, pack: Record<string, unknown>) => json<DraftResponse>(await request('PUT', `/v1/drafts/${id}`, { body: { revision, pack } })),
    remove: async (id: string) => void (await request('DELETE', `/v1/drafts/${id}`)),
    setTesters: async (id: string, testers: string[]) => json<TestersResponse>(await request('PUT', `/v1/drafts/${id}/testers`, { body: { testers } })),
    /** Sends a draft for review; only after its creator has confirmed the rights statement (`RightsDialog`). */
    /** Admins, on a stage that sends on (dev): copy a campaign published here to the next stage's studio, ready to publish there. */
    sendOn: async (id: string) => json<{ draft: DraftSummary }>(await request('POST', `/v1/drafts/${id}/promote`)),
    submit: async (id: string, aiArt: boolean) => json<{ draft: DraftSummary }>(await request('POST', `/v1/drafts/${id}/submit`, { body: { rights: { confirmed: true, version: RIGHTS_STATEMENT_VERSION, aiArt } } })),
    /** Admins: approve the revision they saw; refused if it was saved again since. */
    approve: async (id: string, revision: number) => void (await request('POST', `/v1/drafts/${id}/approve`, { body: { revision } })),
    /** Admins: send back to its creator as "needs fixes", with a note. */
    sendBack: async (id: string, note: string) => void (await request('POST', `/v1/drafts/${id}/return`, { body: { note } })),
    /** Admins: a sent draft is in review (opening it does this too). */
    startReview: async (id: string) => void (await request('POST', `/v1/drafts/${id}/review`)),
    /** Admins: record that the commerce service published this approved draft. */
    markPublished: async (id: string, campaignId: string, free: boolean) => json<{ draft: DraftSummary }>(await request('POST', `/v1/drafts/${id}/published`, { body: { campaignId, free } })),
    /** Admins: record that its published campaign was taken down (or restored). */
    takeDown: async (id: string, down: boolean) => void (await request('POST', `/v1/drafts/${id}/taken-down`, { body: { down } })),
    uploadImage: async (hash: string, data: string) => json<ImageResponse>(await request('PUT', `/v1/images/${hash}`, { body: { data } })),
    /** Admins: players asking to become creators, oldest first. */
    creatorRequests: async () => (await json<CreatorRequestsResponse>(await request('GET', '/v1/admin/creator-requests'))).requests ?? [],
    /** Admins: answer one (approve only after granting the creators level). */
    decideCreatorRequest: async (sub: string, decision: 'approved' | 'dismissed') => void (await request('PUT', `/v1/admin/creator-requests/${encodeURIComponent(sub)}`, { body: { decision } })),
  }
}

export type StudioClient = ReturnType<typeof studioClient>
