import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const checkout = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
const head = checkout.status === 0 ? checkout.stdout.trim() : null;
const ciCommit = process.env.WORKERS_CI_COMMIT_SHA;
const dirty = head && spawnSync('git', ['diff', '--quiet', 'HEAD', '--']).status !== 0;
const dryRun = process.argv.includes('--dry-run');
const commit = dryRun && dirty ? null : ciCommit ?? head;
if ((ciCommit !== undefined && (!/^[a-f0-9]{40}$/.test(ciCommit) || ciCommit !== head)) || (dirty && !dryRun)) {
  throw new Error('Le commit du build ne correspond pas au code Git local.');
}

const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url));
const args = [wrangler, 'deploy'];
if (commit) args.push('--define', 'CONTROL_CENTER_BUILD_SHA:' + JSON.stringify(commit));
const result = spawnSync(process.execPath, [...args, ...process.argv.slice(2)], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
