import './thaw.css'
import type { ReactNode } from 'react'
import type { ThawScene } from '@questender/engine/types'

// Backgrounds for Letters Before the Thaw, the February campaign: a post-house
// at dusk, the market village, a frozen river bridge, a stopped mill, the
// lamp-hung Candlewood, a coaching inn, a lamplighter's cottage, the mountain
// pass, the Closing Gate by night and the first thaw. Same style as Scene.tsx
// (400x200 viewBox, layered SVG); every shape here is original to GerdQuest Calendar.

export const THAW_SKIES: Record<ThawScene, [string, string]> = {
  lt_postoffice: ['#1a2442', '#c8786a'],
  lt_village: ['#243050', '#d8987a'],
  lt_bridge: ['#2a3858', '#a8b8d0'],
  lt_mill: ['#3a4a62', '#c0cede'],
  lt_candlewood: ['#080c1c', '#1e2a4a'],
  lt_inn: ['#2a1810', '#6a3a22'],
  lt_cottage: ['#182038', '#7a6a88'],
  lt_pass: ['#4a5a78', '#dce4ee'],
  lt_gate: ['#0a1024', '#34446a'],
  lt_dawn: ['#6a7aa8', '#f4c4b0'],
}

// ---------- shared pieces ----------
const rnd = (i: number, salt = 1) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

const stars = (n: number, maxY = 90, salt = 3) => (
  <g>
    {[...Array(n)].map((_, i) => (
      <circle key={i} cx={rnd(i, salt) * 400} cy={rnd(i, salt + 5) * maxY} r={0.5 + rnd(i, salt + 9) * 0.8} fill="#f4f0ff" opacity={0.3 + rnd(i, salt + 2) * 0.6} />
    ))}
  </g>
)

const snowfall = (n: number, salt = 7) => (
  <g>
    {[...Array(n)].map((_, i) => (
      <circle key={i} cx={rnd(i, salt) * 400} cy={rnd(i, salt + 4) * 200} r={0.8 + rnd(i, salt + 8) * 1.4} fill="#ffffff" opacity={0.4 + rnd(i, salt + 1) * 0.5} />
    ))}
  </g>
)

/** Rolling snowy ground from height y. */
const drifts = (y: number, color = '#eef2fa', shade = '#bcc8de') => (
  <>
    <path d={`M0 ${y} Q70 ${y - 10} 140 ${y} T280 ${y - 2} T400 ${y} V200 H0 Z`} fill={shade} />
    <path d={`M0 ${y + 8} Q90 ${y - 2} 180 ${y + 8} T330 ${y + 6} T400 ${y + 8} V200 H0 Z`} fill={color} />
  </>
)

/** A snowy pine, base centre at (x, y). */
const pine = (x: number, y: number, s = 1, fill = '#1e3a32') => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-2" y="-6" width="4" height="8" fill="#3a2a22" />
    <path d="M0 -62 L-18 -28 H-10 L-24 -6 H24 L10 -28 H18 Z" fill={fill} />
    <path d="M0 -62 L-8 -44 Q0 -48 8 -44 Z M-10 -28 L-4 -32 L4 -32 L10 -28 Z M-18 -10 L-8 -14 L8 -14 L18 -10 Z" fill="#f4f8ff" opacity="0.9" />
  </g>
)

/** A gabled house with a snowy roof, base centre at (x, y). */
const house = (x: number, y: number, s = 1, wall = '#5a4a58', lit = true) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-22" y="-38" width="44" height="38" fill={wall} />
    <path d="M-28 -36 L0 -60 L28 -36 Z" fill="#3a2a34" />
    <path d="M-30 -35 L0 -62 L30 -35 L25 -34 L0 -55 L-25 -34 Z" fill="#f4f8ff" />
    <rect x="-14" y="-28" width="10" height="10" fill={lit ? '#ffd88a' : '#2a2a3a'} />
    <rect x="4" y="-28" width="10" height="10" fill={lit ? '#ffd88a' : '#2a2a3a'} />
    <rect x="-5" y="-14" width="10" height="14" rx="4" fill="#2a1a14" />
    <rect x="12" y="-52" width="7" height="14" fill={wall} />
  </g>
)

/** A smoke curl rising from (x, y). */
const smoke = (x: number, y: number, o = 0.5) => <path d={`M${x} ${y} q-4 -8 0 -14 q4 -6 0 -14`} fill="none" stroke="#e8e8f0" strokeWidth="3" strokeLinecap="round" opacity={o} />

/** A hanging lamp at (x, y), with a string up to y0. */
const lamp = (x: number, y: number, y0 = 0, lit = true) => (
  <g>
    {lit && <circle cx={x} cy={y} r="8" fill="#ffd88a" opacity="0.2" />}
    <path d={`M${x} ${y0} V${y - 4}`} stroke="#2a2a2a" strokeWidth="0.7" />
    <rect x={x - 2.5} y={y - 4} width="5" height="7" rx="1.5" fill={lit ? '#ffe39a' : '#3a3a44'} stroke="#2a2018" strokeWidth="0.7" />
  </g>
)

/** A red post-box with a snowy lid, base centre at (x, y). */
const postbox = (x: number, y: number, s = 1) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <rect x="-9" y="-30" width="18" height="30" rx="4" fill="#b8323f" />
    <path d="M-10 -28 Q0 -38 10 -28 Z" fill="#8a2230" />
    <path d="M-10 -31 Q0 -40 10 -31 L8 -29 Q0 -35 -8 -29 Z" fill="#f4f8ff" />
    <rect x="-5" y="-22" width="10" height="2.4" fill="#2a1418" />
  </g>
)

/** A sealed envelope at (x, y), width w. */
const envelope = (x: number, y: number, w = 20, rot = 0) => (
  <g transform={`rotate(${rot} ${x} ${y})`}>
    <rect x={x - w / 2} y={y - w * 0.32} width={w} height={w * 0.64} fill="#f6ecd6" stroke="#8a6a50" strokeWidth="0.8" />
    <path d={`M${x - w / 2} ${y - w * 0.32} L${x} ${y + w * 0.04} L${x + w / 2} ${y - w * 0.32}`} fill="none" stroke="#8a6a50" strokeWidth="0.8" />
    <circle cx={x} cy={y + w * 0.04} r={w * 0.09} fill="#b8323f" />
  </g>
)

/** A distant mountain range in two layers. */
const range = (y: number, fill = '#8a9cba', snow = '#f4f8ff') => (
  <>
    <path d={`M0 ${y} L50 ${y - 44} L90 ${y - 20} L150 ${y - 62} L210 ${y - 24} L270 ${y - 56} L330 ${y - 26} L370 ${y - 48} L400 ${y - 30} V${y + 40} H0 Z`} fill={fill} />
    <path d={`M50 ${y - 44} L40 ${y - 30} L50 ${y - 33} L60 ${y - 28} Z M150 ${y - 62} L136 ${y - 38} L150 ${y - 44} L164 ${y - 36} Z M270 ${y - 56} L257 ${y - 36} L270 ${y - 41} L284 ${y - 34} Z M370 ${y - 48} L360 ${y - 33} L370 ${y - 38} L380 ${y - 32} Z`} fill={snow} />
  </>
)

export const THAW_ART: Record<ThawScene, ReactNode> = {
  lt_postoffice: (
    <>
      {stars(24, 60, 5)}
      <path d="M0 150 L50 130 L110 140 L190 120 L260 136 L330 122 L400 134 V200 H0 Z" fill="#2a3458" opacity="0.7" />
      {/* the post-house */}
      <rect x="110" y="80" width="180" height="84" fill="#6a4a46" />
      <path d="M100 82 L200 38 L300 82 Z" fill="#3a2a30" />
      <path d="M94 84 L200 32 L306 84 L298 84 L200 42 L102 84 Z" fill="#f4f8ff" />
      <rect x="146" y="102" width="34" height="30" fill="#ffd88a" />
      <rect x="220" y="102" width="34" height="30" fill="#ffd88a" />
      <path d="M146 117 H180 M163 102 V132 M220 117 H254 M237 102 V132" stroke="#4a3228" strokeWidth="2" />
      <path d="M186 164 V124 Q200 106 214 124 V164 Z" fill="#2a1a14" />
      <rect x="170" y="82" width="60" height="14" rx="2" fill="#f0e4c8" />
      <path d="M180 92 L200 84 L220 92 M180 84 L200 92 L220 84" fill="none" stroke="#a02838" strokeWidth="1.4" />
      <rect x="262" y="46" width="12" height="26" fill="#6a4a46" />
      {smoke(268, 44)}
      {postbox(84, 168, 1.1)}
      {drifts(162, '#f4f6fc', '#c4cee4')}
      {envelope(320, 176, 14, -12)}
      {snowfall(36, 9)}
    </>
  ),
  lt_village: (
    <>
      {stars(14, 50, 11)}
      {range(120, '#6a7aa0')}
      {house(70, 150, 0.95, '#6a5060')}
      {house(150, 156, 1.1, '#7a5a5a')}
      {house(250, 152, 1, '#5a4a62')}
      {house(334, 156, 0.9, '#6a5a4a')}
      {smoke(165, 100)}
      {smoke(265, 100, 0.4)}
      {/* a bakery sign */}
      <rect x="120" y="128" width="24" height="9" rx="2" fill="#f0e4c8" />
      <circle cx="132" cy="132" r="2.6" fill="#c8884a" />
      {drifts(160, '#f4f6fc', '#c8d0e6')}
      {lamp(204, 150, 120)}
      {snowfall(30, 13)}
    </>
  ),
  lt_bridge: (
    <>
      {stars(18, 60, 17)}
      {range(112, '#7a8cae')}
      <path d="M0 130 H400 V200 H0 Z" fill="#9ab4cc" />
      <path d="M0 150 Q100 142 200 150 T400 148" stroke="#d8e6f2" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M0 168 Q100 160 200 168 T400 166" stroke="#c0d4e6" strokeWidth="2" fill="none" opacity="0.6" />
      {/* the bridge */}
      <path d="M70 140 Q200 80 330 140 V152 H70 Z" fill="#7a7a86" />
      <path d="M70 140 Q200 80 330 140" fill="none" stroke="#f4f8ff" strokeWidth="5" />
      <path d="M118 152 Q200 118 282 152 Z" fill="#2a3858" />
      <path d="M96 128 Q200 74 304 128" fill="none" stroke="#4a4a58" strokeWidth="3" />
      {pine(40, 150, 1.1)}
      {pine(364, 154, 1.2)}
      {pine(18, 156, 0.8)}
      {drifts(160, '#f4f6fc', '#c4d0e4')}
      {snowfall(30, 19)}
    </>
  ),
  lt_mill: (
    <>
      {stars(10, 40, 23)}
      {range(116, '#8a9cba')}
      <path d="M0 150 H400 V200 H0 Z" fill="#a8c0d4" />
      {/* the mill */}
      <rect x="130" y="76" width="110" height="80" fill="#8a6a56" />
      <path d="M120 78 L185 34 L250 78 Z" fill="#4a3630" />
      <path d="M114 80 L185 28 L256 80 L248 80 L185 40 L122 80 Z" fill="#f4f8ff" />
      <rect x="168" y="98" width="30" height="58" fill="#2a1a14" />
      <rect x="208" y="92" width="20" height="18" fill="#ffd88a" />
      <rect x="140" y="92" width="20" height="18" fill="#ffd88a" />
      {/* the frozen wheel */}
      <circle cx="262" cy="128" r="32" fill="#c8e0f0" opacity="0.55" />
      <circle cx="262" cy="128" r="32" fill="none" stroke="#e8f4ff" strokeWidth="4" />
      {[0, 45, 90, 135].map((a) => <path key={a} d="M262 94 V162" stroke="#d8ecf8" strokeWidth="3" transform={`rotate(${a} 262 128)`} />)}
      <circle cx="262" cy="128" r="5" fill="#8aa8c0" />
      {/* icicles */}
      {[240, 252, 266, 280, 292].map((x, i) => <path key={x} d={`M${x} 154 l3 ${10 + (i % 3) * 5} l3 -${10 + (i % 3) * 5} z`} fill="#e8f4ff" />)}
      <path d="M0 168 Q120 160 230 168 T400 166" stroke="#e8f4ff" strokeWidth="3" fill="none" opacity="0.7" />
      {pine(40, 150, 1.1)}
      {pine(364, 154, 1)}
      {drifts(172, '#f4f6fc', '#c4d0e4')}
      {snowfall(24, 29)}
    </>
  ),
  lt_candlewood: (
    <>
      {stars(36, 60, 31)}
      <rect x="0" y="0" width="400" height="200" fill="#0a1226" opacity="0.4" />
      {[20, 80, 140, 200, 260, 320, 380].map((x, i) => pine(x, 168 + (i % 2) * 6, 1.8 + (i % 3) * 0.2, i % 2 ? '#14282a' : '#1a3030'))}
      {[...Array(30)].map((_, i) => lamp(10 + rnd(i, 3) * 380, 40 + rnd(i, 7) * 110, 0, rnd(i, 11) > 0.3))}
      <path d="M150 200 Q190 160 210 128 Q226 104 232 84" stroke="#dce6f4" strokeWidth="26" strokeLinecap="round" fill="none" opacity="0.9" />
      {drifts(180, '#e4ecf8', '#a8b8d4')}
      {snowfall(40, 37)}
    </>
  ),
  lt_inn: (
    <>
      <rect x="0" y="0" width="400" height="200" fill="#3a2214" />
      <rect x="0" y="0" width="400" height="30" fill="#2a1810" />
      {[40, 130, 220, 310].map((x) => <rect key={x} x={x} y="0" width="10" height="170" fill="#4a2e1c" />)}
      {/* window with snow */}
      <rect x="296" y="46" width="64" height="58" fill="#1a2a4a" />
      <path d="M296 75 H360 M328 46 V104" stroke="#4a2e1c" strokeWidth="4" />
      {snowfall(14, 41)}
      <rect x="292" y="102" width="72" height="5" fill="#4a2e1c" />
      {/* the stove */}
      <rect x="150" y="96" width="92" height="74" rx="6" fill="#2a2a2e" />
      <rect x="168" y="118" width="56" height="34" rx="4" fill="#ff9a3a" />
      <path d="M176 152 Q188 122 196 140 Q204 112 214 152 Z" fill="#ffd05a" />
      <circle cx="196" cy="130" r="40" fill="#ff8a2a" opacity="0.07" />
      <rect x="188" y="40" width="16" height="58" fill="#2a2a2e" />
      {/* hooks of coats */}
      {[50, 76, 102].map((x, i) => (
        <g key={x}>
          <circle cx={x} cy="52" r="2.4" fill="#c8a24a" />
          <path d={`M${x - 8} 56 H${x + 8} L${x + 11} 108 H${x - 11} Z`} fill={['#5a3a3a', '#3a4a5a', '#4a5a3a'][i]} />
        </g>
      ))}
      {/* table and mugs */}
      <rect x="40" y="148" width="86" height="8" fill="#6a4228" />
      <rect x="48" y="156" width="6" height="30" fill="#4a2e1c" />
      <rect x="112" y="156" width="6" height="30" fill="#4a2e1c" />
      <rect x="62" y="134" width="12" height="14" rx="2" fill="#e8d8b8" />
      <rect x="94" y="138" width="10" height="10" rx="2" fill="#e8d8b8" />
      <rect x="0" y="176" width="400" height="24" fill="#241208" />
      <circle cx="196" cy="150" r="60" fill="#ffb04a" opacity="0.04" />
    </>
  ),
  lt_cottage: (
    <>
      {stars(24, 70, 43)}
      {range(116, '#4a5a82')}
      <path d="M0 150 L60 138 L140 146 L230 134 L310 144 L400 136 V200 H0 Z" fill="#2a3458" opacity="0.7" />
      {house(204, 160, 1.7, '#5a4658')}
      <circle cx="204" cy="122" r="30" fill="#ffd88a" opacity="0.06" />
      {smoke(224, 56, 0.55)}
      {pine(70, 166, 1.2)}
      {pine(340, 168, 1.3)}
      {lamp(120, 150, 100)}
      <rect x="119" y="100" width="2" height="62" fill="#2a2a2a" />
      {drifts(168, '#f0f4fc', '#bcc8e0')}
      {snowfall(34, 47)}
    </>
  ),
  lt_pass: (
    <>
      <path d="M0 0 H400 V140 H0 Z" fill="#6a7a98" opacity="0.3" />
      {range(120, '#8a9cba')}
      <path d="M-20 140 L90 70 L170 108 L260 50 L330 84 L420 40 V200 H-20 Z" fill="#b8c6dc" />
      <path d="M90 70 L74 94 L90 88 L104 96 Z M260 50 L242 82 L262 74 L278 86 Z" fill="#f4f8ff" />
      {/* the zigzag road */}
      <path d="M40 200 L150 168 L70 150 L220 126 L140 108 L270 90 L220 76" fill="none" stroke="#f0f4fc" strokeWidth="10" strokeLinejoin="round" />
      <path d="M40 200 L150 168 L70 150 L220 126 L140 108 L270 90 L220 76" fill="none" stroke="#98a8c4" strokeWidth="2" strokeLinejoin="round" strokeDasharray="5 6" />
      {pine(330, 160, 1.4)}
      {pine(364, 170, 1.7)}
      {pine(300, 172, 1.1)}
      {/* a hut on a ledge */}
      {house(300, 80, 0.5, '#7a5a56')}
      {snowfall(50, 53)}
    </>
  ),
  lt_gate: (
    <>
      {stars(40, 90, 61)}
      {range(130, '#2a3860', '#c8d4ec')}
      {/* the closing gate */}
      <rect x="110" y="48" width="22" height="130" fill="#3a3a4a" />
      <rect x="268" y="48" width="22" height="130" fill="#3a3a4a" />
      <path d="M104 52 H296 V40 Q200 -4 104 40 Z" fill="#4a4a5a" />
      <path d="M104 40 Q200 -4 296 40" fill="none" stroke="#f4f8ff" strokeWidth="4" />
      {[148, 168, 188, 208, 228, 248].map((x) => <rect key={x} x={x} y="56" width="4" height="120" fill="#2a2a38" />)}
      <path d="M132 60 H268 M132 120 H268" stroke="#2a2a38" strokeWidth="4" />
      {/* belfry */}
      <rect x="302" y="64" width="34" height="60" fill="#4a4a5a" />
      <path d="M296 66 L319 40 L342 66 Z" fill="#2a2a38" />
      <path d="M294 67 L319 34 L344 67 L338 68 L319 46 L300 68 Z" fill="#f4f8ff" />
      <path d="M319 80 C312 80 310 88 310 94 H328 C328 88 326 80 319 80 Z" fill="#c8a24a" />
      {/* Last Light */}
      <rect x="30" y="132" width="64" height="44" fill="#4a4258" />
      <path d="M24 134 L62 108 L100 134 Z" fill="#2a2434" />
      <path d="M20 135 L62 102 L104 135 L98 136 L62 112 L26 136 Z" fill="#f4f8ff" />
      <rect x="50" y="146" width="16" height="14" fill="#ffe39a" />
      <circle cx="58" cy="152" r="26" fill="#ffd88a" opacity="0.08" />
      {drifts(176, '#e4ecf8', '#a0b0cc')}
      {snowfall(30, 67)}
    </>
  ),
  lt_dawn: (
    <>
      <circle cx="200" cy="100" r="80" fill="#ffd8b0" opacity="0.28" />
      <circle cx="200" cy="100" r="30" fill="#fff0d0" />
      {range(124, '#9a8cb0', '#fff4ec')}
      <path d="M0 140 Q100 118 200 134 T400 126 V200 H0 Z" fill="#a89ac0" opacity="0.8" />
      {house(70, 164, 0.8, '#8a6a80')}
      {house(318, 168, 0.9, '#7a6078')}
      {smoke(80, 120, 0.4)}
      {smoke(330, 120, 0.4)}
      {pine(30, 160, 0.9, '#2a4a42')}
      {pine(372, 164, 1, '#2a4a42')}
      {/* meltwater and a drop */}
      <path d="M200 200 Q196 176 204 164 Q212 150 200 140" fill="none" stroke="#bfe0f4" strokeWidth="5" strokeLinecap="round" opacity="0.9" />
      <path d="M254 98 C250 106 250 110 254 112 C258 110 258 106 254 98 Z" fill="#bfe8ff" />
      {drifts(176, '#fff6ee', '#e8d0cc')}
      {envelope(150, 184, 14, 8)}
    </>
  ),
}
