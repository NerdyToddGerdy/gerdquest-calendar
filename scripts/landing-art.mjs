// Draws the landing page's pictures from the game's own scene art, so the two
// never drift apart: public/art/<campaign>.svg. Run it after changing a scene
// the landing page shows:
//
//   node scripts/landing-art.mjs
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
/** Campaign -> the scene its picture shows. */
const SCENES = { brightwatch: 'harbor', emberroad: 'er_stonelit', halcyon: 'space', starwake: 'sw_observatory', verdant: 'va_city' }

const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
try {
  const { Scene } = await vite.ssrLoadModule('/src/ui/Scene.tsx')
  const { loadCampaignArt, sceneCampaign } = await vite.ssrLoadModule('/src/ui/sceneArt.ts')
  const { drawableScene } = await vite.ssrLoadModule('/src/ui/sceneSkies.ts')
  mkdirSync(new URL('../public/art/', import.meta.url), { recursive: true })
  for (const [id, scene] of Object.entries(SCENES)) {
    if (drawableScene(scene) !== scene) throw new Error(`${id}: no scene called ${scene}`)
    if (sceneCampaign(scene)) await loadCampaignArt(sceneCampaign(scene))
    const html = renderToStaticMarkup(createElement(Scene, { scene, icons: [], found: [], disabled: true, onFind() {} }))
    const svg = /<svg[\s\S]*?<\/svg>(?![\s\S]*<\/svg>)/.exec(html)[0]
    writeFileSync(new URL(`../public/art/${id}.svg`, import.meta.url), svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="800" ').replace(' aria-hidden="true"', '') + '\n')
    console.log(`public/art/${id}.svg ${(svg.length / 1024).toFixed(1)} kB`)
  }
} finally {
  await vite.close()
}
