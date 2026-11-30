#!/usr/bin/env node
// Fails if anything that looks like a billable credential is in the given
// folders (default: the built site, dist/). Everything in dist/ is downloaded
// by every player, so a key there is public. CI runs this on every build;
// gitleaks covers the repository and its history separately.
//
//   node scripts/scan-secrets.mjs [dir ...]
//
// Matches are reported by file and rule only, never by value.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

export const RULES = [
  ['AWS access key ID', /\b(?:AKIA|ASIA|ABIA|ACCA)[0-9A-Z]{16}\b/],
  ['AWS secret access key', /aws_?secret_?access_?key["'\s:=]+[A-Za-z0-9/+=]{40}/i],
  ['Private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY/],
  ['Stripe secret or restricted key', /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,}/],
  ['Stripe webhook secret', /\bwhsec_[0-9A-Za-z]{20,}/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Google OAuth client secret', /\bGOCSPX-[0-9A-Za-z_-]{20,}/],
  ['GitHub token', /\b(?:ghp|gho|ghu|ghs|ghr)_[0-9A-Za-z]{36}\b|\bgithub_pat_[0-9A-Za-z_]{50,}/],
  ['Slack token', /\bxox[abprs]-[0-9A-Za-z-]{10,}/],
  ['Discord bot token', /\b[MN][A-Za-z\d]{23,25}\.[\w-]{6}\.[\w-]{27,38}\b/],
  ['OpenAI or Anthropic key', /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}/],
  ['Twilio or SendGrid key', /\bSK[0-9a-f]{32}\b|\bSG\.[\w-]{22}\.[\w-]{43}\b/],
  ['Generic secret assignment', /\b(?:client_?secret|api_?secret|secret_?key|private_?key)["']?\s*[:=]\s*["'][^"'\s]{16,}["']/i],
]

const TEXT = /\.(?:html?|js|mjs|cjs|css|json|map|txt|xml|svg|webmanifest|md)$/i

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* files(p)
    else if (TEXT.test(name)) yield p
  }
}

export function scan(dirs) {
  const found = []
  for (const dir of dirs) {
    for (const file of files(dir)) {
      const text = readFileSync(file, 'utf8')
      for (const [rule, re] of RULES) if (re.test(text)) found.push({ file: relative(process.cwd(), file), rule })
    }
  }
  return found
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dirs = process.argv.slice(2)
  const targets = dirs.length ? dirs : ['dist']
  const found = scan(targets)
  if (found.length) {
    for (const f of found) console.error(`✗ ${f.file}: looks like a ${f.rule}`)
    console.error(`\nSecret scan: ${found.length} possible credential(s) in ${targets.join(', ')}. Remove them; nothing billable may ship.`)
    process.exit(1)
  }
  console.log(`Secret scan: no credentials in ${targets.join(', ')}.`)
}
