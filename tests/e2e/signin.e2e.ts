import { expect, openDesk, test } from './fixtures'

// The live build talks to the prod backend: Sign in (last in the token menu)
// goes to Cognito's hosted page with a PKCE code flow, and nothing reaches
// the network for a player who never signs in.

test('Sign in sends the player to the hosted sign-in page with PKCE', async ({ page }) => {
  const calls: string[] = []
  page.on('request', (r) => {
    if (/amazonaws\.com|amazoncognito\.com/.test(r.url())) calls.push(r.url())
  })
  await openDesk(page)
  expect(calls, 'a signed-out player never calls the backend').toEqual([])

  let target: URL | null = null
  await page.route('**/oauth2/authorize**', (route) => {
    target = new URL(route.request().url())
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Sign in</title>' })
  })
  await page.getByRole('button', { name: /^Your token: / }).click()
  await page.getByRole('menuitem', { name: /^Sign in/ }).click()
  await expect.poll(() => target?.hostname).toMatch(/^gerdquest-prod\.auth\.us-east-1\.amazoncognito\.com$/)
  const q = target!.searchParams
  expect(q.get('response_type')).toBe('code')
  expect(q.get('code_challenge_method')).toBe('S256')
  expect(q.get('code_challenge')).toMatch(/^[\w-]{43}$/)
  expect(q.get('scope')).toBe('openid email profile aws.cognito.signin.user.admin')
  expect(q.get('redirect_uri')).toMatch(/\/gerdquest-calendar\/play\/$/)
})

test('a refused sign-in says why instead of quietly reloading', async ({ page, baseURL }) => {
  await page.goto(`${baseURL}play/?error=access_denied&error_description=cancelled&state=x`)
  await expect(page.getByText(/Sign-in didn’t work \(access_denied: cancelled\)/)).toBeVisible()
  await expect(page).toHaveURL(/\/play\/$/)
})
