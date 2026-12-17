// The wax seal press: a soft thud and a short squelch, synthesised like the dice sounds.
import { soundEnabled } from './audio'

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** The stamp coming down. Same sound for every gold design; not played for the bland seal. */
export function playSealSound() {
  if (!soundEnabled()) return
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime + 0.02
  const out = ac.createGain()
  out.gain.value = 0.4
  out.connect(ac.destination)
  // Thud: a low sine that drops.
  const o = ac.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(170, t)
  o.frequency.exponentialRampToValueAtTime(60, t + 0.14)
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.9, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18)
  o.connect(g).connect(out)
  o.start(t)
  o.stop(t + 0.2)
  // Squish: a short band of noise as the wax spreads.
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.15), ac.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = ac.createBufferSource()
  src.buffer = buf
  const lp = ac.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.setValueAtTime(1400, t + 0.02)
  lp.frequency.exponentialRampToValueAtTime(300, t + 0.14)
  const ng = ac.createGain()
  ng.gain.setValueAtTime(0.0001, t + 0.02)
  ng.gain.exponentialRampToValueAtTime(0.25, t + 0.04)
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
  src.connect(lp).connect(ng).connect(out)
  src.start(t + 0.02)
}
