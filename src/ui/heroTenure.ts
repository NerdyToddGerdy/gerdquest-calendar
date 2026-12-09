import { heroDef } from '@questender/engine/content'
import type { CampaignEntry } from '@questender/engine/types'

/** What the player is signing up for with this hero, from the campaign's hero setup. */
export function heroTenure(heroId: string, campaign?: Pick<CampaignEntry, 'startHero' | 'heroIds' | 'tutorial'>, replacesId?: string): string {
  const h = heroDef(heroId)
  const first = h.name.split(' ')[0]
  if (replacesId && replacesId !== heroId) return `${heroDef(replacesId).name}’s story ends here; ${h.name} carries on.`
  if (campaign?.startHero === heroId) {
    if (campaign.tutorial) return `You’ll play ${first} for the practice week; page one lets you choose your hero.`
    if (campaign.heroIds?.includes(heroId)) return `You’ll play ${first} for the first week. Each week hands the story to a different hero, then you choose who carries on.`
    return `You’ll play ${first} for the prologue, then choose who carries on.`
  }
  return 'You’ll play this hero for the whole run.'
}
