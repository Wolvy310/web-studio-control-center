import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import worker from '../src/index.js';
import { recordCron } from '../src/installation.js';
import { decideHubChange, maintenanceChecks, readHubMaintenance, runHubRelease, runWeeklyHubAudit, stageHubChange } from '../src/hub-maintenance.js';
import { revenueVersion } from '../src/revenue.js';
import { env } from './adapter.js';

const root = new URL('../migrations/', import.meta.url);
const at = Date.UTC(2026, 11, 7, 7, 0, 0);
const minute = 60_000;
const base = 'a'.repeat(40);
const candidate = 'b'.repeat(40);
const nextVersion = revenueVersion.replace(/\d+$/, segment => String(Number(segment) + 1));
const next = { commit: candidate, version: nextVersion };
const tests = maintenanceChecks.map(id => ({ id, detail: 'Scénario de recette et résultat local vérifiés.', sha256: 'c'.repeat(64) }));

function database() {
  const instance = env();
  for (const migration of readdirSync(root).sort().slice(2)) {
    instance.sqlite.exec(readFileSync(new URL(migration, root), 'utf8'));
  }
  instance.HUB_RELEASE_GITHUB_TOKEN = 'fixture-' + 'd'.repeat(40);
  return instance;
}

function mockGit() {
  const repo = { head: base, parent: base, writes: [], reads: [], fail: null };
  const asRef = () => ({ ref: 'refs/heads/main', object: { type: 'commit', sha: repo.head } });
  repo.fetcher = async (url, options) => {
    assert.equal(new URL(url).origin, 'https://api.github.com');
    assert.equal(options.redirect, 'error');
    if (options.method === 'PATCH') {
      assert.equal(options.headers.Authorization, 'Bearer fixture-' + 'd'.repeat(40));
      const config = JSON.parse(options.body);
      repo.writes.push(config);
      if (repo.fail === 'permanent') return new Response(null, { status: 422 });
      repo.head = config.sha;
      if (repo.fail === 'response') throw new Error('Perte locale de la réponse');
      return Response.json(asRef());
    }
    assert.equal(options.headers.Authorization, undefined);
    repo.reads.push(url);
    return Response.json(url.endsWith('/git/ref/heads/main') ? asRef() : { sha: candidate, parents: [{ sha: repo.parent }] });
  };
  return repo;
}

async function fixture() {
  const instance = database();
  const repo = mockGit();
  const options = { commit: base, fetcher: repo.fetcher, at };
  await recordCron(instance.DB, at, 'contrôlé');
  const { id: audit } = await runWeeklyHubAudit(instance, at, options);
  const input = { audit, base, candidate, version: nextVersion, summary: 'Renforcer le contrôle des versions.', checks: tests };
  return { instance, repo, input, options };
}

test('la maintenance effectue un audit hebdomadaire daté et sans écriture sur le dépôt', async () => {
  const { instance, repo, input, options } = await fixture();
  const repeat = await runWeeklyHubAudit(instance, at + minute, options);
  assert.deepEqual(repeat, { id: input.audit, reused: true });
  const { audits, changes, deployment } = await readHubMaintenance(instance, options);
  assert.equal(audits.length, 1);
  assert.equal(audits[0].checks.filter(check => check.status === 'verified').length, 5);
  assert.equal(audits[0].commit, base);
  assert.deepEqual(changes, []);
  assert.equal(deployment.ready, true);
  assert.equal(repo.reads.length, 1);
  assert.deepEqual(repo.writes, []);
  const later = await runWeeklyHubAudit(instance, at + 7 * 24 * 60 * minute, options);
  assert.notEqual(later.id, repeat.id);
  assert.equal((await readHubMaintenance(instance, options)).audits[0].checks.find(check => check.id === 'cron').status, 'blocked');
});

test('un dossier candidat doit relier le commit parent, l’audit et les preuves exactes', async () => {
  const { instance, repo, input, options } = await fixture();
  await assert.rejects(stageHubChange(instance.DB, { ...input, checks: tests.slice(0, 3) }, options), { status: 400 });
  await assert.rejects(stageHubChange(instance.DB, { ...input, version: revenueVersion }, options), { status: 409 });
  repo.parent = '0'.repeat(40);
  await assert.rejects(stageHubChange(instance.DB, input, options), { status: 409 });
  repo.parent = base;
  const proposal = await stageHubChange(instance.DB, input, options);
  assert.equal(proposal.status, 'pending');
  assert.equal((await stageHubChange(instance.DB, input, options)).id, proposal.id);
  await assert.rejects(stageHubChange(instance.DB, { ...input, summary: 'Dossier différent.' }, options), { status: 409 });
  await runHubRelease(instance, at, options);
  assert.deepEqual(repo.writes, []);
});

test('un accord exact lance un seul déploiement et la version servie confirme son résultat', async () => {
  const { instance, repo, input, options } = await fixture();
  const { id } = await stageHubChange(instance.DB, input, options);
  const request = { id, commit: candidate, decision: 'approve', confirm: true };
  await assert.rejects(decideHubChange(instance, { ...request, commit: base }, options), { status: 409 });
  await assert.rejects(decideHubChange(instance, { ...request, confirm: false }, options), { status: 400 });
  await assert.rejects(decideHubChange({ DB: instance.DB }, request, options), { status: 409 });
  assert.equal((await decideHubChange(instance, request, options)).status, 'approved');
  await Promise.all([runHubRelease(instance, at, options), runHubRelease(instance, at, options)]);
  assert.deepEqual(repo.writes, [{ sha: candidate, force: false }]);
  assert.equal((await readHubMaintenance(instance, options)).changes[0].status, 'deploying');
  await runHubRelease(instance, at + minute, { ...options, commit: candidate, version: revenueVersion });
  assert.equal((await readHubMaintenance(instance, options)).changes[0].status, 'deploying');
  await runHubRelease(instance, at + 2 * minute, { ...options, ...next });
  assert.equal((await readHubMaintenance(instance, options)).changes[0].status, 'applied');
  assert.equal((await decideHubChange(instance, request, options)).status, 'applied');
  assert.equal(repo.writes.length, 1);
});

test('un accord retiré ou une branche déplacée ne déclenche aucun déploiement', async () => {
  for (const cancel of [true, false]) {
    const { instance, repo, input, options } = await fixture();
    const { id } = await stageHubChange(instance.DB, input, options);
    const request = { id, commit: candidate, decision: 'approve', confirm: true };
    await decideHubChange(instance, request, options);
    if (cancel) await decideHubChange(instance, { ...request, decision: 'reject' }, options);
    else repo.head = '0'.repeat(40);
    await runHubRelease(instance, at, options);
    assert.equal((await readHubMaintenance(instance, options)).changes[0].status, cancel ? 'rejected' : 'stale');
    assert.deepEqual(repo.writes, []);
  }
});

test('un refus GitHub reste visible et une réponse perdue se résout par relecture', async () => {
  for (const failure of ['permanent', 'response']) {
    const { instance, repo, input, options } = await fixture();
    const { id } = await stageHubChange(instance.DB, input, options);
    await decideHubChange(instance, { id, commit: candidate, decision: 'approve', confirm: true }, options);
    repo.fail = failure;
    await runHubRelease(instance, at, options);
    await runHubRelease(instance, at + 15 * minute, options);
    assert.equal((await readHubMaintenance(instance, options)).changes[0].status, failure === 'permanent' ? 'blocked' : 'deploying');
    assert.equal(repo.writes.length, 1);
    if (failure === 'response') {
      await runHubRelease(instance, at + 110 * minute, options);
      assert.equal((await readHubMaintenance(instance, options)).changes[0].status, 'blocked');
      await runHubRelease(instance, at + 111 * minute, { ...options, ...next });
      assert.equal((await readHubMaintenance(instance, options)).changes[0].status, 'applied');
    }
  }
});

test('les décisions de maintenance passent par la clé du propriétaire et l’origine exacte', async () => {
  const { instance, input, options } = await fixture();
  const { id } = await stageHubChange(instance.DB, input, options);
  const origin = 'https://test.example';
  const headers = { 'Content-Type': 'application/json' };
  const url = origin + '/api/hub/maintenance/decision';
  const body = JSON.stringify({ id, commit: candidate, decision: 'reject', confirm: true });
  assert.equal((await worker.fetch(new Request(url, { method: 'POST', headers, body }), instance)).status, 401);
  headers.Authorization = 'Bearer ' + instance.ADMIN_TOKEN;
  assert.equal((await worker.fetch(new Request(url, { method: 'POST', headers: { ...headers, Origin: 'https://foreign.example' }, body }), instance)).status, 403);
  assert.equal((await worker.fetch(new Request(url, { method: 'POST', headers: { ...headers, Origin: origin }, body }), instance)).status, 202);
  assert.equal((await readHubMaintenance(instance, options)).changes[0].status, 'rejected');
});
