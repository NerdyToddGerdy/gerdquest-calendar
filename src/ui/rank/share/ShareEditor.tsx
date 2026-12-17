import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { listCatalog } from '@questender/engine/campaign'
import { allRewardThemes, DESK_STYLES } from '@questender/engine/rewards'
import { bestWindow, daySeal, titleFor, type Sticker } from '@questender/engine/rank'
import { RANK_CONFIG } from '@questender/engine/rankConfig'
import { useRank } from '../../../rank/RankContext'
import { loadProgress } from '../../../progressStore'
import { Modal } from '../../Modal'
import { Token } from '../../Token'
import { sealSvg } from '../sealArt'
import { addSticker, canAddSticker, CARD_H, CARD_W, clampCaption, CAPTION_MAX, monthGrid, MOVE_STEP, removeSticker, reorder, rotateBy, scaleBy, snapRotation, suggestCaptions, updateSticker, moveBy } from './cardModel'
import { cardSvg, resolveVars, STICKER_BASE } from './cardSvg'
import { cardFile, renderPng, shareOrDownload } from './exportCard'
import { ownedStickers, stickerName, stickerSvg } from './stickerArt'
import './share.css'

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

export function ShareEditor() {
  const rank = useRank()!
  const { record, status, today } = rank
  const progress = useMemo(() => loadProgress(), [])
  const [card, setCard] = useState(record.card)
  const [selected, setSelected] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string; mode: 'move' | 'rotate' | 'scale'; dx: number; dy: number } | null>(null)

  const backgrounds = useMemo(() => {
    const names = new Map<string, { name: string; tint: string | null }>()
    for (const s of DESK_STYLES) names.set(s.id, { name: s.name, tint: s.tint ?? null })
    for (const t of Object.values(allRewardThemes())) for (const s of t.styles) if (s.category === 'paper') names.set(s.id, { name: s.name, tint: null })
    const owned = new Set([...progress.looks.map((l) => l.id), ...record.high.unlocks])
    return [...owned].flatMap((id) => (names.has(id) && (DESK_STYLES.find((d) => d.id === id)?.category ?? 'paper') === 'paper' ? [{ id, ...names.get(id)! }] : []))
  }, [progress, record])
  const tint = backgrounds.find((b) => b.id === card.background)?.tint ?? null
  const stickers = useMemo(() => ownedStickers(record, progress), [record, progress])
  const border = progress.token.border
  const colours = useMemo(() => new Map(listCatalog().map((e) => [e.id, e.theme?.color.light ?? '#8a5a2b'])), [])
  const runs = useMemo(() => {
    const by = new Map<string, number>()
    for (const c of record.completions) by.set(c.campaignId, (by.get(c.campaignId) ?? 0) + 1)
    return [...by].map(([id, pages]) => ({ title: colours.has(id) ? listCatalog().find((e) => e.id === id)!.title : id, pages }))
  }, [record, colours])
  const suggestions = suggestCaptions(runs, status.rank, titleFor(status.rank))

  // Built after render: the token drawings are read from the off-screen tokens below once they're on the page.
  const library = useRef<HTMLDivElement>(null)
  const avatarStickers = card.stickers.filter((s) => s.id.startsWith('avatar:')).map((s) => s.id.slice(7))
  const [svg, setSvg] = useState('')
  useEffect(() => {
    const g = monthGrid(today)
    const drawn = (key: string) => {
      const el = library.current?.querySelector(`[data-token="${CSS.escape(key)}"] svg`)
      return el ? el.outerHTML.replace(/^<svg (?![^>]*xmlns=)/, '<svg xmlns="http://www.w3.org/2000/svg" ') : undefined
    }
    const tokenSvg = drawn('') ?? ''
    // oxlint-disable-next-line react/set-state-in-effect -- reads the drawn tokens from the page, which exist only after render
    setSvg(cardSvg({
      rank: status.rank,
      rankTitle: titleFor(status.rank),
      frame: record.frame,
      tokenSvg,
      monthLabel: g.label,
      weeks: g.weeks,
      sealFor: (day) => {
        const s = daySeal(record, day)
        if (!s) return null
        if (s.kind === 'gold') return sealSvg({ kind: 'gold', design: s.design, size: 62, simple: true })
        if (s.kind === 'late') return sealSvg({ kind: 'late', size: 62, simple: true })
        return sealSvg({ kind: 'sealed', color: colours.get(s.campaigns[0]!) ?? '#8a5a2b', size: 62, simple: true })
      },
      stats: { pages: record.completions.length, finished: progress.finished?.length ?? 0, best: bestWindow(record) },
      tint,
      stickers: card.stickers.map((s) => ({ ...s, svg: stickerSvg(s.id, drawn) })),
      caption: card.caption,
    }))
  }, [card, record, status.rank, today, progress, border, tint, colours])

  const save = (next: typeof card) => {
    setCard(next)
    rank.saveCard(next)
  }
  const setStickers = (list: Sticker[], persist = true) => (persist ? save({ ...card, stickers: list }) : setCard({ ...card, stickers: list }))
  const edit = (id: string, f: (s: Sticker) => Sticker) => setStickers(updateSticker(card.stickers, id, f))
  const sel = card.stickers.find((s) => s.id === selected)

  const add = (id: string) => {
    if (!canAddSticker(card.stickers, id)) return
    setStickers(addSticker(card.stickers, id))
    setSelected(id)
  }
  const remove = (id: string) => {
    setStickers(removeSticker(card.stickers, id))
    setSelected(null)
  }

  const onKey = (e: KeyboardEvent, s: Sticker) => {
    const step = e.shiftKey ? MOVE_STEP * 5 : MOVE_STEP
    const k = e.key
    const acts: Record<string, () => void> = {
      ArrowLeft: () => edit(s.id, (x) => moveBy(x, -step, 0)),
      ArrowRight: () => edit(s.id, (x) => moveBy(x, step, 0)),
      ArrowUp: () => edit(s.id, (x) => moveBy(x, 0, -step)),
      ArrowDown: () => edit(s.id, (x) => moveBy(x, 0, step)),
      '[': () => edit(s.id, (x) => rotateBy(x, -15)),
      ']': () => edit(s.id, (x) => rotateBy(x, 15)),
      '+': () => edit(s.id, (x) => scaleBy(x, 1.1)),
      '=': () => edit(s.id, (x) => scaleBy(x, 1.1)),
      '-': () => edit(s.id, (x) => scaleBy(x, 1 / 1.1)),
      PageUp: () => setStickers(reorder(card.stickers, s.id, 'forward')),
      PageDown: () => setStickers(reorder(card.stickers, s.id, 'back')),
      Delete: () => remove(s.id),
      Backspace: () => remove(s.id),
    }
    if (acts[k]) {
      e.preventDefault()
      e.stopPropagation()
      acts[k]()
    }
  }

  const point = (e: PointerEvent) => {
    const r = frame.current!.getBoundingClientRect()
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, w: r.width }
  }
  const down = (e: PointerEvent, s: Sticker, mode: 'move' | 'rotate' | 'scale') => {
    e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    const p = point(e)
    drag.current = { id: s.id, mode, dx: s.x - p.x, dy: s.y - p.y }
    setSelected(s.id)
  }
  const moveTo = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const p = point(e)
    const s = card.stickers.find((x) => x.id === d.id)
    if (!s) return
    const upd = (f: (x: Sticker) => Sticker) => setStickers(updateSticker(card.stickers, d.id, f), false)
    if (d.mode === 'move') upd((x) => ({ ...x, x: clamp01(p.x + d.dx), y: clamp01(p.y + d.dy) }))
    else if (d.mode === 'rotate') upd((x) => ({ ...x, rotation: snapRotation((Math.atan2(p.y - s.y, p.x - s.x) * 180) / Math.PI + 90) }))
    else upd((x) => ({ ...x, scale: Math.hypot((p.x - s.x) * CARD_W, (p.y - s.y) * CARD_H) / (STICKER_BASE * 0.7) }))
  }
  const up = () => {
    if (drag.current) rank.saveCard(card)
    drag.current = null
  }

  const file = async () => cardFile(await renderPng(svg))
  const run = async (f: () => Promise<void>) => {
    setBusy(true)
    setNote('')
    try {
      await f()
    } catch (e) {
      setNote((e as Error).message)
    }
    setBusy(false)
  }
  const shareText = card.caption || `Rank ${status.rank} in GerdQuest Calendar`

  return (
    <Modal label="Share card" onClose={rank.closeShare} className="share-modal">
      <div ref={library} hidden>
        <div data-token="">
          <Token avatar={progress.token.avatar} border={border} size={190} />
        </div>
        {avatarStickers.map((id) => (
          <div key={id} data-token={id}>
            <Token avatar={id} border={border} size={64} />
          </div>
        ))}
      </div>
      <div className="share-body">
        <div className="share-stage">
          <div ref={frame} className="share-frame" onPointerMove={moveTo} onPointerUp={up} onPointerCancel={up} onPointerDown={() => setSelected(null)} style={{ aspectRatio: `${CARD_W} / ${CARD_H}` }}>
            {/* eslint-disable-next-line react/no-danger */}
            <div className="share-svg" // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an inline drawing of the card
              role="img" aria-label={`Your share card: rank ${status.rank}, ${titleFor(status.rank)}`} dangerouslySetInnerHTML={{ __html: resolveVars(svg).replace(/ width="1080" height="1350"/, '') }} />
            {card.stickers.map((s) => {
              const size = (STICKER_BASE * s.scale) / CARD_W
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`share-handle${selected === s.id ? ' on' : ''}`}
                  aria-label={`${stickerName(s.id)}, at ${Math.round(s.x * 100)} across, ${Math.round(s.y * 100)} down, turned ${s.rotation} degrees. Arrow keys move, [ and ] turn, plus and minus resize, Delete removes.`}
                  style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${size * 100}%`, aspectRatio: '1', transform: `translate(-50%, -50%) rotate(${s.rotation}deg)` }}
                  onFocus={() => setSelected(s.id)}
                  onKeyDown={(e) => onKey(e, s)}
                  onPointerDown={(e) => down(e, s, 'move')}
                >
                  {selected === s.id && (
                    <>
                      <span className="share-knob rot" onPointerDown={(e) => down(e, s, 'rotate')} aria-hidden="true" />
                      <span className="share-knob size" onPointerDown={(e) => down(e, s, 'scale')} aria-hidden="true" />
                    </>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="share-controls">
          <section aria-label="Background">
            <h3>Background</h3>
            <div className="share-chips">
              <button type="button" aria-pressed={card.background === null} onClick={() => save({ ...card, background: null })}>Plain</button>
              {backgrounds.map((b) => (
                <button key={b.id} type="button" aria-pressed={card.background === b.id} onClick={() => save({ ...card, background: b.id })}>{b.name}</button>
              ))}
            </div>
          </section>

          <section aria-label="Stickers">
            <h3>Stickers <small className="muted">{card.stickers.length} of {RANK_CONFIG.stickerCap}</small></h3>
            {stickers.length === 0 ? (
              <p className="muted small">Stickers are earned by playing. Your first will show up here.</p>
            ) : (
              <div className="share-chips share-sticker-tray">
                {stickers.map((s) => (
                  <button key={s.id} type="button" className="share-sticker-opt" disabled={!canAddSticker(card.stickers, s.id)} onClick={() => add(s.id)} aria-label={`Add ${s.name}`} title={s.name}>
                    {s.id.startsWith('avatar:') ? (
                      <Token avatar={s.id.slice(7)} border={border} size={44} />
                    ) : (
                      <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: stickerSvg(s.id, () => undefined) }} />
                    )}
                  </button>
                ))}
              </div>
            )}
            {sel && (
              <fieldset className="share-chips share-edit"><legend className="muted small">Edit {stickerName(sel.id)}</legend>
                <button type="button" onClick={() => edit(sel.id, (x) => rotateBy(x, -15))}>Turn left</button>
                <button type="button" onClick={() => edit(sel.id, (x) => rotateBy(x, 15))}>Turn right</button>
                <button type="button" onClick={() => edit(sel.id, (x) => scaleBy(x, 1 / 1.1))}>Smaller</button>
                <button type="button" onClick={() => edit(sel.id, (x) => scaleBy(x, 1.1))}>Bigger</button>
                <button type="button" onClick={() => setStickers(reorder(card.stickers, sel.id, 'forward'))}>Bring forward</button>
                <button type="button" onClick={() => setStickers(reorder(card.stickers, sel.id, 'back'))}>Send back</button>
                <button type="button" onClick={() => remove(sel.id)}>Remove</button>
              </fieldset>
            )}
          </section>

          <section aria-label="Caption">
            <h3>Caption</h3>
            <input type="text" className="share-caption" value={card.caption} maxLength={CAPTION_MAX} aria-label="Caption" placeholder="Optional" onChange={(e) => setCard({ ...card, caption: clampCaption(e.target.value) })} onBlur={() => rank.saveCard(card)} />
            <div className="share-chips">
              {suggestions.map((t) => (
                <button key={t} type="button" onClick={() => save({ ...card, caption: t })}>{t}</button>
              ))}
            </div>
          </section>

          <div className="share-actions">
            <button type="button" className="primary" disabled={busy} onClick={() => run(async () => {
              const r = await shareOrDownload(await file(), shareText)
              setNote(r === 'downloaded' ? 'Saved the card as a picture. You can post it from your files.' : '')
            })}>Share card</button>
            {/* Each card will get its own address; until then the button is shown but does nothing. */}
            <button type="button" className="share-soon" aria-disabled="true" aria-describedby="share-soon-tip" onClick={(e) => e.preventDefault()}>
              Copy link
              <span id="share-soon-tip" role="tooltip" className="share-soon-tip">Coming soon</span>
            </button>
          </div>
          <output className="muted small">{note}</output>
        </div>
      </div>
    </Modal>
  )
}
