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
}

const SITE_ORIGIN = 'https://nerdytoddgerdy.github.io';
const SITE_PLAY = `${SITE_ORIGIN}/gerdquest-calendar/play/`;
/** The campaign studio's own page (ADR 0007): creators sign in there too. */
const SITE_CREATE = `${SITE_ORIGIN}/gerdquest-calendar/create/`;
const DEV_ORIGIN = 'http://localhost:5173';

export function loadConfig(context: (key: string) => unknown): Config {
  const stage = (context('stage') ?? 'dev') as string;
  if (stage !== 'dev' && stage !== 'prod') throw new Error(`stage must be dev or prod, got "${stage}"`);
  const prefix = `gerdquest-${stage}`;
  const local = stage === 'dev' ? [DEV_ORIGIN] : [];
  const str = (key: string) => {
    const v = context(key);
    return typeof v === 'string' && v.length > 0 ? v : undefined;
  };
  const sharedAccount = str('sharedAccount') !== 'false';
  return {
    stage,
    prefix,
    webOrigins: [SITE_ORIGIN, ...local],
    callbackUrls: [SITE_PLAY, SITE_CREATE, ...local.flatMap((o) => [`${o}/play/`, `${o}/create/`])],
    logoutUrls: [SITE_PLAY, SITE_CREATE, ...local.flatMap((o) => [`${o}/play/`, `${o}/create/`])],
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
  };
}
