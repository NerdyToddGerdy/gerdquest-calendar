// Where the optional cloud saves live (#2). All three values are public: the
// API URL, the Cognito sign-in domain and the browser client id (a public
// PKCE client, with no secret). When any is missing, as on the live site
// until the backend leaves dev, the game has no account features at all.
import { inPlaytest } from '../playtestMode'

export interface CloudConfig {
  /** Saves API base, e.g. https://abc.execute-api.us-east-1.amazonaws.com */
  apiUrl: string
  /** Cognito hosted sign-in, e.g. https://gerdquest-dev.auth.us-east-1.amazoncognito.com */
  authUrl: string
  clientId: string
  /** The AWS region of the user pool (for Cognito's DeleteUser). */
  region: string
}

const trim = (s: string) => s.replace(/\/+$/, '')

export function readCloudConfig(env: Record<string, string | undefined>): CloudConfig | null {
  const apiUrl = env.VITE_CLOUD_API_URL
  const authUrl = env.VITE_CLOUD_AUTH_URL
  const clientId = env.VITE_CLOUD_CLIENT_ID
  if (!apiUrl || !authUrl || !clientId) return null
  const region = /\.auth\.([a-z0-9-]+)\.amazoncognito\.com/.exec(authUrl)?.[1]
  if (!region) return null
  return { apiUrl: trim(apiUrl), authUrl: trim(authUrl), clientId, region }
}

// The play-test frame plays without an account (src/playtestMode.ts).
export const cloudConfig: CloudConfig | null = inPlaytest() ? null : readCloudConfig(import.meta.env as Record<string, string | undefined>)

/** Where Cognito sends the player back: this page, without `index.html` or a query. */
export function redirectUri(loc: Pick<Location, 'origin' | 'pathname'> = location): string {
  return loc.origin + loc.pathname.replace(/index\.html$/, '')
}

/**
 * The commerce API (#3): paid campaigns, released page by page. Public, like
 * the values above. Without it (or without cloud saves) there are no paid
 * campaigns, and nothing here touches the network.
 */
export const commerceApiUrl: string | null = (cloudConfig && (import.meta.env.VITE_COMMERCE_API_URL as string | undefined)?.replace(/\/+$/, '')) || null

/**
 * The identity service's account API (#2): "Link Google" joins a Google
 * sign-in and an email account. Public, like the values above. Without it the
 * Link button is hidden (Google may still be on: matching addresses link by
 * themselves at Google's first sign-in).
 */
export const identityApiUrl: string | null = (cloudConfig && (import.meta.env.VITE_IDENTITY_API_URL as string | undefined)?.replace(/\/+$/, '')) || null

/**
 * The campaign studio's API (ADR 0007): drafts and page images for invited
 * creators. Public, like the values above. Used only by the creator page.
 */
export const studioApiUrl: string | null = (cloudConfig && (import.meta.env.VITE_STUDIO_API_URL as string | undefined)?.replace(/\/+$/, '')) || null
