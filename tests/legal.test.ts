// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// The privacy page must cover what ADR 0004 ("Privacy page (blocking for #2)")
// lists before any account feature ships, and the terms must cover accounts.
const text = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

describe('privacy page', () => {
  const p = text('privacy.html')

  it.each([
    ['what an account stores', /your email address/],
    ['that accounts are optional', /Accounts are optional/],
    ['where data lives', /US East \(N\. Virginia\)/],
    ['who processes it', /Amazon Cognito.*Amazon DynamoDB/],
    // Google sign-in is live (#120): what Google shares and what is kept.
    ['what Google sign-in shares and keeps', /If you sign in with Google, Google tells us your email address.*keeps Google's ID.*do not keep your Google name, photo or contacts/],
    ['sign-in cookies and tokens', /strictly necessary.*local storage/],
    ['deletion and backup expiry', /delete your account yourself.*within 35 days/],
    ['that hero choices are counted anonymously', /A hero chosen.*which campaign, which hero.*never the notes/],
    ['that ratings are counted anonymously, with no written review', /A campaign rated.*how many stars \(1 to 5\).*no written review/],
    ['what the feedback form stores, the email only if included', /Feedback and star ratings.*your message.*only if you tick.*Include my email.*OK to reach out/],
    ['that feedback is never shared and is deleted after 90 days', /Your feedback and email are never shared with anyone else.*deleted automatically 90 days after.*not kept in any backup/],
    ['that anonymous feedback stores no IP', /Without an email, feedback is anonymous.*does not store your IP address/],
    ['only service emails', /No newsletters and no marketing/],
    // The site's own address (ADR 0008), and carrying campaigns over from the old one.
    ['who serves the site, with no request logs kept', /calendar\.nerdygerdy\.net, served by Amazon CloudFront.*not turned on request logging/],
    ['that the old address is still GitHub Pages', /old address \(nerdytoddgerdy\.github\.io\/gerdquest-calendar\) is hosted on GitHub Pages/],
    ['that carried campaigns travel in the link, never through a server', /after the &ldquo;#&rdquo; sign|after the “#” sign|Browsers never send that part of a link to any server/],
    // The campaign studio (ADR 0007): what is kept for creators, and that pictures are public by address.
    ['what the studio keeps for invited creators', /Making campaigns \(invited creators\).*creators group by hand.*the campaign itself.*which account it belongs to/],
    ['that uploaded pictures are public by address and not deleted with drafts', /can be seen by anyone who has its web address as soon as it is uploaded.*not deleted when a draft is/],
    ['that drafts go with the account', /any campaign drafts you wrote in the studio/],
    ['a minimum age for accounts', /at least 13/],
    ['your rights, where the data is, and who to complain to', /show you the data we hold.*correct it.*delete it.*stored outside your country.*privacy authority where you live/],
    ['how to ask about your data', /see, export or delete your data/],
  ])('covers %s', (_, re) => expect(p).toMatch(re))

  it('makes no promise that no longer holds once accounts exist', () => {
    expect(p).not.toMatch(/has no accounts|no server of its own/)
  })

  it('claims no more than is true: play is counted anonymously, and the landing page makes no promise about where saves are', () => {
    expect(p).not.toMatch(/we collect nothing\./)
    const landing = text('index.html')
    expect(landing).not.toMatch(/Nothing is uploaded|Every campaign is a year/)
  })

  it('no longer says Google sign-in is coming, now that it is live', () => {
    expect(p).not.toMatch(/Google is not offered yet|If it is added/)
  })

  it('no longer says accounts are coming, now that they are live', () => {
    expect(p).not.toMatch(/not available yet|once they are available|when they arrive/i)
  })
})

describe('terms page', () => {
  const t = text('terms.html')

  it('covers accounts: age, one per person, the password, deletion and closing abusive accounts', () => {
    for (const re of [/at least 13/, /One account per person/, /keep your password to yourself/, /delete your account at any time/, /suspend or close an account/]) expect(t).toMatch(re)
  })

  it('says nothing is sold or refunded yet, how to report copied work, and that some pictures are made with AI', () => {
    for (const re of [/Nothing in GerdQuest Calendar is for sale today/, /uses your work without permission/, /pictures made with AI tools/]) expect(t).toMatch(re)
  })

  it('and the privacy page are linked wherever an account can be made', () => {
    for (const f of ['src/ui/TokenMenu.tsx', 'src/create/Studio.tsx']) {
      const code = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')
      for (const re of [/terms\.html/, /privacy\.html/, /13 or older/]) expect(code, f).toMatch(re)
    }
  })

  it('no longer says accounts are coming', () => expect(t).not.toMatch(/not available yet/))

  it('sets the creator terms: own work only, a licence to publish, payment only by agreement, nothing sold inside, public pictures', () => {
    for (const re of [/open by invitation only/, /Only your own work/, /even with the names changed/, /non-exclusive, royalty-free licence/, /agreed with you in writing first/, /A campaign may not sell anything/, /Pictures are public once uploaded/]) expect(t).toMatch(re)
  })

  it('carries the same date as the privacy page', () => {
    const date = (s: string) => /Version [\d.]+, (\d+ \w+ \d{4})/.exec(s)?.[1]
    expect(date(t)).toBeTruthy()
    expect(date(t)).toBe(date(text('privacy.html')))
  })
})
