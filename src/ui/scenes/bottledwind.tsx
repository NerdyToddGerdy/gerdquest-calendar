import './bottledwind.css'
import type { ReactNode } from 'react'
import type { BottledWindScene } from '@questender/engine/types'
import { rnd, stars as kitStars, water } from './kit'

// Backgrounds for The Bottled Wind, the March campaign: the kite-makers' town,
// Long Meadow, Whirling Mill, the becalmed wharf at Gull Reach, the chalk downs
// with their cut horse, Ninefold Wood, the Weatherglass House, the orchards in
// blossom, the giant's cellar of jars and the first-kite festival. Blustery
// greys and slate blues up to the equinox, then soft spring light. Same style
// as Scene.tsx (400x200 viewBox, layered SVG); every shape here is original to
// GerdQuest Calendar.

export const BOTTLEDWIND_SKIES: Record<BottledWindScene, [string, string]> = {
  mw_town: ['#4a6a8a', '#d8e2e8'],
  mw_meadow: ['#5a82a8', '#e8eedc'],
  mw_mill: ['#3a5272', '#c4ced8'],
  mw_river: ['#6a7e90', '#dcdcd0'],
  mw_downs: ['#2a3452', '#d89a7a'],
  mw_wood: ['#4a5a4a', '#a8b898'],
  mw_glass: ['#1a2440', '#5a6a8a'],
  mw_orchard: ['#7ab0d8', '#f4eedc'],
  mw_cellar: ['#1e1812', '#4a3a2a'],
  mw_festival: ['#5aa0d8', '#f2f6e8'],
}

// ---------- shared pieces ----------
const stars = (n: number, maxY = 90, salt = 3) => kitStars(n, maxY, salt, '#f4f0ff')

/** Two rolling layers of green downland from height y. */
const downs = (y: number, back = '#6a8a4a', front = '#8aaa5a') => (
  <>
    <path d={`M0 ${y} Q80 ${y - 22} 160 ${y - 4} T320 ${y - 10} T400 ${y - 2} V200 H0 Z`} fill={back} />
    <path d={`M0 ${y + 14} Q100 ${y} 200 ${y + 12} T400 ${y + 8} V200 H0 Z`} fill={front} />
  </>
)

/** A tiled cottage with a chimney, base centre at (x, y). */
const cottage = (x: number, y: number, s = 1, wall = '#e4d8c0', roof = '#8a4a3a', lit = false) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-20" y="-30" width="40" height="30" fill={wall} />
    <path d="M-25 -28 L0 -50 L25 -28 Z" fill={roof} />
    <rect x="10" y="-48" width="6" height="12" fill={roof} />
    <rect x="-13" y="-22" width="8" height="8" fill={lit ? '#ffd88a' : '#4a5a6a'} />
    <rect x="5" y="-22" width="8" height="8" fill={lit ? '#ffd88a' : '#4a5a6a'} />
    <rect x="-4" y="-12" width="8" height="12" rx="3" fill="#4a3226" />
  </g>
)

/** A diamond kite at (x, y) with a ribboned tail; `limp` hangs it from its string. */
const kite = (x: number, y: number, s = 1, fill = '#d0503a', limp = false) => (
  <g transform={`translate(${x} ${y}) scale(${s}) rotate(${limp ? 6 : -12})`}>
    <path d="M0 -14 L10 0 L0 18 L-10 0 Z" fill={fill} stroke="#3a2a22" strokeWidth="0.8" />
    <path d="M0 -14 V18 M-10 0 H10" stroke="#3a2a22" strokeWidth="0.6" />
    <path d={limp ? 'M0 18 L0 46' : 'M0 18 Q-6 26 2 32 T-2 46'} fill="none" stroke="#3a2a22" strokeWidth="0.7" />
    {[24, 32, 40].map((t) => (
      <path key={t} d={`M-3 ${t} L3 ${t + 2} M-3 ${t + 2} L3 ${t}`} stroke="#f2d27a" strokeWidth="1.2" />
    ))}
  </g>
)

/** A labelled glass jar with a cork, base centre at (x, y). */
const jar = (x: number, y: number, s = 1, glass = '#a8d0dc', label = '#f0e4c8') => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-8 -34 H8 V-30 C16 -26 18 -18 18 -10 C18 -2 12 0 0 0 C-12 0 -18 -2 -18 -10 C-18 -18 -16 -26 -8 -30 Z" fill={glass} opacity="0.85" stroke="#4a6a78" strokeWidth="0.8" />
    <path d="M-12 -22 C-14 -16 -14 -10 -12 -6" stroke="#ffffff" strokeWidth="1.6" fill="none" opacity="0.7" />
    <rect x="-9" y="-41" width="18" height="8" rx="2" fill="#b88a58" />
    <rect x="-9" y="-18" width="18" height="9" fill={label} />
    <path d="M-6 -14 H6" stroke="#5a4a3a" strokeWidth="0.8" />
  </g>
)

/** A windmill with four sails at (x, y), the sails at angle `turn`. */
const windmill = (x: number, y: number, s = 1, turn = 20) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-14 0 L-10 -56 H10 L14 0 Z" fill="#e8dcc4" />
    <path d="M-12 -56 L0 -70 L12 -56 Z" fill="#6a4a3a" />
    <rect x="-4" y="-14" width="8" height="14" rx="3" fill="#4a3226" />
    <g transform={`translate(0 -58) rotate(${turn})`}>
      {[0, 90, 180, 270].map((a) => (
        <g key={a} transform={`rotate(${a})`}>
          <rect x="-1" y="-48" width="2" height="48" fill="#5a3e2e" />
          <rect x="1" y="-46" width="9" height="36" fill="#f4eee0" stroke="#5a3e2e" strokeWidth="0.6" />
        </g>
      ))}
      <circle r="3" fill="#3a2a22" />
    </g>
  </g>
)

/** A round-headed tree, base centre at (x, y); blossom turns its crown pink and white. */
const tree = (x: number, y: number, s = 1, crown = '#5a7a3a', blossom = false) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-3 0 L-2 -26 L2 -26 L3 0 Z" fill="#5a4030" />
    <circle cx="0" cy="-36" r="18" fill={crown} />
    <circle cx="-12" cy="-28" r="12" fill={crown} />
    <circle cx="12" cy="-28" r="12" fill={crown} />
    {blossom &&
      [...Array(14)].map((_, i) => (
        <circle key={i} cx={(rnd(i, x) - 0.5) * 40} cy={-46 + rnd(i, x + 3) * 30} r="2.2" fill={i % 3 ? '#f8d4de' : '#ffffff'} />
      ))}
  </g>
)

/** Streaks of wind: curled strokes across the sky. */
const gusts = (n: number, salt = 3, color = '#ffffff', o = 0.55) => (
  <g fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" opacity={o}>
    {[...Array(n)].map((_, i) => {
      const x = rnd(i, salt) * 340
      const y = 20 + rnd(i, salt + 4) * 90
      return <path key={i} d={`M${x} ${y} q20 -6 40 0 t30 -2 q8 -2 6 -8 q-3 -5 -8 -1`} />
    })}
  </g>
)

/** A line of triangular bunting from (x1, y1) to (x2, y2). */
const bunting = (x1: number, y1: number, x2: number, y2: number, n = 9) => {
  const colors = ['#d0503a', '#f2d27a', '#2f7aa0', '#6a9a3a']
  return (
    <g>
      <path d={`M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.max(y1, y2) + 10} ${x2} ${y2}`} fill="none" stroke="#5a4a3a" strokeWidth="0.7" />
      {[...Array(n)].map((_, i) => {
        const t = (i + 0.5) / n
        const x = x1 + (x2 - x1) * t
        const y = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * (Math.max(y1, y2) + 10) + t * t * y2
        return <path key={i} d={`M${x - 4} ${y} L${x + 4} ${y} L${x} ${y + 9} Z`} fill={colors[i % colors.length]} />
      })}
    </g>
  )
}

export const BOTTLEDWIND_ART: Record<BottledWindScene, ReactNode> = {
  // Tetherby: the Spool Hall among tiled roofs, kites hanging limp from their poles.
  mw_town: (
    <>
      <path d="M0 120 Q100 98 200 112 T400 104 V200 H0 Z" fill="#7a9a6a" opacity="0.7" />
      {cottage(46, 164, 1, '#e4d8c0', '#8a4a3a')}
      {cottage(352, 166, 1.1, '#dccfb4', '#6a5a6a')}
      {/* the Spool Hall */}
      <rect x="130" y="96" width="140" height="70" fill="#d8c8a8" />
      <path d="M120 98 L200 56 L280 98 Z" fill="#7a3a30" />
      <path d="M200 64 V40" stroke="#3a2a22" strokeWidth="1.4" />
      <path d="M200 40 L212 44 L200 48" fill="#3a2a22" />
      <circle cx="200" cy="80" r="9" fill="#f0e4c8" stroke="#5a3e2e" strokeWidth="1.2" />
      <circle cx="200" cy="80" r="3" fill="#b88a58" />
      <rect x="150" y="112" width="22" height="26" fill="#4a5a6a" />
      <rect x="228" y="112" width="22" height="26" fill="#4a5a6a" />
      <path d="M186 166 V130 Q200 116 214 130 V166 Z" fill="#4a3226" />
      {/* kite-poles with limp kites */}
      <path d="M100 172 V92 M300 172 V88" stroke="#5a4030" strokeWidth="2" />
      {kite(108, 106, 0.8, '#d0503a', true)}
      {kite(308, 102, 0.8, '#2f7aa0', true)}
      <path d="M100 94 L108 95 M300 90 L308 91" stroke="#3a2a22" strokeWidth="0.7" />
      <path d="M0 170 Q200 160 400 170 V200 H0 Z" fill="#9a8a6a" />
      <path d="M0 182 H400 V200 H0 Z" fill="#8a7a5a" />
    </>
  ),
  // Long Meadow: wide green field under a high sky, a jar in the furrows.
  mw_meadow: (
    <>
      {gusts(4, 11, '#ffffff', 0.4)}
      {downs(132, '#8aa860', '#a6c070')}
      {[...Array(7)].map((_, i) => (
        <path key={i} d={`M${-40 + i * 70} 200 L${120 + i * 30} 146`} stroke="#7a9a4e" strokeWidth="2" opacity="0.6" />
      ))}
      {cottage(330, 140, 0.6, '#e4d8c0', '#8a4a3a')}
      {windmill(60, 132, 0.45, 30)}
      {jar(200, 178, 1.2)}
      <path d="M330 176 V130" stroke="#5a4030" strokeWidth="1.6" />
      {kite(336, 112, 0.7, '#f2d27a')}
      {[...Array(10)].map((_, i) => (
        <circle key={i} cx={30 + rnd(i, 4) * 340} cy={170 + rnd(i, 6) * 26} r="1.6" fill="#f8f4e0" />
      ))}
    </>
  ),
  // Whirling Mill on the shoulder of the hill, sails stopped, a weathercock on top.
  mw_mill: (
    <>
      {gusts(3, 17, '#e8eef4', 0.35)}
      <path d="M0 150 Q90 96 200 110 Q300 122 400 140 V200 H0 Z" fill="#6a8a5a" />
      {windmill(200, 132, 0.95, 45)}
      {/* the weathercock, stuck pointing north */}
      <g transform="translate(200 49)">
        <path d="M0 4 V16" stroke="#3a2a22" strokeWidth="1.4" />
        <path d="M-8 2 Q-4 -6 2 -4 L6 -10 L7 -3 Q10 0 8 3 Z" fill="#8a5a3a" />
        <path d="M-8 2 L-13 -4 L-11 4 Z" fill="#a06a3a" />
      </g>
      {cottage(80, 172, 0.9, '#e4d8c0', '#6a5a4a')}
      <path d="M0 176 Q200 164 400 178 V200 H0 Z" fill="#7a9a5a" />
      {/* the duck-pond */}
      <ellipse cx="320" cy="186" rx="40" ry="7" fill="#9ab8c8" />
    </>
  ),
  // Gull Reach: the river wharf, barges with slack sails, a lock gate.
  mw_river: (
    <>
      <path d="M0 118 Q100 106 200 116 T400 110 V140 H0 Z" fill="#8a9a7a" />
      {cottage(352, 138, 0.8, '#d8ccb4', '#5a4a4a', true)}
      {water(138, '#a4b8c0', '#7e98a4', 1.5, 6)}
      {/* the wharf */}
      <rect x="0" y="134" width="120" height="10" fill="#6a4e36" />
      {[10, 40, 70, 100].map((x) => (
        <rect key={x} x={x} y="140" width="5" height="30" fill="#4a3626" />
      ))}
      {/* barges, sails hanging */}
      {[
        [170, 160, '#b0603a'],
        [270, 170, '#8a3a2e'],
      ].map(([x, y, sail]) => (
        <g key={x as number} transform={`translate(${x} ${y})`}>
          <path d="M-40 0 H40 L32 12 H-32 Z" fill="#3a2a22" />
          <path d="M0 0 V-60" stroke="#3a2a22" strokeWidth="2" />
          <path d="M2 -58 Q14 -40 4 -24 Q12 -14 2 -4 Z" fill={sail as string} />
        </g>
      ))}
      {/* the lock gate */}
      <rect x="380" y="128" width="20" height="40" fill="#5a4030" />
      <path d="M380 128 L360 118" stroke="#5a4030" strokeWidth="3" />
      {jar(60, 132, 0.6)}
    </>
  ),
  // The chalk downs at dusk: a white horse cut into the hill.
  mw_downs: (
    <>
      {stars(10, 50, 21)}
      <circle cx="320" cy="110" r="22" fill="#f4c89a" opacity="0.6" />
      <path d="M0 140 Q120 70 240 100 Q330 120 400 112 V200 H0 Z" fill="#3e5a3a" />
      {/* the Chalk Horse */}
      <g fill="none" stroke="#eae6dc" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.9">
        <path d="M92 112 Q110 104 132 108" strokeWidth="8" />
        <path d="M132 108 L144 94 L154 96" />
        <path d="M96 114 L88 128 M104 113 L108 128 M124 112 L118 126 M130 110 L140 124" strokeWidth="2.6" />
        <path d="M92 112 Q82 112 78 122" strokeWidth="2.4" />
      </g>
      <path d="M0 160 Q140 130 260 150 T400 146 V200 H0 Z" fill="#4e6a44" />
      {/* the pond in the reeds */}
      <ellipse cx="300" cy="178" rx="70" ry="10" fill="#6a7a8a" />
      {[250, 262, 340, 352, 360].map((x, i) => (
        <path key={x} d={`M${x} 182 q${i % 2 ? 2 : -2} -14 ${i % 2 ? -1 : 1} -22`} stroke="#2a3a2a" strokeWidth="1.4" fill="none" />
      ))}
      {gusts(3, 29, '#c8d0e0', 0.4)}
    </>
  ),
  // Ninefold Wood: grey beech trunks, swirling leaves in the hollows.
  mw_wood: (
    <>
      {[20, 70, 130, 200, 260, 320, 375].map((x, i) => (
        <path key={x} d={`M${x - 8 - (i % 3)} 200 Q${x - 4} 120 ${x - 6} 0 H${x + 6} Q${x + 4} 120 ${x + 8 + (i % 2)} 200 Z`} fill={i % 2 ? '#8a8e84' : '#9a9a8e'} />
      ))}
      <path d="M0 0 H400 V40 Q300 60 200 44 T0 50 Z" fill="#5a6a3a" opacity="0.7" />
      <path d="M0 176 Q200 160 400 176 V200 H0 Z" fill="#8a6a3e" />
      {[...Array(24)].map((_, i) => (
        <path key={i} d={`M${rnd(i, 31) * 400} ${120 + rnd(i, 33) * 70} l3 -2 l1 3 z`} fill={i % 2 ? '#b8783a' : '#c89a4a'} />
      ))}
      {/* a trapped breeze */}
      <path d="M120 170 q-14 -10 0 -18 q16 -6 18 8 q0 10 -10 8" fill="none" stroke="#f0ece0" strokeWidth="1.4" opacity="0.7" />
      {jar(226, 176, 0.9, '#b8c8d0')}
    </>
  ),
  // The Weatherglass House at night: an old round observatory with an open dome.
  mw_glass: (
    <>
      {stars(40, 110, 37)}
      <path d="M0 160 Q200 120 400 160 V200 H0 Z" fill="#2a3446" />
      <rect x="150" y="96" width="100" height="70" fill="#8a8a9a" />
      <path d="M146 98 Q200 46 254 98 Z" fill="#6a6a7e" />
      <path d="M196 54 L206 52 L212 98 L202 98 Z" fill="#1a2440" />
      <path d="M200 70 L232 46" stroke="#c8a24a" strokeWidth="3" strokeLinecap="round" />
      <rect x="168" y="118" width="14" height="20" fill="#ffd88a" />
      <rect x="218" y="118" width="14" height="20" fill="#ffd88a" />
      {/* weathervanes */}
      {[156, 244].map((x) => (
        <g key={x}>
          <path d={`M${x} 98 V80`} stroke="#3a2a22" strokeWidth="1" />
          <path d={`M${x - 8} 80 H${x + 8} M${x + 8} 80 l-3 -2 M${x + 8} 80 l-3 2`} stroke="#c8873a" strokeWidth="1.2" />
        </g>
      ))}
      {/* a barometer dial on the wall */}
      <circle cx="200" cy="150" r="7" fill="#f0e4c8" stroke="#c8a24a" strokeWidth="1.2" />
      <path d="M200 150 L204 145" stroke="#3a2a22" strokeWidth="1" />
    </>
  ),
  // The orchards after the equinox: blossom, lambs, a gentle morning.
  mw_orchard: (
    <>
      <circle cx="70" cy="50" r="20" fill="#fff4d0" opacity="0.8" />
      {downs(128, '#9ac070', '#b4d488')}
      {tree(60, 170, 1, '#7a9a4a', true)}
      {tree(150, 160, 0.8, '#7a9a4a', true)}
      {tree(250, 172, 1.1, '#7a9a4a', true)}
      {tree(350, 162, 0.9, '#7a9a4a', true)}
      {/* lambs */}
      {[
        [110, 184],
        [300, 186],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <ellipse cx="0" cy="-5" rx="8" ry="5" fill="#fbf8f0" />
          <circle cx="8" cy="-8" r="3" fill="#3a3a3a" />
          <path d="M-5 0 V3 M5 0 V3" stroke="#3a3a3a" strokeWidth="1.2" />
        </g>
      ))}
      {[...Array(16)].map((_, i) => (
        <circle key={i} cx={rnd(i, 41) * 400} cy={rnd(i, 43) * 120} r="1.6" fill={i % 2 ? '#f8d4de' : '#ffffff'} opacity="0.85" />
      ))}
    </>
  ),
  // Hobb's Cellar: shelves of labelled jars, lamplight, a little house of planks.
  mw_cellar: (
    <>
      <path d="M0 0 H400 V30 Q200 10 0 30 Z" fill="#120e0a" />
      {[48, 92, 136].map((y) => (
        <g key={y}>
          <rect x="0" y={y} width="400" height="4" fill="#5a4030" />
          {[...Array(12)].map((_, i) => (
            <g key={i}>{jar(18 + i * 34, y, 0.55 + rnd(i, y) * 0.2, i % 4 ? '#8ab0b8' : '#c8d8b0')}</g>
          ))}
        </g>
      ))}
      <circle cx="200" cy="40" r="40" fill="#ffd88a" opacity="0.12" />
      <path d="M200 0 V24" stroke="#2a2018" strokeWidth="0.8" />
      <rect x="196" y="24" width="8" height="10" rx="2" fill="#ffe39a" />
      {/* the little house */}
      <rect x="150" y="150" width="70" height="40" fill="#8a6a48" />
      <path d="M144 152 L185 126 L226 152 Z" fill="#6a4a32" />
      {[...Array(8)].map((_, i) => (
        <circle key={i} cx={152 + i * 9} cy={148 - (i < 4 ? i * 5 : (7 - i) * 5)} r="0.9" fill="#c8c0b0" />
      ))}
      <path d="M0 190 H400 V200 H0 Z" fill="#2a2018" />
    </>
  ),
  // The first-kite festival on Long Meadow: kites in a blue sky, bunting, a giant's small kite.
  mw_festival: (
    <>
      {gusts(5, 47, '#ffffff', 0.5)}
      {downs(140, '#8ab860', '#a4cc78')}
      {[
        [80, 50, '#d0503a', 1.1],
        [150, 30, '#f2d27a', 0.9],
        [230, 44, '#2f7aa0', 1.2],
        [310, 26, '#6a9a3a', 0.8],
        [360, 64, '#d0503a', 0.7],
      ].map(([x, y, c, s]) => (
        <g key={x as number}>
          <path d={`M${x} ${y} Q${(x as number) - 30} ${(y as number) + 90} ${(x as number) - 50} 190`} fill="none" stroke="#5a4a3a" strokeWidth="0.5" opacity="0.6" />
          {kite(x as number, y as number, s as number, c as string)}
        </g>
      ))}
      {bunting(0, 120, 200, 128)}
      {bunting(200, 128, 400, 118)}
      {/* the giant, at the bottom of the meadow, with a very small kite */}
      <g transform="translate(370 196)">
        <path d="M-14 0 V-48 Q0 -60 14 -48 V0 Z" fill="#6a5a4a" />
        <circle cx="0" cy="-58" r="9" fill="#d8b090" />
        <path d="M10 -40 L24 -88" stroke="#3a2a22" strokeWidth="0.6" />
      </g>
      {kite(394, 110, 0.4, '#f2d27a')}
    </>
  ),
}
