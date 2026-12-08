import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { env } from './adapter.js';
import worker from '../src/index.js';

const origin = 'https://control.test';
const pages = [{ name: 'index.html', html: '<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Démo</title><meta name="description" content="Un exemple de site"></head><body><main><h1>Démo</h1><p>Une page de test.</p></main></body></html>' }];
const finding = {
  priority: 'medium', area: 'Contenu', title: 'Préciser le service',
  evidence: 'La page présente un exemple de service.', action: 'Compléter le paragraphe.',
};

function fixture() {
  const instance = env();
  const migrations = new URL('../migrations/', import.meta.url);
  for (const migration of readdirSync(migrations).sort().slice(2)) {
    instance.sqlite.exec(readFileSync(new URL(migration, migrations), 'utf8'));
  }
  return instance;
}

function call(instance, path, body, key = instance.ADMIN_TOKEN, headers = {}) {
  return worker.fetch(new Request(origin + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      ...(key ? { Authorization: 'Bearer ' + key } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), instance);
}

async function json(instance, path, body, status = 200, key) {
  const response = await call(instance, path, body, key);
  const result = await response.json();
  assert.equal(response.status, status, result.error);
  return result;
}

const detail = async (instance, id) => json(instance, '/api/site?id=' + id);
const target = site => ({
  site: site.id, instanceId: site.instanceId, generation: site.generation, confirm: true,
});
const archived = async (instance, site) => (await json(instance, '/api/sites/trash', target(site))).site;
const restored = async (instance, site) => (await json(instance, '/api/sites/restore', target(site))).site;
const deletion = site => ({ ...target(site), confirmName: site.name });

async function create(instance, id, name = id) {
  await json(instance, '/api/sites', { id, name }, 201);
  return (await detail(instance, id)).site;
}

async function draft(instance, site, title = 'Démo') {
  const files = pages.map(page => ({ ...page, html: page.html.replaceAll('Démo', title) }));
  const version = await json(instance, '/api/import', { site, files }, 201);
  return (await json(instance, '/api/revision?id=' + version.id));
}

async function publish(instance, site, revision) {
  await json(instance, '/api/owner-review', { id: revision.id, confirm: true, note: 'Pages relues et approuvées.' });
  await json(instance, '/api/publish', { id: revision.id, generation: site.generation, confirm: true });
  return (await detail(instance, site.id)).site;
}

function addAudit(instance, revision) {
  return json(instance, '/api/hub/audit', {
    site: revision.site, revision: revision.id, sha256: revision.hash,
    summary: 'Audit effectué sur la version présentée.', findings: [finding],
  }, 201);
}

async function studioTool(instance, key, name, args) {
  const response = await json(instance, '/mcp', {
    jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args },
  }, 200, key);
  return JSON.parse(response.result.content[0].text);
}

test('La corbeille isole le site, suspend ses connexions et le restaure en privé', async () => {
  const instance = fixture();
  const site = await create(instance, 'demo', 'La Démo');
  const first = await draft(instance, site.id);
  const active = await publish(instance, site, first);
  const second = await draft(instance, site.id, 'Une autre version');
  const invite = await json(instance, '/api/invite', { id: second.id });
  await addAudit(instance, first);
  await json(instance, '/api/audience/config', { site: site.id, enabled: true });
  const stripe = await json(instance, '/api/revenue/config', {
    site: site.id, channel: 'stripe', scope: 'business', operator: 'Atelier test',
    checkout: 'https://buy.stripe.com/abc123', stripeLink: 'plink_ABC456', autoDrafts: true,
    signature: 'whsec_' + 's'.repeat(30),
  });
  instance.sqlite.prepare("INSERT INTO stripe_connection_checks VALUES(?,'active',1,1)").run(site.id);
  const studio = await json(instance, '/api/studio-link', { confirm: true, action: 'rotate' });
  assert.equal((await studioTool(instance, studio.key, 'studio_status', {})).hub.trashAvailable, true);
  assert.equal((await call(instance, '/s/demo/', undefined, '')).status, 200);
  assert.equal((await call(instance, '/api/review', undefined, invite.token)).status, 200);
  assert.deepEqual((await studioTool(instance, studio.key, 'studio_growth_targets', {})).sites.map(x => x.id), [site.id]);

  const trashed = await archived(instance, active);
  assert.equal(trashed.active, null);
  assert.equal(trashed.instanceId, active.instanceId);
  assert.equal(trashed.generation, active.generation + 1);
  const list = await json(instance, '/api/sites/trash');
  assert.equal(list.sites[0].revisionCount, 2);
  assert.ok(list.sites[0].trashedAt > 0);
  assert.deepEqual((await json(instance, '/api/sites')).sites, []);
  assert.deepEqual((await json(instance, '/api/hub')).sites, []);
  assert.deepEqual((await json(instance, '/api/backup')).sites, []);
  assert.equal((await call(instance, '/s/demo/', undefined, '')).status, 404);
  assert.equal((await call(instance, '/api/review', undefined, invite.token)).status, 401);
  assert.equal((await call(instance, '/api/hub?site=demo')).status, 404);
  assert.equal((await call(instance, '/api/revision?id=' + first.id)).status, 404);
  assert.equal((await call(instance, '/api/hub/changes?site=demo')).status, 404);
  assert.equal((await call(instance, '/api/import', { site: site.id, files: pages })).status, 404);
  assert.equal((await call(instance, '/api/publish', { id: first.id, generation: trashed.generation, confirm: true })).status, 404);
  assert.equal((await call(instance, stripe.configured.endpoint, {}, '')).status, 404);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM stripe_connection_checks').get().n, 0);
  assert.deepEqual(await studioTool(instance, studio.key, 'studio_project', { site: site.id }), { site: null, revisions: [] });
  assert.equal((await studioTool(instance, studio.key, 'studio_revision', { site: site.id, revision: first.id })).status, 404);
  assert.deepEqual((await studioTool(instance, studio.key, 'studio_growth_targets', {})).sites, []);

  const backup = await json(instance, '/api/backup?site=demo');
  assert.equal(backup.sites.length, 1);
  assert.deepEqual(new Set(backup.revisions.map(revision => revision.id)), new Set([first.id, second.id]));
  assert.equal(backup.reviews.length, 1);
  assert.ok(!JSON.stringify(backup).includes(instance.ADMIN_TOKEN));
  assert.ok(!JSON.stringify(backup).includes(invite.token));

  await json(instance, '/api/sites/restore', target(active), 409);
  const privateSite = await restored(instance, trashed);
  assert.equal(privateSite.active, null);
  assert.equal(privateSite.trashedAt, null);
  assert.equal((await detail(instance, site.id)).revisions.length, 2);
  assert.equal((await call(instance, '/s/demo/', undefined, '')).status, 404);
  assert.equal((await call(instance, '/api/review', undefined, invite.token)).status, 401);
  assert.equal((await json(instance, '/api/revenue?site=demo')).configured.signatureStored, true);
  await json(instance, '/api/publish', { id: first.id, generation: privateSite.generation, confirm: true });
  assert.equal((await call(instance, '/s/demo/', undefined, '')).status, 200);
});

test('La corbeille rend un emplacement disponible et la restauration respecte la capacité', async () => {
  const instance = fixture();
  for (const id of ['un', 'deux', 'trois', 'quatre', 'cinq']) await create(instance, id);
  await json(instance, '/api/sites', { id: 'six', name: 'Six' }, 409);
  const trashed = await archived(instance, (await detail(instance, 'un')).site);
  await create(instance, 'six');
  const full = await json(instance, '/api/sites/restore', target(trashed), 409);
  assert.match(full.error, /emplacements/);
  assert.equal((await json(instance, '/api/sites')).sites.length, 5);
  await archived(instance, (await detail(instance, 'deux')).site);
  await restored(instance, trashed);
  assert.equal((await json(instance, '/api/sites')).sites.length, 5);
  assert.deepEqual((await json(instance, '/api/sites/trash')).sites.map(site => site.id), ['deux']);
});

test('La suppression définitive est ciblée, atomique et liée à cette incarnation du site', async () => {
  const instance = fixture();
  const site = await create(instance, 'ancien', 'Ancien site');
  const kept = await create(instance, 'conserve', 'Site conservé');
  const version = await draft(instance, site.id);
  const otherVersion = await draft(instance, kept.id);
  const audit = await addAudit(instance, version);
  await json(instance, '/api/policy', { site: site.id, autoRollback: true, confirm: true });
  await json(instance, '/api/revenue/config', {
    site: site.id, channel: 'csv', scope: 'business', operator: 'Recette test', checkout: '', autoDrafts: false,
  });
  await json(instance, '/api/revenue/import', {
    site: site.id, entries: [{ reference: 'essai', date: new Date().toISOString().slice(0, 10), kind: 'payment', amount: 100, recurring: false }],
  }, 201);
  await json(instance, '/api/audience/config', { site: site.id, enabled: true });
  await json(instance, '/api/audience/import', {
    site: site.id, rows: [{ date: new Date(Date.now() - 86400000).toISOString().slice(0, 10),
      page: 'index.html', channel: 'search', device: 'desktop', views: 12 }],
  }, 201);
  await json(instance, '/api/hub/action', { site: site.id, id: 'audit-' + audit.id + '-0', status: 'planned' });
  const sqlite = instance.sqlite;
  sqlite.prepare('INSERT INTO studio_draft_reviews(revision,report) VALUES(?,?)').run(version.id, '{}');
  sqlite.prepare('INSERT INTO retired_payment_settings(site,channel,auto_drafts,checked) VALUES(?,?,0,0)').run(site.id, 'helloasso');
  sqlite.prepare('INSERT INTO revenue_improvements(id,site,base,draft,created) VALUES(?,?,?,?,?)').run('example', site.id, version.id, version.id, 0);
  await json(instance, '/api/sites/delete', deletion(site), 409);
  const trashed = await archived(instance, site);
  await json(instance, '/api/sites/delete', { ...deletion(trashed), confirmName: 'Erreur' }, 400);
  await json(instance, '/api/sites/delete', { ...deletion(trashed), confirm: false }, 400);
  await json(instance, '/api/sites/delete', deletion(site), 409);
  assert.equal((await call(instance, '/api/sites/delete', deletion(trashed), '')).status, 401);
  assert.equal((await call(instance, '/api/sites/delete', deletion(trashed), undefined, { Origin: 'https://else.test' })).status, 403);

  sqlite.exec('CREATE TABLE deletion_blocker(site TEXT REFERENCES sites(id))');
  sqlite.prepare('INSERT INTO deletion_blocker VALUES(?)').run(site.id);
  await json(instance, '/api/sites/delete', deletion(trashed), 409);
  assert.equal((await json(instance, '/api/backup?site=ancien')).revisions[0].id, version.id);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM hub_audits WHERE site=?').get(site.id).n, 1);
  sqlite.exec('DROP TABLE deletion_blocker');
  assert.deepEqual(await json(instance, '/api/sites/delete', deletion(trashed)), { site: { id: site.id, name: site.name } });
  await json(instance, '/api/backup?site=ancien', undefined, 404);
  const tables = ['sites', 'revisions', 'events', 'maintenance_policy', 'revenue_settings',
    'retired_payment_settings', 'revenue_entries', 'revenue_improvements', 'audience_settings', 'audience_daily',
    'audience_daily_counters', 'hub_audits', 'hub_actions', 'site_changes'];
  for (const table of tables) {
    const column = table === 'sites' ? 'id' : 'site';
    assert.equal(sqlite.prepare('SELECT count(*) AS n FROM ' + table + ' WHERE ' + column + '=?').get(site.id).n, 0, table);
  }
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM studio_draft_reviews WHERE revision=?').get(version.id).n, 0);
  assert.equal((await detail(instance, kept.id)).revisions[0].id, otherVersion.id);

  const replacement = await archived(instance, await create(instance, site.id, site.name));
  assert.equal(replacement.generation, trashed.generation);
  assert.notEqual(replacement.instanceId, trashed.instanceId);
  await json(instance, '/api/sites/delete', deletion(trashed), 409);
  assert.equal((await json(instance, '/api/sites/trash')).sites[0].instanceId, replacement.instanceId);
});

test('Le portefeuille compte des constats enregistrés et des propositions encore actuelles', async () => {
  const instance = fixture();
  const original = await create(instance, 'tableau');
  const base = await draft(instance, original.id);
  const current = await publish(instance, original, base);
  const portfolio = async () => (await json(instance, '/api/hub')).sites[0];
  assert.equal((await portfolio()).openActions, 0);
  assert.equal((await portfolio()).pendingChanges, 0);
  const audit = await addAudit(instance, base);
  assert.equal((await portfolio()).openActions, 1);
  await json(instance, '/api/hub/action', { site: original.id, id: 'audit-' + audit.id + '-0', status: 'done' });
  assert.equal((await portfolio()).openActions, 0);
  const candidate = await draft(instance, original.id, 'Proposition actuelle');
  instance.sqlite.prepare('INSERT INTO studio_draft_reviews(revision,report) VALUES(?,?)').run(candidate.id, '{}');
  instance.sqlite.prepare(`INSERT INTO site_changes
    (id,site,audit,base,base_sha256,active_at_stage,generation,revision,sha256,summary,findings,requirements,created)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run('a'.repeat(64), original.id, audit.id, base.id, base.hash, base.id,
    current.generation, candidate.id, candidate.hash, 'Une décision en attente', '[0]', '[]', Date.now());
  assert.equal((await portfolio()).pendingChanges, 1);
  await draft(instance, original.id, 'Une nouvelle version plus récente');
  assert.equal((await portfolio()).pendingChanges, 0);
});
