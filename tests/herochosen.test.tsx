// @vitest-environment node
import { isValidElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { campaign } from '@questender/engine/campaign'
import { campaignHeroes } from '@questender/engine/content'

const track = vi.fn()
vi.mock('../src/analytics', () => ({ track: (e: unknown) => track(e), trackVisit: () => {} }))
const { ConfirmHero } = await import('../src/ui/ConfirmHero')

const [a] = campaignHeroes(campaign('brightwatch'))

const text = (n: ReactNode): string =>
  Array.isArray(n) ? n.map(text).join('') : isValidElement(n) ? text((n.props as { children?: ReactNode }).children) : typeof n === 'string' || typeof n === 'number' ? String(n) : ''

/** The onClick of the first <button> whose text matches, found by walking the element tree (no DOM needed). */
function buttonHandler(node: ReactNode, label: RegExp): (() => void) | undefined {
  if (Array.isArray(node)) return node.map((n) => buttonHandler(n, label)).find(Boolean)
  if (!isValidElement(node)) return undefined
  const p = node.props as { children?: ReactNode; onClick?: () => void }
  if (node.type === 'button' && label.test(text(p.children))) return p.onClick
  return buttonHandler(p.children, label)
}
const render = (props: Parameters<typeof ConfirmHero>[0]) => ConfirmHero(props)

afterEach(() => track.mockClear())

describe('hero choice analytics', () => {
  it('counts once, with ids only, when the choice is confirmed', () => {
    const onConfirm = vi.fn()
    const tree = render({ heroId: a.id, count: { campaign: 'brightwatch', how: 'start' }, onConfirm, onCancel: () => {} })
    expect(track).not.toHaveBeenCalled()
    buttonHandler(tree, /Yes, play as/)!()
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith({ event: 'hero_chosen', campaign: 'brightwatch', hero: a.id, how: 'start' })
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
  it('counts nothing when the player goes back', () => {
    const onCancel = vi.fn()
    const tree = render({ heroId: a.id, count: { campaign: 'brightwatch', how: 'carry_on' }, onConfirm: () => {}, onCancel })
    buttonHandler(tree, /Go back/)!()
    expect(onCancel).toHaveBeenCalled()
    expect(track).not.toHaveBeenCalled()
  })
  it('counts nothing for a fixed start hero (no count given)', () => {
    buttonHandler(render({ heroId: a.id, onConfirm: () => {}, onCancel: () => {} }), /Yes, play as/)!()
    expect(track).not.toHaveBeenCalled()
  })
})
