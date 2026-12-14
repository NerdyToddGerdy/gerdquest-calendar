// Deployment settings shared by every stack. Nothing here reads an AWS account:
// `cdk synth` works offline, and stacks are environment-agnostic unless
// CDK_DEFAULT_ACCOUNT / CDK_DEFAULT_REGION are set at deploy time.

export type Stage = 'dev' | 'prod';

export interface Config {
  stage: Stage;
  /** Resource name prefix, e.g. `gerdquest-dev`. */
  prefix: string;
  /** Browser origins allowed to call the APIs (CORS) and to receive sign-in redirects. */
  webOrigins: string[];
  /** Where Cognito sends players back after sign-in / sign-out. */
  callbackUrls: string[];
  logoutUrls: string[];
  /** Globally unique Cognito managed-login domain prefix. */
  authDomainPrefix: string;
  /** Monthly budget ceiling in USD; alerts at 10 %, 50 % and 100 % ($1 / $5 / $10). */
  budgetUsd: number;
  /** Who gets budget alerts. Defaults to the public contact address (issue #22). */
  budgetEmail: string;
  /** Google sign-in is optional. Off until a client id is supplied (see README). */
  googleClientId?: string;
  /** GitHub repository whose `<stage>` environment may deploy this stage (OIDC, no stored keys). */
  githubRepo: string;
  /**
   * How GitHub names that repository in its OIDC `sub` claim. This repo uses
   * immutable subjects: `owner@ownerId/repo@repoId`, so a renamed or
   * re-created repository with the same name can't deploy. Check it with
   * `gh api repos/<owner>/<repo>/actions/oidc/customization/sub`.
   */
  githubSubjectRepo: string;
  /**
   * The account's GitHub OIDC provider, if something else already made one
   * (an account has at most one per URL). Unset: the deploy stack creates it.
   */
  githubOidcProviderArn?: string;
  /**
   * Dev and prod share one AWS account (the owner's main account; see README).
   * Then the account-wide pieces belong to dev: its budget already watches the
   * whole account, and its deploy stack made the account's one GitHub OIDC
   * provider. Prod creates neither. Set `-c sharedAccount=false` for an account of its own.
   */
  sharedAccount: boolean;
  /** This stage creates the account's budget alert. */
  ownsBudget: boolean;
  /** This stage creates the account's GitHub OIDC provider (unless an ARN is given). */
  ownsOidcProvider: boolean;
  /**
   * The site's own address (ADR 0008): the static site on CloudFront at
   * `domain`, with its certificate and record in the owner's existing zone.
   * Prod: calendar.nerdygerdy.net; dev: dev.calendar.nerdygerdy.net.
   */
  site: SiteConfig;
}

export interface SiteConfig {
  /** e.g. calendar.nerdygerdy.net */
  domain: string;
  /** The Route 53 hosted zone the record and certificate check go in (not managed here). */
  zoneId: string;
  zoneName: string;
  /** The GitHub environment whose jobs may upload the site (prod: main only; dev: dev only). */
  deployEnvironment: string;
  /** Keep it out of search engines (the dev site). */
  noindex: boolean;
}

/**
 * The site's address per stage (ADR 0008): its own origin, so its saves and
 * tokens are its own. Both live in the owner's nerdygerdy.net zone.
 */
const ZONE = { zoneId: 'Z2FRBE45DCA9U9', zoneName: 'nerdygerdy.net' };
const SITES: Record<Stage, SiteConfig> = {
  prod: { ...ZONE, domain: 'calendar.nerdygerdy.net', deployEnvironment: 'github-pages', noindex: false },
  dev: { ...ZONE, domain: 'dev.calendar.nerdygerdy.net', deployEnvironment: 'dev', noindex: true },
};
/**
 * The old GitHub Pages address. It stays a valid origin while players move
 * (it shows a "moved" notice that carries their saves over), then goes.
 */
const OLD_ORIGIN = 'https://nerdytoddgerdy.github.io';
const OLD_BASE = `${OLD_ORIGIN}/gerdquest-calendar/`;
const DEV_ORIGIN = 'http://localhost:5173';
/** Where sign-in may return: the game and the campaign studio's own page (ADR 0007). */
const returnPages = (base: string) => [`${base}play/`, `${base}create/`];

export function loadConfig(context: (key: string) => unknown): Config {
  const stage = (context('stage') ?? 'dev') as string;
  if (stage !== 'dev' && stage !== 'prod') throw new Error(`stage must be dev or prod, got "${stage}"`);
  const prefix = `gerdquest-${stage}`;
  const local = stage === 'dev' ? [DEV_ORIGIN] : [];
  const site = SITES[stage];
  const siteOrigin = `https://${site.domain}`;
  const str = (key: string) => {
    const v = context(key);
    return typeof v === 'string' && v.length > 0 ? v : undefined;
  };
  const sharedAccount = str('sharedAccount') !== 'false';
  return {
    stage,
    prefix,
    webOrigins: [siteOrigin, OLD_ORIGIN, ...local],
    callbackUrls: [...returnPages(`${siteOrigin}/`), ...returnPages(OLD_BASE), ...local.flatMap((o) => returnPages(`${o}/`))],
    logoutUrls: [...returnPages(`${siteOrigin}/`), ...returnPages(OLD_BASE), ...local.flatMap((o) => returnPages(`${o}/`))],
    authDomainPrefix: str('authDomainPrefix') ?? prefix,
    budgetUsd: 10,
    budgetEmail: str('budgetEmail') ?? 'gerdquestcalendar@gmail.com',
    googleClientId: str('googleClientId'),
    githubRepo: str('githubRepo') ?? 'NerdyToddGerdy/gerdquest-calendar',
    githubSubjectRepo: str('githubSubjectRepo') ?? 'NerdyToddGerdy@20600559/gerdquest-calendar@1468843679',
    githubOidcProviderArn: str('githubOidcProviderArn'),
    sharedAccount,
    ownsBudget: !sharedAccount || stage === 'dev',
    ownsOidcProvider: !sharedAccount || stage === 'dev',
    site,
  };
}
