// The site's Content-Security-Policy, in one place: the site stack sends it
// (site-stack.ts) and the e2e server sends the same one (tests/e2e/serve.mjs),
// so a page that breaks it fails CI before players see it. Plain JavaScript,
// so both can load it as it is.
//
// The hosts come from the build's own public settings (.env.production,
// .env.development), so a new API is allowed as soon as the build knows it.
// Exact hosts, never a wildcard: anyone can make an API on amazonaws.com.

/** The https origins a stage's VITE_* settings name, plus Cognito's API there (deleting an account calls it). */
export function siteOrigins(envText) {
  const urls = [...envText.matchAll(/^VITE_\w+=["']?(https:\/\/[^\s"']+)/gm)].map((m) => new URL(m[1]).origin)
  const region = envText.match(/\.auth\.([a-z0-9-]+)\.amazoncognito\.com/)?.[1]
  return [...new Set([...urls, ...(region ? [`https://cognito-idp.${region}.amazonaws.com`] : [])])]
}

/** The campaign pictures' host, from the same settings. */
export function assetsOrigin(envText) {
  const url = envText.match(/^VITE_ASSETS_URL=["']?(https:\/\/[^\s"']+)/m)?.[1]
  return url ? new URL(url).origin : null
}

/** @param {{ connect: string[], images: string[] }} hosts */
export function contentSecurityPolicy({ connect, images }) {
  return [
    "default-src 'self'",
    // No inline scripts at all: this is what stops an injected one reading the sign-in tokens.
    "script-src 'self'",
    "worker-src 'self'",
    // Inline styles: React's style attributes, and the studio's JSON editor adds a <style>.
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    ["img-src 'self' data: blob:", ...images].join(' '),
    // The service worker fetches pictures too, so their host is also here.
    ["connect-src 'self'", ...new Set([...connect, ...images])].join(' '),
    // The studio play-tests a draft in a frame of the game itself.
    "frame-src 'self'",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ')
}
