// Account deletion and the campaign studio (ADR 0007): a creator's drafts go
// with their account, as the privacy page promises. Anyone may call it; for a
// player who never made anything it deletes nothing. Kept apart from the
// creator page's code so the game doesn't load any of it.
import { cloudConfig, studioApiUrl } from './config'
import { signedInRequest } from './request'

/** Delete this account's studio drafts (no-op where the studio isn't switched on). */
export async function deleteStudioData(): Promise<void> {
  if (!cloudConfig || !studioApiUrl) return
  await signedInRequest(cloudConfig, studioApiUrl, 'studio')('DELETE', '/v1/me')
}
