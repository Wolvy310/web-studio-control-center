import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import worker from '../src/index.js';
import { revenueVersion } from '../src/revenue.js';
import { env } from './adapter.js';

const origin = 'https://control-center.test';
const navigation = { 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' };
const html = '<!doctype html><html lang="fr"><head><title>Atelier fictif</title>' +
  '<meta name="description" content="Programme de la recette locale."></head><body><main>' +
  '<h1>Atelier fictif</h1><p>Programme de la recette.</p></main></body></html>';
const files = [{ name: 'index.html', html }];

function fixture(t) {
  const instance = env();
  t.after(() => instance.sqlite.close());
  const folder = new URL('../migrations/', import.meta.url);
  const migrate = (range) => {
    for (const name of readdirSync(folder).sort().filter(file => range.test(file))) {
      instance.sqlite.exec(readFileSync(new URL(name, folder), 'utf8'));
    }
  };
  migrate(/^000[3-5]_/);
  const request = (path, body, key = instance.ADMIN_TOKEN, headers = {}, ctx) => worker.fetch(new Request(origin + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { ...(key ? { Authorization: 'Bearer ' + key } : {}), ...headers,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  }), instance, ctx);
  async function api(path, body, status = 200) {
    const response = await request(path, body);
    const result = await response.json();
    assert.equal(response.status, status, JSON.stringify(result));
    return result;
  }
  async function studio(key, name, args) {
    const response = await request('/mcp', { jsonrpc: '2.0', method: 'tools/call', id: 1,
      params: { name, arguments: args } }, key);
    if (response.status !== 200) return { status: response.status };
    const { result } = await response.json();
    return JSON.parse(result.content[0].text);
  }
  return { ...instance, request, api, studio, migrate };
}

async function sitePublished(f) {
  await f.api('/api/sites', { id: 'atelier', name: 'Atelier fictif' }, 201);
  const { id } = await f.api('/api/import', { site: 'atelier', files }, 201);
  await f.api('/api/owner-review', { id, note: 'Vérification favorable sur recette.', confirm: true });
  await f.api('/api/publish', { id, generation: 0, confirm: true });
  const revision = await f.api('/api/revision?id=' + id);
  return { id, hash: revision.hash };
}

test('hub Worker : conservation du site publié, collecte sur activation et données derrière le compte propriétaire', async t => {
  const f = fixture(t);
  const { id } = await sitePublished(f);
  const old = await f.request('/s/atelier/', undefined, '', navigation);
  assert.equal(old.status, 200);
  assert.equal(await old.text(), html);
  assert.equal((await f.request('/api/hub?site=atelier')).status, 503);

  f.migrate(/^000[67]_/);
  const blank = await f.api('/api/hub?site=atelier');
  assert.equal(blank.content.revision.id, id);
  assert.equal(blank.audience.enabled, false);
  assert.equal(blank.audience.todayViews, null);
  assert.equal((await f.request('/api/hub?site=atelier', undefined, '')).status, 401);
  assert.equal((await f.request('/api/audience/config', { site: 'atelier', enabled: true }, '')).status, 401);

  await f.api('/api/audience/config', { site: 'atelier', enabled: true });
  const jobs = [];
  const ctx = { waitUntil: (work) => jobs.push(work) };
  assert.equal((await f.request('/s/atelier/', undefined, '', navigation, ctx)).status, 200);
  assert.equal((await f.request('/s/atelier/absente.html', undefined, '', navigation, ctx)).status, 404);
  assert.equal((await f.request('/s/atelier/', undefined, '', { ...navigation, 'Sec-GPC': '1' }, ctx)).status, 200);
  await Promise.all(jobs);
  const live = await f.api('/api/hub?site=atelier&days=7');
  assert.equal(live.audience.todayViews, 1);
  assert.equal(live.audience.views, null);
  const list = await f.api('/api/hub?days=7');
  assert.equal(list.sites.find(site => site.id === 'atelier').todayViews, 1);
  assert.equal((await f.request('/api/hub?site=atelier&days=99')).status, 400);
});

test('hub Studio : les audits privés restent attachés à la bonne version et peuvent être suivis', async t => {
  const f = fixture(t);
  const revision = await sitePublished(f);
  f.migrate(/^000[67]_/);
  const { key } = await f.api('/api/studio-link', { confirm: true, action: 'rotate' });
  const status = await f.studio(key, 'studio_status', {});
  assert.equal(status.version, revenueVersion);
  assert.equal(status.hub.auditTool, 'studio_record_audit');
  const input = { site: 'atelier', revision: revision.id, sha256: revision.hash,
    summary: 'Audit fictif sur les actions principales du site.',
    findings: [{ priority: 'medium', area: 'Parcours', title: 'Rendre le chemin visible',
      evidence: 'La page d’accueil affiche un seul paragraphe de recette.', action: 'Préparer un brouillon avec un accès au programme.' }] };
  assert.equal((await f.studio('', 'studio_record_audit', input)).status, 401);
  assert.equal((await f.studio(key, 'studio_record_audit', { ...input, sha256: '0'.repeat(64) })).status, 409);
  const saved = await f.studio(key, 'studio_record_audit', input);
  assert.equal(saved.reused, false);
  const twice = await f.studio(key, 'studio_record_audit', input);
  assert.equal(twice.id, saved.id);
  assert.equal(twice.reused, true);
  const project = await f.studio(key, 'studio_project', { site: 'atelier' });
  assert.equal(project.revisions.length, 1);
  assert.equal(project.site.active, revision.id);
  assert.equal(project.hub.audits[0].revision, revision.id);
  const suggestion = project.hub.recommendations.find(item => item.origin === 'studio');
  assert.equal(suggestion.status, 'open');
  await f.api('/api/hub/action', { site: 'atelier', id: suggestion.id, status: 'planned' });
  const hub = await f.studio(key, 'studio_hub', { site: 'atelier', days: 7 });
  assert.equal(hub.recommendations.find(item => item.id === suggestion.id).status, 'planned');
  const publicPage = await f.request('/s/atelier/', undefined, '');
  assert.equal(await publicPage.text(), html);
});

test('hub Worker : rapprochement des montants et des vues sur la même période sans mélanger les sources', async t => {
  const f = fixture(t);
  await sitePublished(f);
  f.migrate(/^000[67]_/);
  const date = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  await f.api('/api/audience/import', { site: 'atelier', rows: [{ date, page: 'index.html', channel: 'search', device: 'mobile', views: 100 }] }, 201);
  await f.api('/api/revenue/config', { site: 'atelier', scope: 'personal', operator: 'Atelier de recette',
    channel: 'csv', checkout: '', autoDrafts: false });
  const entries = [['v1','payment',9000], ['r1','refund',1000], ['f1','fee',500], ['c1','cost',2500]]
    .map(([reference,kind,amount]) => ({ reference, date, kind, amount, recurring: null }));
  await f.api('/api/revenue/import', { site: 'atelier', entries }, 201);
  const hub = await f.api('/api/hub?site=atelier&days=7&audience=import&revenue=csv');
  assert.equal(hub.audience.views, 100);
  assert.equal(hub.revenue.gross, 9000);
  assert.equal(hub.revenue.net, 8000);
  assert.equal(hub.revenue.balance, 5000);
  const otherSource = await f.api('/api/hub?site=atelier&days=7&audience=native&revenue=stripe');
  assert.equal(otherSource.audience.views, null);
  assert.equal(otherSource.revenue.entries, 0);
});
