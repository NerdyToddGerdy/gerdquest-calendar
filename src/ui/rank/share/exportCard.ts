// Turning the card SVG into a PNG file and handing it to the player.
import { CARD_H, CARD_W } from './cardModel'
import { SHARE_URL } from './cardSvg'

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result))
    r.onerror = () => rej(r.error)
    r.readAsDataURL(blob)
  })
}

/** An image drawn from an SVG cannot fetch files itself, so inline every picture href as a data URL. */
export async function inlineImages(svg: string): Promise<string> {
  const urls = [...new Set([...svg.matchAll(/\shref="([^"#][^"]*)"/g)].map((m) => m[1]!).filter((u) => !u.startsWith('data:')))]
  let out = svg
  for (const u of urls) {
    try {
      const data = await toDataUrl(await (await fetch(u)).blob())
      out = out.split(`href="${u}"`).join(`href="${data}"`)
    } catch {
      out = out.split(`href="${u}"`).join('href=""') // a missing picture leaves its place empty
    }
  }
  return out
}

export async function renderPng(svg: string): Promise<Blob> {
  await document.fonts?.ready
  const markup = await inlineImages(svg)
  const img = new Image()
  img.decoding = 'async'
  const loaded = new Promise<void>((res, rej) => {
    img.onload = () => res()
    img.onerror = () => rej(new Error('The card could not be drawn.'))
  })
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`
  await loaded
  const canvas = document.createElement('canvas')
  canvas.width = CARD_W
  canvas.height = CARD_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('The card could not be drawn.')
  ctx.drawImage(img, 0, 0, CARD_W, CARD_H)
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('The card could not be saved.'))), 'image/png'))
}

export const cardFile = (blob: Blob) => new File([blob], 'gerdquest-card.png', { type: 'image/png' })

export type ShareResult = 'shared' | 'downloaded' | 'cancelled'

/** Share the PNG with the system sheet when it can take files; otherwise download it. */
export async function shareOrDownload(file: File, text: string): Promise<ShareResult> {
  const data = { files: [file], text, url: SHARE_URL }
  if (typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share(data)
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  return 'downloaded'
}

export async function copyLink(): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(SHARE_URL)
    return true
  } catch {
    return false
  }
}
