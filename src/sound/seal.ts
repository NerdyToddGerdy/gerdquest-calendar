// The wax seal press: a soft thud and a short squelch, synthesised like the dice sounds.
import { soundEnabled } from './audio'

let ctx: AudioContext | null = null

function audio(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/**
 * The stamp coming down, `delay` seconds from now: a wooden knock and a low
 * thud as it lands, a squelch as the wax spreads, and a soft peel as it lifts
 * away `lift` seconds after landing. Same sound for every gold design; never
 * played for the bland seal.
 */
export function playSealSound(delay = 0, lift = 0.32) {
  if (!soundEnabled()) return
  const ac = audio()
  if (!ac) return
  const t = ac.currentTime + 0.02 + delay
  const out = ac.createGain()
  out.gain.value = 0.45
  out.connect(ac.destination)
  // Thud: a low sine that drops, felt more than heard.
  tone(ac, out, t, 140, 48, 0.22, 'sine', 0.95)
  // Knock: the wooden handle in the hand, short and hollow.
  tone(ac, out, t, 360, 220, 0.06, 'triangle', 0.35)
  // Squelch: noise through a closing low-pass as the wax spreads.
  noise(ac, out, t + 0.015, 0.18, 1800, 260, 0.32)
  // Peel: the stamp lifting off warm wax, a quiet rising sticky tick.
  noise(ac, out, t + lift, 0.09, 500, 2600, 0.12)
}

function tone(ac: AudioContext, out: AudioNode, at: number, from: number, to: number, dur: number, type: OscillatorType, level: number) {
  const o = ac.createOscillator()
  o.type = type
  o.frequency.setValueAtTime(from, at)
  o.frequency.exponentialRampToValueAtTime(to, at + dur * 0.8)
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(level, at + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  o.connect(g).connect(out)
  o.start(at)
  o.stop(at + dur + 0.02)
}

function noise(ac: AudioContext, out: AudioNode, at: number, dur: number, from: number, to: number, level: number) {
  const buf = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  const src = ac.createBufferSource()
  src.buffer = buf
  const lp = ac.createBiquadFilter()
  lp.type = 'lowpass'
  lp.Q.value = 3
  lp.frequency.setValueAtTime(from, at)
  lp.frequency.exponentialRampToValueAtTime(to, at + dur)
  const g = ac.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(level, at + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(lp).connect(g).connect(out)
  src.start(at)
}
