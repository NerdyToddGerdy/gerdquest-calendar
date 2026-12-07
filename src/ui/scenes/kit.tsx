// Drawing pieces shared by the campaign scene modules. Only the lazy modules in
// this folder import it, so it ships in their chunks, never the main bundle.

/** A repeatable pseudo-random number in [0, 1) for item i: the same art every render. */
export const rnd = (i: number, salt = 1) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
  return x - Math.floor(x)
}

/** A scatter of n stars above height maxY. */
export const stars = (n: number, maxY = 90, salt = 3, fill = '#eef4ff') => (
  <g>
    {[...Array(n)].map((_, i) => (
      <circle key={i} cx={rnd(i, salt) * 400} cy={rnd(i, salt + 5) * maxY} r={0.5 + rnd(i, salt + 9) * 0.8} fill={fill} opacity={0.3 + rnd(i, salt + 2) * 0.6} />
    ))}
  </g>
)

/** Falling snow over the whole scene: flakes 0.8 to 0.8 + size across, at least minOpacity opaque. */
export const snowfall = (n: number, salt = 7, color = '#ffffff', size = 1.4, minOpacity = 0.4) => (
  <g>
    {[...Array(n)].map((_, i) => (
      <circle key={i} cx={rnd(i, salt) * 400} cy={rnd(i, salt + 4) * 200} r={0.8 + rnd(i, salt + 8) * size} fill={color} opacity={minOpacity + rnd(i, salt + 1) * 0.5} />
    ))}
  </g>
)

/** Rolling snowy ground from height y: a shaded back drift and a bright front one. */
export const drifts = (y: number, color: string, shade: string) => (
  <>
    <path d={`M0 ${y} Q70 ${y - 10} 140 ${y} T280 ${y - 2} T400 ${y} V200 H0 Z`} fill={shade} />
    <path d={`M0 ${y + 8} Q90 ${y - 2} 180 ${y + 8} T330 ${y + 6} T400 ${y + 8} V200 H0 Z`} fill={color} />
  </>
)

/** Water from height y down, with a rippled band of `band` along its top. */
export const water = (y: number, top: string, bottom: string, ripple = 3, band = 8) => (
  <>
    <rect x="0" y={y} width="400" height={200 - y} fill={bottom} />
    <path d={`M0 ${y} ${[...Array(20)].map((_, i) => `Q${i * 20 + 10} ${y - ripple} ${i * 20 + 20} ${y}`).join(' ')} V${y + band} H0 Z`} fill={top} />
  </>
)
