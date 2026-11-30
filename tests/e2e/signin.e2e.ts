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

// Finishing a sign-in (#17): the redirect comes back with a code, the first sync
// runs, and the player is told what happened, once.
test('after signing in the player sees a thank-you once, not on reload', async ({ page, baseURL, problems }) => {
  const idToken = `x.${Buffer.from(JSON.stringify({ email: 'player@example.test' })).toString('base64url')}.y`
  const json = (body: string, status = 200, headers: Record<string, string> = {}) => ({ status, contentType: 'application/json', headers, body })
  await page.route('**/oauth2/token', (route) => route.fulfill(json(JSON.stringify({ access_token: 'a', id_token: idToken, refresh_token: 'r', expires_in: 3600 }))))
  await page.route(/execute-api\.[\w-]+\.amazonaws\.com/, (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === '/v1/slots') return route.fulfill(json('{"slots":[]}'))
    if (path === '/v1/calendar') return route.fulfill(json('{"entries":[]}'))
    if (path === '/v1/progress' && route.request().method() === 'GET') return route.fulfill(json('{}', 404))
    return route.fulfill(json('{"rev":1}', 200, { etag: '"1"' }))
  })
  // Pretend the player just left the hosted sign-in page (first load only).
  await page.addInitScript(() => {
    if (!localStorage.getItem('gerdquest.auth')) sessionStorage.setItem('gerdquest.auth.pending', JSON.stringify({ verifier: 'v', state: 's' }))
  })
  await page.goto(`${baseURL}play/?today=2026-03-18&code=abc&state=s`)
  const dialog = page.getByRole('dialog', { name: 'You’re signed in' })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('your desk will match')
  await dialog.getByRole('button', { name: 'Back to your desk' }).click()
  await expect(dialog).toBeHidden()
  await page.reload()
  await expect(page.getByRole('button', { name: 'New campaign' })).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'You’re signed in' })).toHaveCount(0)
  // A new account has no progress yet: the server's 404 is expected (and the browser logs it).
  for (let i = problems.length - 1; i >= 0; i--) if (/\/v1\/progress$|status of 404/.test(problems[i])) problems.splice(i, 1)
})
