import './newyear.css'
import type { ReactNode } from 'react'
import type { NewYearScene } from '@questender/engine/types'

// Backgrounds for The Stopped Year, the January campaign: the clockmakers' town
// of Tickwell and its great clock, the wassail orchards, the moor under the
// Wolf Moon, the Hall of Last Year and the first dawn. Same style as Scene.tsx
// (400x200 viewBox, layered SVG); every shape here is original to GerdQuest Calendar.

export const NEWYEAR_SKIES: Record<NewYearScene, [string, string]> = {
  jy_town: ['#0e1630', '#3a4a7a'],
  jy_clockworks: ['#1a140e', '#5a4224'],
  jy_orchard: ['#121a2e', '#4a3a4a'],
  jy_moonhills: ['#050a1c', '#26365e'],
  jy_inn: ['#24140c', '#6e3e1e'],
  jy_hall: ['#14121c', '#3e3650'],
  jy_door: ['#0a0c18', '#2a2e48'],
  jy_dawn: ['#3a4a8a', '#f0b878'],
}

// ---------- shared pieces ----------
const rnd = (i: number, salt = 1) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

const stars = (n: number, maxY = 90, salt = 3) => (
  <g>
    {[...Array(n)].map((_, i) => (
      <circle key={i} cx={rnd(i, salt) * 400} cy={rnd(i, salt + 5) * maxY} r={0.5 + rnd(i, salt + 9) * 0.8} fill="#eef4ff" opacity={0.3 + rnd(i, salt + 2) * 0.6} />
    ))}
  </g>
)

const snowfall = (n: number, salt = 7, color = '#ffffff') => (
  <g>
    {[...Array(n)].map((_, i) => (
      <circle key={i} cx={rnd(i, salt) * 400} cy={rnd(i, salt + 4) * 200} r={0.8 + rnd(i, salt + 8) * 1.4} fill={color} opacity={0.4 + rnd(i, salt + 1) * 0.5} />
    ))}
  </g>
)

/** Rolling snowy ground from height y. */
const drifts = (y: number, color = '#e8eef8', shade = '#b8c4dc') => (
  <>
    <path d={`M0 ${y} Q70 ${y - 10} 140 ${y} T280 ${y - 2} T400 ${y} V200 H0 Z`} fill={shade} />
    <path d={`M0 ${y + 8} Q90 ${y - 2} 180 ${y + 8} T330 ${y + 6} T400 ${y + 8} V200 H0 Z`} fill={color} />
  </>
)

/** A clock face of radius r at (x, y), hands at `hour`:`minute`. */
const clockFace = (x: number, y: number, r: number, hour = 12, minute = 1, face = '#f4ecd4', ink = '#2a2a3a') => {
  const ha = ((hour % 12) + minute / 60) * 30 - 90
  const ma = minute * 6 - 90
  const at = (deg: number, len: number) => [x + Math.cos((deg * Math.PI) / 180) * len, y + Math.sin((deg * Math.PI) / 180) * len]
  const [hx, hy] = at(ha, r * 0.5)
  const [mx, my] = at(ma, r * 0.8)
  return (
    <g>
      <circle cx={x} cy={y} r={r + 2} fill="#c8a24a" />
      <circle cx={x} cy={y} r={r} fill={face} />
      {[...Array(12)].map((_, i) => {
        const [ax, ay] = at(i * 30 - 90, r * 0.82)
        const [bx, by] = at(i * 30 - 90, r * 0.94)
        return <path key={i} d={`M${ax} ${ay} L${bx} ${by}`} stroke={ink} strokeWidth={r > 12 ? 1.4 : 0.9} />
      })}
      <path d={`M${x} ${y} L${hx} ${hy}`} stroke={ink} strokeWidth={r > 12 ? 2.4 : 1.4} strokeLinecap="round" />
      <path d={`M${x} ${y} L${mx} ${my}`} stroke={ink} strokeWidth={r > 12 ? 1.4 : 0.9} strokeLinecap="round" />
      <circle cx={x} cy={y} r={r > 12 ? 2 : 1.2} fill={ink} />
    </g>
  )
}

/** A gear: centre (x, y), radius r, n teeth. */
const gear = (x: number, y: number, r: number, n: number, fill = '#b8893a', rot = 0) => {
  const teeth = [...Array(n)].map((_, i) => {
    const a = (i / n) * 360 + rot
    return <rect key={i} x={x - r * 0.12} y={y - r - r * 0.18} width={r * 0.24} height={r * 0.3} fill={fill} transform={`rotate(${a} ${x} ${y})`} />
  })
  return (
    <g>
      {teeth}
      <circle cx={x} cy={y} r={r} fill={fill} />
      <circle cx={x} cy={y} r={r * 0.72} fill="#00000022" />
      <circle cx={x} cy={y} r={r * 0.18} fill="#3a2a14" />
      {[0, 60, 120].map((a) => (
        <rect key={a} x={x - r * 0.06} y={y - r * 0.7} width={r * 0.12} height={r * 1.4} fill={fill} transform={`rotate(${a + rot} ${x} ${y})`} />
      ))}
    </g>
  )
}

/** A gabled house with a snowy roof, base centre at (x, y). */
const house = (x: number, y: number, s = 1, wall = '#3a4466', lit = true) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-22" y="-40" width="44" height="40" fill={wall} />
    <path d="M-28 -38 L0 -62 L28 -38 Z" fill="#232a40" />
    <path d="M-30 -37 L0 -64 L30 -37 L25 -36 L0 -57 L-25 -36 Z" fill="#eef3fa" />
    <rect x="-14" y="-30" width="10" height="10" fill={lit ? '#ffd27a' : '#2a3048'} />
    <rect x="4" y="-30" width="10" height="10" fill={lit ? '#ffd27a' : '#2a3048'} />
    <rect x="-5" y="-16" width="10" height="16" rx="4" fill="#241a14" />
  </g>
)

/** A bare apple tree, base at (x, y). */
const appleTree = (x: number, y: number, s = 1, bark = '#2a2026') => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={bark} strokeLinecap="round" fill="none">
    <path d="M0 0 C-2 -16 2 -26 0 -38" strokeWidth="6" />
    <path d="M0 -30 C-10 -38 -20 -40 -28 -52 M-14 -40 C-18 -50 -14 -56 -16 -64" strokeWidth="3" />
    <path d="M0 -34 C10 -42 22 -44 28 -56 M14 -44 C20 -52 18 -60 22 -66" strokeWidth="3" />
    <path d="M0 -38 C2 -50 -2 -58 2 -70" strokeWidth="2.6" />
    <path d="M-28 -52 L-34 -56 M28 -56 L34 -58 M2 -70 L-2 -76" strokeWidth="1.6" />
  </g>
)

/** A hanging lantern at (x, y). */
const lantern = (x: number, y: number, lit = true) => (
  <g>
    {lit && <circle cx={x} cy={y} r="9" fill="#ffd27a" opacity="0.25" />}
    <path d={`M${x} ${y - 8} V${y - 4}`} stroke="#2a2a2a" strokeWidth="0.8" />
    <rect x={x - 3} y={y - 4} width="6" height="8" rx="1.5" fill={lit ? '#ffd27a' : '#3a3a44'} stroke="#2a2018" strokeWidth="0.8" />
  </g>
)

/** A shelf of jars across the width at height y. */
const jarShelf = (y: number, salt: number, s = 1, n = 16) => {
  const cols = ['#ffd27a', '#8fd0ff', '#ff9a7a', '#b8f0a0', '#e0b0ff', '#f4f0dc']
  const w = 400 / n
  return (
    <g>
      <rect x="0" y={y} width="400" height={3 * s} fill="#4a3424" />
      {[...Array(n)].map((_, i) => {
        const h = (10 + rnd(i, salt) * 6) * s
        const jw = w * 0.55
        const cx = i * w + w / 2
        return (
          <g key={i}>
            <rect x={cx - jw / 2} y={y - h} width={jw} height={h} rx={2 * s} fill={cols[(i + salt) % cols.length]} opacity={0.55 + rnd(i, salt + 3) * 0.35} />
            <rect x={cx - jw / 2 - 0.5} y={y - h - 2.2 * s} width={jw + 1} height={2.4 * s} fill="#6a5a4a" />
          </g>
        )
      })}
    </g>
  )
}

/** The clock tower of Tickwell, base centre at (x, y). */
const clockTower = (x: number, y: number, s = 1, hour = 12, minute = 1) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-20" y="-120" width="40" height="120" fill="#2a3256" />
    <rect x="-20" y="-120" width="40" height="6" fill="#eef3fa" />
    <path d="M-24 -120 L0 -152 L24 -120 Z" fill="#1c2240" />
    <path d="M-26 -119 L0 -154 L26 -119 L21 -118 L0 -146 L-21 -118 Z" fill="#eef3fa" />
    <rect x="-6" y="-104" width="12" height="16" rx="6" fill="#ffd27a" opacity="0.8" />
    {clockFace(0, -62, 15, hour, minute)}
    <rect x="-7" y="-24" width="14" height="24" rx="6" fill="#141a2e" />
  </g>
)

export const NEWYEAR_ART: Record<NewYearScene, ReactNode> = {
  jy_town: (
    <>
      {stars(40, 70, 4)}
      <path d="M0 150 L40 130 L90 140 L150 120 L220 136 L300 118 L360 132 L400 124 V200 H0 Z" fill="#1c2444" opacity="0.7" />
      {clockTower(200, 166, 0.95)}
      {house(80, 168, 0.9, '#34405e')}
      {house(132, 172, 0.75, '#4a3a52')}
      {house(270, 170, 0.85, '#3e4a6a')}
      {house(330, 172, 0.95, '#4a3a4a', false)}
      {drifts(166)}
      <g>
        <circle cx="240" cy="180" r="14" fill="#ff9a3a" opacity="0.3" />
        <path d="M230 188 L250 188 M232 186 L248 190" stroke="#3a2a1e" strokeWidth="2.4" />
        <path d="M233 186 Q240 166 247 186 Z" fill="#ffb04a" />
        <path d="M236 186 Q240 174 244 186 Z" fill="#fff0a0" />
      </g>
      {snowfall(36, 5)}
    </>
  ),
  jy_clockworks: (
    <>
      <rect x="0" y="0" width="400" height="200" fill="#2a2016" opacity="0.4" />
      {gear(80, 70, 46, 16, '#9a7230', 5)}
      {gear(160, 128, 30, 12, '#b8893a', 12)}
      {gear(250, 60, 56, 18, '#8a6428', 0)}
      {gear(330, 150, 36, 14, '#b8893a', 8)}
      {gear(30, 160, 24, 10, '#c89a48', 3)}
      <path d="M200 0 V150" stroke="#6a4a20" strokeWidth="3" />
      <circle cx="200" cy="160" r="14" fill="#c8a24a" />
      <path d="M0 190 H400" stroke="#3a2a14" strokeWidth="14" />
      <circle cx="120" cy="30" r="30" fill="#ffd27a" opacity="0.12" />
    </>
  ),
  jy_orchard: (
    <>
      {stars(30, 60, 8)}
      <path d="M0 118 Q100 88 200 106 T400 96 V200 H0 Z" fill="#2a2a40" />
      <path d="M0 140 Q120 112 240 132 T400 124 V200 H0 Z" fill="#3a3a52" />
      {[40, 110, 180, 250, 320, 380].map((x, i) => appleTree(x, 132 + (i % 2) * 6, 0.55, '#1c1820'))}
      {appleTree(150, 176, 1.15, '#241a22')}
      {appleTree(300, 178, 0.95, '#241a22')}
      <path d="M60 104 Q140 120 220 104" fill="none" stroke="#1a1a1a" strokeWidth="0.6" />
      {[80, 110, 140, 170, 200].map((x, i) => lantern(x, 112 - Math.abs(i - 2) * 2))}
      {drifts(172)}
      <g>
        <circle cx="228" cy="178" r="20" fill="#ff8a2a" opacity="0.25" />
        <path d="M218 186 Q228 160 238 186 Z" fill="#ffb04a" />
        <path d="M222 186 Q228 170 234 186 Z" fill="#fff0a0" />
      </g>
      {snowfall(18, 12)}
    </>
  ),
  jy_moonhills: (
    <>
      {stars(70, 100, 11)}
      <circle cx="292" cy="54" r="60" fill="url(#glow)" opacity="0.4" />
      <circle cx="292" cy="54" r="24" fill="#f4f0dc" />
      <circle cx="284" cy="48" r="4" fill="#dcd6bc" />
      <circle cx="300" cy="62" r="3" fill="#dcd6bc" />
      <path d="M0 140 Q80 104 170 126 T330 110 T400 118 V200 H0 Z" fill="#1e2a48" />
      <g fill="#3a4466">
        {[150, 172, 194, 216, 238].map((x, i) => (
          <rect key={x} x={x} y={112 - (i % 2) * 4} width="8" height={20 + (i % 2) * 4} rx="2" />
        ))}
      </g>
      <path d="M0 160 Q120 140 220 156 T400 150 V200 H0 Z" fill="#c8d2e8" />
      <path d="M0 172 Q140 158 260 170 T400 166 V200 H0 Z" fill="#e8eef8" />
      <path d="M40 178 l4 -2 M60 182 l4 -2 M80 176 l4 -2 M100 180 l4 -2" stroke="#8a96b4" strokeWidth="1.2" />
    </>
  ),
  jy_inn: (
    <>
      <rect x="0" y="0" width="400" height="200" fill="#3a2414" opacity="0.4" />
      {[20, 110, 200, 290, 380].map((x) => (
        <rect key={x} x={x - 6} y="0" width="12" height="200" fill="#2a1a10" />
      ))}
      <rect x="0" y="24" width="400" height="10" fill="#2a1a10" />
      <rect x="140" y="96" width="120" height="86" fill="#4a3426" />
      <rect x="156" y="112" width="88" height="70" fill="#140c08" />
      <circle cx="200" cy="160" r="40" fill="#ff8a2a" opacity="0.3" />
      <path d="M176 182 Q190 140 200 160 Q210 130 224 182 Z" fill="#ffb04a" />
      <path d="M188 182 Q200 156 212 182 Z" fill="#fff0a0" />
      <rect x="132" y="90" width="136" height="8" fill="#5a3a24" />
      {clockFace(200, 70, 9, 7, 30, '#f4ecd4', '#3a2a1a')}
      <rect x="40" y="150" width="60" height="32" rx="4" fill="#5a3a24" />
      <rect x="300" y="150" width="60" height="32" rx="4" fill="#5a3a24" />
      <rect x="0" y="182" width="400" height="18" fill="#2a1a10" />
    </>
  ),
  jy_hall: (
    <>
      <rect x="0" y="0" width="400" height="200" fill="#1a1622" opacity="0.4" />
      {jarShelf(40, 1, 1, 18)}
      {jarShelf(78, 2, 1, 18)}
      {jarShelf(116, 3, 1, 18)}
      {jarShelf(154, 4, 1, 18)}
      <rect x="0" y="176" width="400" height="24" fill="#2a2030" />
      <path d="M160 200 L190 176 H210 L240 200 Z" fill="#6a3a3a" opacity="0.7" />
      <circle cx="200" cy="168" r="18" fill="#ffd27a" opacity="0.12" />
    </>
  ),
  jy_door: (
    <>
      {stars(30, 60, 21)}
      <rect x="0" y="150" width="400" height="50" fill="#1a1c2c" />
      <path d="M110 200 V90 Q110 30 200 30 Q290 30 290 90 V200 H250 V96 Q250 66 200 66 Q150 66 150 96 V200 Z" fill="#6a6a7a" />
      <path d="M110 200 V90 Q110 30 200 30 Q290 30 290 90" fill="none" stroke="#4a4a5a" strokeWidth="3" />
      <g fill="#4a4a5a">
        <ellipse cx="176" cy="48" rx="14" ry="16" />
        <ellipse cx="224" cy="48" rx="14" ry="16" />
      </g>
      <path d="M170 44 h6 M218 44 h6 M172 56 q4 2 8 0 M220 56 q4 2 8 0" stroke="#2a2a36" strokeWidth="1.6" fill="none" />
      <path d="M150 200 V96 Q150 66 200 66 Q250 66 250 96 V200 Z" fill="#05060c" />
      {stars(12, 140, 33)}
      <rect x="194" y="30" width="12" height="12" fill="#c8a24a" />
    </>
  ),
  jy_dawn: (
    <>
      <circle cx="200" cy="140" r="90" fill="#ffd27a" opacity="0.25" />
      <circle cx="200" cy="140" r="34" fill="#ffe8a8" />
      <path d="M0 140 Q100 116 200 132 T400 124 V200 H0 Z" fill="#6a6a9a" opacity="0.7" />
      {clockTower(200, 176, 0.8, 1, 0)}
      {house(110, 178, 0.8, '#5a5a8a')}
      {house(290, 178, 0.85, '#6a5a7a')}
      {house(54, 182, 0.7, '#4a5a7a')}
      {house(350, 182, 0.7, '#5a4a6a')}
      {drifts(176, '#fff4e8', '#f0d4c0')}
    </>
  ),
}
