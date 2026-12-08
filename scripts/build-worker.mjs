import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const checkout = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
const head = checkout.status === 0 ? checkout.stdout.trim() : null;
const dirty = head !== null && spawnSync('git', ['diff', '--quiet', 'HEAD', '--']).status !== 0;
const ciCommit = process.env.WORKERS_CI_COMMIT_SHA;
if (ciCommit !== undefined && (!/^[a-f0-9]{40}$/.test(ciCommit) || ciCommit !== head || dirty)) {
  throw new Error('Le commit du build ne correspond pas au code Git local.');
}

const output = new URL('../.wrangler/control-center/', import.meta.url);
mkdirSync(output, { recursive: true });
const commit = dirty ? null : head;
const entry = [
  "import worker from '../../src/index.js';",
  "import { stampBuildCommit } from '../../src/hub-maintenance.js';",
  'stampBuildCommit(' + JSON.stringify(commit) + ');',
  'export default worker;',
].join('\n');
writeFileSync(new URL('index.js', output), entry + '\n');
