// Shared plumbing for the owner's scripts (pack:upload, pack:grant, analytics):
// argument parsing, the stage/profile/region they act on, and SSM lookups.
// Each script runs with the owner's own AWS sign-in (aws sso login).
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import type { Stage } from '../lib/shared/config.js';

/** Reads `--name value` options and `--flag`s off the command line; what's left are the positional args. */
export function cli(args = process.argv.slice(2)) {
  const argv = [...args];
  function opt(name: string): string | undefined;
  function opt(name: string, fallback: string): string;
  function opt(name: string, fallback?: string) {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? (argv.splice(i, 2)[1] ?? fallback) : fallback;
  }
  const flag = (name: string) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv.splice(i, 1).length > 0 : false;
  };
  return { opt, flag, rest: () => argv };
}

/** Prints a message and exits: 2 for a usage error, 1 otherwise. */
export function die(message: string, code = 1): never {
  console.error(message);
  process.exit(code);
}

export interface AwsTarget {
  stage: Stage;
  profile: string;
  region: string;
}

/** `--stage dev|prod` (default dev) and `--profile` (default $AWS_PROFILE or gerdquest-dev); null for an unknown stage. */
export function awsTarget(opt: ReturnType<typeof cli>['opt']): AwsTarget | null {
  const stage = opt('stage', 'dev');
  if (stage !== 'dev' && stage !== 'prod') return null;
  return { stage, profile: opt('profile', process.env.AWS_PROFILE ?? 'gerdquest-dev'), region: process.env.AWS_REGION ?? 'us-east-1' };
}

/** Reads SSM parameters (the services' published contracts) as the owner. */
export function ssmReader({ region, profile }: AwsTarget) {
  const ssm = new SSMClient({ region, profile });
  return async (name: string) => (await ssm.send(new GetParameterCommand({ Name: name }))).Parameter!.Value!;
}
