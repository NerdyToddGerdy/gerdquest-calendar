import { Tags, type App, type Environment, type Stack } from 'aws-cdk-lib';
import { loadConfig } from './shared/config.js';
import { DeployStack } from './platform/deploy-stack.js';
import { PlatformStack } from './platform/platform-stack.js';
import { CommerceStack } from './services/commerce/commerce-stack.js';
import { AnalyticsStack } from './services/analytics/analytics-stack.js';
import { FeedbackStack } from './services/feedback/feedback-stack.js';
import { IdentityStack } from './services/identity/identity-stack.js';
import { SavesStack } from './services/saves/saves-stack.js';
import { SiteStack } from './services/site/site-stack.js';
import { StudioStack } from './services/studio/studio-stack.js';

/**
 * One stack per service plus a small platform stack, all for one stage.
 * Stacks share nothing through CloudFormation exports; dependencies below
 * only order the first deploy (SSM parameters must exist before they're read).
 */
export function buildStacks(app: App, env?: Environment): Stack[] {
  const config = loadConfig((k) => app.node.tryGetContext(k));
  const name = (svc: string) => `${config.prefix}-${svc}`;

  const platform = new PlatformStack(app, name('platform'), { env, config, description: 'GerdQuest: budget alarm and event bus' });
  const identity = new IdentityStack(app, name('identity'), { env, config, description: 'GerdQuest identity service: Cognito user pool and managed login' });
  const saves = new SavesStack(app, name('saves'), { env, config, description: 'GerdQuest saves service: cloud saves API and table' });
  const analytics = new AnalyticsStack(app, name('analytics'), { env, config, description: 'GerdQuest analytics service: anonymous daily counters, no identifiers' });

  const feedback = new FeedbackStack(app, name('feedback'), { env, config, description: 'GerdQuest feedback service: messages from the in-game form, kept 90 days' });

  const commerce = new CommerceStack(app, name('commerce'), { env, config, description: 'GerdQuest commerce service: private campaign packs released by date' });

  const studio = new StudioStack(app, name('studio'), { env, config, description: 'GerdQuest studio service: creators\' campaign drafts, page images and review' });

  const deploy = new DeployStack(app, name('deploy'), { env, config, description: 'GerdQuest: role GitHub Actions deploys with (OIDC, no stored keys)' });

  identity.addStackDependency(platform);
  identity.addStackDependency(deploy); // the Google secret role trusts the GitHub OIDC provider the deploy stack makes
  saves.addStackDependency(identity);
  analytics.addStackDependency(platform);
  feedback.addStackDependency(platform);
  commerce.addStackDependency(identity);
  studio.addStackDependency(identity);
  const stacks: Stack[] = [platform, identity, saves, analytics, feedback, commerce, studio, deploy];
  // The hosted site (ADR 0008): calendar.nerdygerdy.net, and dev.calendar.nerdygerdy.net for dev.
  const site = new SiteStack(app, name('site'), { env, config, description: `GerdQuest site: ${config.site.domain} on CloudFront` });
  site.addStackDependency(deploy); // its deploy role trusts the account's GitHub OIDC provider
  stacks.push(site);
  // Lets Cost Explorer split the shared account's spend into dev and prod (npm run costs),
  // once the tag is activated in Billing → Cost allocation tags.
  for (const s of stacks) Tags.of(s).add('stage', config.stage);
  return stacks;
}
