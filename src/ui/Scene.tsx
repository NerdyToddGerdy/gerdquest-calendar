import { lazy, Suspense, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { DEFAULT_SEAT, MAX_FRIENDS, type ClassicScene, type HiddenIcon, type PageImage, type Scene as SceneKind, type Weather } from '@questender/engine/types'
import { focusPosition, frameRatio, imageUrl } from './imageUrl'
import { drawableScene, FALLBACK_SCENE, SKIES } from './sceneSkies'
import { loadedScene, sceneCampaign, useCampaignArt } from './sceneArt'
import { friendDef, hasContent } from '@questender/engine/content'
import { SceneActor, SceneRider } from './Portrait'
import { usePicture } from './portraits/usePicture'
import type { MapPlace } from './mapPlaces'
import { useSceneMotion } from './sceneMotion'

const SceneWeather = lazy(() => import('./SceneWeather'))

interface Props {
  scene: SceneKind
  icons: HiddenIcon[]
  found: boolean[]
  disabled: boolean
  onFind: (index: number) => void
  /**
   * Characters standing in the scene: the hero on the left, facing up to three
   * foes on the right (the first in front; drawn large when it is a boss).
   * Friends stand where the foes would, turned to the hero; in a fight they
   * stand smaller, at the hero's side. With a `mount`, the hero rides that
   * friend, and everyone else is in the air too.
   */
  actors?: { hero?: string; friends?: string[]; mount?: string; foes?: string[]; boss?: boolean; craft?: boolean }
  /**
   * A picture uploaded for this page in the campaign studio. Shown in place of
   * the drawn art; if it can't load (offline, no assets host) the drawn
   * `scene` is shown instead. The scene box takes the picture's `frame` (2:1
   * without one), and the picture is cropped to it around its `focus`.
   */
  image?: PageImage
  /** Map choices: pins for options that have a spot on the picture. */
  places?: MapPlace[]
  /** What moves in the air over the scene. Not drawn when motion is off. */
  weather?: Weather
}


/**
 * Procedural scene art, drawn in SVG so the game ships with no image assets.
 * The art is decorative (aria-hidden): the day's text already describes the
 * place. Hidden finds are real buttons, so keyboard users can tab to them.
 */
export function Scene({ scene: asked, icons, found, disabled, onFind, actors, image, places = [], weather }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const moving = useSceneMotion(box, !!actors || !!weather)
  const src = image ? imageUrl(image.key) : null
  const [failed, setFailed] = useState<string | null>(null)
  const picture = src && failed !== src ? src : null
  const wanted = drawableScene(asked)
  useCampaignArt([sceneCampaign(wanted)])
  // A campaign's art arrives in its own chunk; until then the generic scene stands in.
  const hit = loadedScene(wanted)
  const scene = hit || !sceneCampaign(wanted) ? wanted : FALLBACK_SCENE
  const [top, bottom] = hit ? hit.sky : SKIES[scene as ClassicScene]
  // A framed picture sets the box's shape; the drawn art (and its fallback) stays 2:1.
  const frame = picture ? image!.frame : undefined
  // Without the ridden friend's picture (not uploaded yet, or it can't load) nobody is in the air: everyone stands as usual.
  const ridden = usePicture(actors?.mount ?? '')
  const mount = actors?.mount && ridden.src && hasContent('friends', actors.mount) ? friendDef(actors.mount) : undefined
  const lift = mount ? 24 : 0
  const standingHero = actors?.hero ? <SceneActor id={actors.hero} x={96} y={197} height={112} /> : null
  return (
    <div ref={box} className={`scene${frame ? ' scene-framed' : ''}${moving ? ' scene-moving' : ''}`} style={frame ? ({ '--frame': String(frameRatio(frame)) } as CSSProperties) : undefined}>
      {picture && <img className="scene-image" src={picture} alt={image!.alt} style={{ objectPosition: focusPosition(image!.focus) }} loading="lazy" decoding="async" onError={() => setFailed(picture)} />}
      {/* In a framed box the actors keep their 2:1 stage along the bottom, whole. */}
      <svg viewBox="0 0 400 200" preserveAspectRatio={frame ? 'xMidYMax meet' : 'xMidYMid slice'} aria-hidden="true">
        <defs>
          <linearGradient id={`sky-${scene}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={top} />
            <stop offset="1" stopColor={bottom} />
          </linearGradient>
          <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffd88a" stopOpacity="0.9" />
            <stop offset="1" stopColor="#ffd88a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {!picture && <rect width="400" height="200" fill={`url(#sky-${scene})`} />}
        {!picture && (hit ? hit.art : CLASSIC_SCENES[scene as ClassicScene])}
        {(actors?.foes ?? [])
          .slice(0, 3)
          .map((id, i) => ({ id, i }))
          .reverse()
          .map(({ id, i }) => {
            // The front foe stands at 300; the rest further back, smaller, to either side.
            const front = actors?.boss ? (mount ? 136 : 150) : actors?.craft ? 96 : 118
            // Craft fly: higher up, and kept clear of the right edge.
            const spot = actors?.craft
              ? [{ x: 290, h: front, y: 150 }, { x: 340, h: front * 0.7, y: 96 }, { x: 236, h: front * 0.62, y: 88 }][i]
              : [{ x: 300, h: front, y: 197 }, { x: 356, h: front * 0.7, y: 191 }, { x: 236, h: front * 0.62, y: 185 }][i]
            return <SceneActor key={`${id}-${i}`} id={id} x={spot.x} y={spot.y - (actors?.craft ? 0 : lift)} height={spot.h} flip idle={actors?.craft || mount ? 'hover' : 'breathe'} turn={i + 1} />
          })}
        {(actors?.friends ?? []).slice(0, MAX_FRIENDS).map((id, i) => {
          const fight = !!actors?.foes?.length
          // Riding takes up the left half, so friends keep to the right, or fly above and below in a fight.
          const spot = mount
            ? (fight ? [{ x: 218, h: 60, y: 74 }, { x: 212, h: 56, y: 192 }] : [{ x: 252, h: 96, y: 150 }, { x: 340, h: 92, y: 176 }])[i]!
            : (fight ? [{ x: 172, h: 74, y: 190 }, { x: 34, h: 70, y: 190 }] : [{ x: 214, h: 108, y: 197 }, { x: 308, h: 104, y: 197 }])[i]!
          return <SceneActor key={`friend-${id}`} id={id} x={spot.x} y={spot.y} height={spot.h} flip={!fight} idle={mount ? 'hover' : 'breathe'} turn={i + 1.5} />
        })}
        {mount ? <SceneRider src={ridden.src!} onError={ridden.onError} hero={actors?.hero} seat={mount.seat ?? DEFAULT_SEAT} /> : standingHero}
      </svg>
      {weather && moving && (
        <Suspense fallback={null}>
          <SceneWeather weather={weather} />
        </Suspense>
      )}
      {icons.map((icon, i) =>
        found[i] ? null : (
          <button
            key={i}
            className="hidden-icon"
            style={{ left: `${icon.x}%`, top: `${icon.y}%` }}
            disabled={disabled}
            onClick={() => onFind(i)}
            title={icon.kind === 'pickpocket' ? 'An unattended purse…' : 'Something tucked away…'}
            aria-label="Something glints here"
          >
            {icon.kind === 'pickpocket' ? <PurseGlyph /> : <PackGlyph />}
          </button>
        ),
      )}
      {/* A pin is a shortcut to its option's button below, which is the way in for
          keyboards and screen readers; so pins are skipped by both. */}
      {places.map((pl, i) => (
        <button
          key={`place-${i}`}
          type="button"
          className={`map-pin ${pl.visited ? 'visited' : ''}`}
          style={{ left: `${pl.x}%`, top: `${pl.y}%` }}
          disabled={disabled || pl.disabled}
          onClick={pl.onPick}
          title={pl.label}
          tabIndex={-1}
          aria-hidden="true"
        >
          {pl.visited ? '✓' : pl.mark}
        </button>
      ))}
    </div>
  )
}

function PurseGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" focusable="false">
      <path d="M8 6 L16 6 L14 9 Q20 12 19 17 Q18 21 12 21 Q6 21 5 17 Q4 12 10 9 Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9 4 L15 4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

function PackGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" focusable="false">
      <rect x="5" y="7" width="14" height="14" rx="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M9 7 Q9 3 12 3 Q15 3 15 7" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <rect x="9" y="12" width="6" height="4" rx="1" fill="none" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  )
}

const waves = (y: number, color: string, opacity = 1) => (
  <path
    d={`M0 ${y} Q25 ${y - 6} 50 ${y} T100 ${y} T150 ${y} T200 ${y} T250 ${y} T300 ${y} T350 ${y} T400 ${y} V200 H0 Z`}
    fill={color}
    opacity={opacity}
  />
)

const lighthouse = (x: number, base: number, scale = 1) => (
  <g transform={`translate(${x} ${base}) scale(${scale})`}>
    <circle cx="0" cy="-118" r="40" fill="url(#glow)" />
    <path d="M-14 0 L-9 -100 L9 -100 L14 0 Z" fill="#1a1a22" />
    <path d="M-11 -40 L11 -40 L11.5 -32 L-11.5 -32 Z M-10 -70 L10 -70 L10.4 -62 L-10.4 -62 Z" fill="#7a2f2a" />
    <rect x="-8" y="-114" width="16" height="14" fill="#ffd88a" />
    <path d="M-11 -114 L0 -126 L11 -114 Z" fill="#1a1a22" />
    <path d="M0 -107 L-120 -130 L-120 -90 Z" fill="#ffe2a0" opacity="0.12" />
  </g>
)

/** The fixed star field behind the starship scenes (bridge, space, wreck). */
const starField = (
  <>
    <circle cx="30" cy="20" r="1" fill="#dfe8ff" opacity="0.8" />
    <circle cx="80" cy="60" r="1.2" fill="#dfe8ff" opacity="0.6" />
    <circle cx="140" cy="30" r="0.8" fill="#dfe8ff" opacity="0.9" />
    <circle cx="200" cy="15" r="1" fill="#dfe8ff" opacity="0.7" />
    <circle cx="260" cy="50" r="1.3" fill="#dfe8ff" opacity="0.5" />
    <circle cx="320" cy="25" r="0.9" fill="#dfe8ff" opacity="0.8" />
    <circle cx="370" cy="70" r="1" fill="#dfe8ff" opacity="0.6" />
    <circle cx="50" cy="120" r="0.8" fill="#dfe8ff" opacity="0.5" />
    <circle cx="110" cy="150" r="1" fill="#dfe8ff" opacity="0.7" />
    <circle cx="350" cy="140" r="0.8" fill="#dfe8ff" opacity="0.6" />
    <circle cx="230" cy="110" r="1" fill="#dfe8ff" opacity="0.4" />
  </>
)

const CLASSIC_SCENES: Record<ClassicScene, ReactNode> = {
  harbor: (
    <>
      <path d="M0 120 L60 105 L110 115 L150 100 L190 118 L400 112 V200 H0 Z" fill="#2c3440" opacity="0.6" />
      {lighthouse(300, 150)}
      <path d="M240 150 Q300 128 360 150 L370 200 H230 Z" fill="#17181d" />
      {waves(160, '#152536')}
      {waves(176, '#0e1b28')}
      <path d="M60 168 L95 168 L90 176 L66 176 Z M78 168 L78 145 L92 165 Z" fill="#0b0f14" />
    </>
  ),
  tower: (
    <>
      <path d="M0 200 L0 80 L60 60 L60 200 Z" fill="#1b2230" />
      {lighthouse(200, 200, 1.4)}
      <path d="M0 170 H400 V200 H0 Z" fill="#2a2a30" />
      {[...Array(10)].map((_, i) => (
        <rect key={i} x={i * 40 + 6} y="160" width="26" height="10" fill="#2a2a30" />
      ))}
      <circle cx="340" cy="40" r="14" fill="#f2e2b0" opacity="0.6" />
    </>
  ),
  cellar: (
    <>
      {[40, 160, 280].map((x) => (
        <path key={x} d={`M${x} 200 V90 Q${x + 40} 40 ${x + 80} 90 V200 Z`} fill="#0b0907" />
      ))}
      <path d="M0 180 H400 V200 H0 Z" fill="#20303a" opacity="0.8" />
      {[...Array(14)].map((_, i) => (
        <path key={i} d={`M${i * 30 + 5} 180 q8 -30 -4 -60 q-6 -14 6 -26`} stroke="#5d6b5a" strokeWidth="2" fill="none" opacity="0.7" />
      ))}
      <circle cx="200" cy="70" r="30" fill="url(#glow)" opacity="0.4" />
    </>
  ),
  depths: (
    <>
      <ellipse cx="200" cy="110" rx="120" ry="80" fill="#000" opacity="0.7" />
      {[[150, 95], [170, 102], [230, 90], [250, 98], [205, 120], [190, 80], [215, 82]].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="2" fill="#d8e6ef" />
          <circle cx={x + 6} cy={y} r="2" fill="#d8e6ef" />
        </g>
      ))}
      <path d="M0 0 Q60 60 0 200 Z M400 0 Q340 60 400 200 Z" fill="#11161b" />
    </>
  ),
  seacave: (
    <>
      <path d="M0 0 H400 V40 Q300 90 200 60 Q100 90 0 40 Z" fill="#06121a" />
      {waves(150, '#0f3a44', 0.9)}
      {waves(172, '#0a2a33')}
      <g transform="translate(200 120)">
        <path d="M-18 0 Q-18 -30 0 -32 Q18 -30 18 0 Z" fill="#6f5a2a" />
        <rect x="-22" y="0" width="44" height="5" fill="#5a4822" />
      </g>
      <path d="M270 150 L272 70 Q285 55 298 70 L300 150 Z" fill="#0d1a1c" opacity="0.9" />
      <circle cx="285" cy="78" r="3" fill="#8fe3d0" />
    </>
  ),
  inn: (
    <>
      <rect x="0" y="150" width="400" height="50" fill="#3a2414" />
      <rect x="40" y="40" width="70" height="60" fill="#f0c27a" opacity="0.55" />
      <path d="M75 40 V100 M40 70 H110" stroke="#2a1a12" strokeWidth="4" />
      <circle cx="260" cy="60" r="50" fill="url(#glow)" opacity="0.5" />
      <rect x="150" y="125" width="200" height="12" fill="#5c3a1f" />
      <rect x="160" y="137" width="8" height="40" fill="#5c3a1f" />
      <rect x="332" y="137" width="8" height="40" fill="#5c3a1f" />
      <rect x="200" y="108" width="12" height="17" rx="2" fill="#c98a3e" />
      <rect x="240" y="110" width="12" height="15" rx="2" fill="#c98a3e" />
      <rect x="290" y="106" width="12" height="19" rx="2" fill="#c98a3e" />
    </>
  ),
  station: (
    <>
      <rect x="0" y="0" width="400" height="200" fill="#0e1520" opacity="0.4" />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={20 + i * 78} y="30" width="60" height="110" rx="6" fill="#1a2536" stroke="#33465f" />
      ))}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={30 + i * 78} y="44" width="40" height="22" rx="3" fill="#7fd4ff" opacity="0.18" />
      ))}
      <rect x="0" y="150" width="400" height="50" fill="#121a26" />
      <path d="M0 150 H400" stroke="#4fa3c7" strokeWidth="2" opacity="0.6" />
      <circle cx="320" cy="100" r="40" fill="url(#glow)" opacity="0.25" />
    </>
  ),
  bridge: (
    <>
      <path d="M0 0 H400 V40 L330 70 H70 L0 40 Z" fill="#081018" />
      <path d="M70 70 H330 L360 140 H40 Z" fill="#04070d" stroke="#2c4157" />
      {starField}
      <rect x="40" y="140" width="320" height="60" fill="#162232" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <rect key={i} x={60 + i * 50} y="152" width="34" height="10" rx="2" fill={i % 2 ? '#4fa3c7' : '#e8b25a'} opacity="0.55" />
      ))}
    </>
  ),
  space: (
    <>
      {starField}
      <circle cx="330" cy="150" r="90" fill="#7a2a1a" opacity="0.55" />
      <circle cx="330" cy="150" r="90" fill="url(#glow)" opacity="0.15" />
      <path d="M60 110 L120 100 L135 108 L120 116 L60 112 Z" fill="#c8d2e0" />
      <path d="M60 110 L48 104 M60 112 L48 118" stroke="#7fd4ff" strokeWidth="2" />
    </>
  ),
  wreck: (
    <>
      {starField}
      <path d="M40 160 L120 90 L220 110 L260 70 L340 120 L300 170 L180 180 Z" fill="#1c1a18" stroke="#3a332c" />
      <path d="M120 90 L140 130 M220 110 L210 150 M260 70 L280 120" stroke="#3a332c" strokeWidth="3" />
      <circle cx="230" cy="135" r="4" fill="#e07a5a" opacity="0.8" />
    </>
  ),
}
