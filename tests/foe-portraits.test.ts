// Every foe gets a picture (#162): bosses their hand-made portrait, everyone
// else one drawn from its name. A fight or ship battle never shows a blank.
import { describe, expect, it } from 'vitest'
import { campaign, listCampaigns } from '@questender/engine/campaign'
import { foeSpecFrom, portraitSpec } from '../src/ui/portraits/foes'
import { PORTRAITS } from '../src/ui/portraits/specs'

describe('foe portraits', () => {
  it('every enemy and enemy craft in every campaign has a portrait', () => {
    const missing: string[] = []
    for (const c of listCampaigns())
      for (const p of campaign(c.id).pages) for (const id of [...(p.combat?.enemies ?? []), ...(p.dogfight?.craft ?? [])]) if (!portraitSpec(id)) missing.push(`${c.id}:${id}`)
    expect(missing).toEqual([])
  })

  it('bosses keep their hand-made portraits', () => {
    for (const id of Object.keys(PORTRAITS)) expect(portraitSpec(id)).toBe(PORTRAITS[id])
  })

  it('reads what a foe is from its name', () => {
    const shape = (name: string, text = '') => {
      const s = foeSpecFrom(name, text)
      return s.kind === 'creature' ? s.shape : `person:${s.prop}`
    }
    expect(shape('Moor Wolf')).toBe('beast')
    expect(shape('Chimney Crow')).toBe('bird')
    expect(shape('Reef Wraith')).toBe('ghost')
    expect(shape('Gull Swarm')).toBe('host')
    expect(shape('Abyss Eel')).toBe('serpent')
    expect(shape('Reef Crab')).toBe('crab')
    expect(shape('Clockwork Warden')).toBe('construct') // made things beat "warden"
    expect(shape('Sentry Drone')).toBe('machine')
    expect(shape('Sporecap Shambler')).toBe('plant')
    expect(shape('Thornwake Spore-Archer')).toBe('person:bow')
    expect(shape('Navy Marine')).toBe('person:rifle')
    expect(shape('Hush Cultist')).toBe('person:staff')
    expect(shape('Hush Houndmaster')).toBe('person:whip') // a person, though "hound" is in the name
    // Words inside other words don't count: a "catacomb" is not a cat.
    expect(shape('Catacomb Keeper')).not.toBe('beast')
  })

  it('draws the drowned and risen pale, and the same foe the same way every time', () => {
    const drowned = foeSpecFrom('Drowned Knight', '')
    expect(drowned.kind === 'figure' && drowned.ghost).toBeTruthy()
    expect(foeSpecFrom('Salt Raider', '')).toEqual(foeSpecFrom('Salt Raider', ''))
    expect(foeSpecFrom('Salt Raider', '')).not.toEqual(foeSpecFrom('Storm Raider', ''))
  })
})
