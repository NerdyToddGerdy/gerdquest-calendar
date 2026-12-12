// Owner's tool (#3, step 2): publish a campaign pack to the private bucket.
//
//   aws sso login --profile gerdquest-dev
//   npm run pack:upload -- <pack.json> [--free] [--stage dev|prod]
//
// 1. Checks the pack exactly as the app would (the same code as `pack:check`).
// 2. If the campaign is already published, checks the update keeps every page
//    in place, so players' saved runs keep working.
// 3. Writes it to packs/<id>/<version>.json in the private bucket, then points
//    the catalog at that version. Players get pages only through the commerce
//    API, by date; the file itself is never public.
//
// A paid pack never goes in the repo or the public site: keep the JSON outside
// this repository and pass its path here. (Studio drafts: npm run studio:publish.)
import { readFile } from 'node:fs/promises';
import { awsTarget, cli, die } from './cli.js';
import { checkWholePack, publishPack } from './publish-pack.js';

const { opt, flag, rest } = cli();
const free = flag('free');
const target = awsTarget(opt);
const [file, ...extra] = rest();
if (!file || extra.length || !target) die('Usage: npm run pack:upload -- <pack.json> [--free] [--stage dev|prod] [--profile <aws profile>]', 2);

const c = await checkWholePack(JSON.parse(await readFile(file, 'utf8')));
await publishPack(c, target, free);
