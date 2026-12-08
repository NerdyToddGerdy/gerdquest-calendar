import { heroDef } from '@questender/engine/content'
import { track } from '../analytics'
import { HeroCard } from './HeroCard'
import { Modal } from './Modal'

interface Props {
  heroId: string
  /** For a mid-story hand-off: the hero being replaced. */
  replacesId?: string
  /** Counted anonymously (campaign, hero id and how) once, when the player confirms; never on cancel. */
  count?: { campaign: string; how: 'start' | 'carry_on' }
  onConfirm: () => void
  onCancel: () => void
}

/** "Are you sure?" before a hero is locked in. Nothing is set until the confirm button is pressed. */
export function ConfirmHero({ heroId, replacesId, count, onConfirm, onCancel }: Props) {
  const h = heroDef(heroId)
  const first = h.name.split(' ')[0]
  return (
    <Modal label={`Play as ${first}?`} onClose={onCancel}>
      <HeroCard hero={h} className="confirm-hero" portraitClass="preview-portrait" blurb={false} traits={false}>
        <p>
          {replacesId && replacesId !== heroId
            ? `${heroDef(replacesId).name}’s story ends here; ${h.name} carries on.`
            : 'You’ll play this hero for the whole run.'}
        </p>
        <div className="hero-modal-bar confirm-hero-actions">
          <button className="primary" data-autofocus onClick={() => {
              if (count) track({ event: 'hero_chosen', campaign: count.campaign, hero: heroId, how: count.how })
              onConfirm()
            }}
          >
            Yes, play as {first}
          </button>
          <button onClick={onCancel}>Go back</button>
        </div>
      </HeroCard>
    </Modal>
  )
}
