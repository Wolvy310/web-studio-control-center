import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import worker from '../src/index.js';
import { checkoutDestination } from '../src/checkout.js';
import { audit, pack } from '../src/core.js';
import { growthHealth, growthTargets, receiveHelloAsso, runGrowth } from '../src/revenue.js';
import { env } from './adapter.js';

const site = 'club-test';
const checkout = 'https://www.helloasso.com/associations/club-test/adhesions/cotisation';
const signature = 'cle-de-signature-fictive-locale';
const baseline = '<!doctype html><html lang="fr"><head><title>Le club</title><meta name="description" content="Tennis"></head><body><main><h1>Le club</h1></main></body></html>';
const pages = (html = baseline) => [{ name: 'index.html', html }];
const date = (days = 2) => new Date(Date.now() - days * 86400000).toISOString();
const record = (reference, amount, kind = 'payment', recurring = null, days = 2) =>
  ({ reference, date: date(days).slice(0, 10), amount, kind, recurring });

async function request(instance, path, input, auth = true) {
  return worker.fetch(new Request('https://center.test' + path, {
    method: input === undefined ? 'GET' : 'POST',
    headers: {
      ...(auth ? { Authorization: 'Bearer ' + instance.ADMIN_TOKEN } : {}),
      ...(input === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: input === undefined ? undefined : JSON.stringify(input),
  }), instance);
}

async function setup(publish = false) {
  const instance = env();
  for (const migration of ['0003_studio.sql', '0004_revenue.sql']) {
    instance.sqlite.exec(readFileSync(new URL('../migrations/' + migration, import.meta.url), 'utf8'));
  }
  assert.equal((await request(instance, '/api/sites', { id: site, name: 'Club de test' })).status, 201);
  if (publish) {
    const imported = await request(instance, '/api/import', { site, files: pages() });
    const { id } = await imported.json();
    assert.equal((await request(instance, '/api/owner-review', { id, confirm: true, note: 'Revue de la version de référence.' })).status, 200);
    assert.equal((await request(instance, '/api/publish', { id, confirm: true, generation: 0 })).status, 200);
  }
  return instance;
}

const config = async (instance, input) => {
  const response = await request(instance, '/api/revenue/config', { site, checkout, autoDrafts: false, ...input });
  assert.equal(response.status, 200);
  return (await response.json()).configured;
};

function notification(overrides = {}) {
  return { eventType: 'Payment', data: {
    id: 123, amount: 2400, date: '2024-06-07T14:11:15.0825381+02:00', state: 'Authorized',
    order: { organizationSlug: site, formSlug: 'cotisation', formType: 'Membership' },
    payer: { email: 'personne@example.invalid' }, installmentNumber: 2, ...overrides,
  } };
}

function sendHook(instance, endpoint, payload, key = signature) {
  const body = JSON.stringify(payload);
  const digest = createHmac('sha256', key).update(body).digest('hex');
  return worker.fetch(new Request('https://center.test' + endpoint, { method: 'POST', body,
    headers: { 'x-ha-signature': digest, 'Content-Type': 'application/json' } }), instance);
}

test('Paiement externe autorisé uniquement sur les destinations et attributs prévus', () => {
  assert.equal(checkoutDestination(checkout)?.type, 'membership');
  assert.equal(checkoutDestination('https://buy.stripe.com/abc123')?.provider, 'stripe');
  for (const [markup, expected] of [
    [`<a href="${checkout}">Payer</a>`, true],
    [`<a href="${checkout}?redirect=https://x.invalid">Payer</a>`, false],
    [`<a href="${checkout.replace('.com/', '.com.invalid/')}">Payer</a>`, false],
    [`<a href="${checkout}" ping="${checkout}">Payer</a>`, false],
    [`<link rel="preload" href="${checkout}">`, false],
    [`<iframe src="${checkout}"></iframe>`, false],
    ['<a href="absente.html">Page manquante</a>', false],
  ]) assert.equal(audit(pack(pages(baseline.replace('</main>', markup + '</main>')))).ok, expected);
});

test('Journal privé CSV, périodes séparées, frais exacts et rejouabilité atomique', async () => {
  const instance = await setup();
  const path = '/api/revenue?site=' + site;
  assert.equal((await request(instance, path, undefined, false)).status, 401);
  assert.equal((await request(instance, path, undefined)).status, 200);
  const entries = [record('vente-1', 4200, 'payment', true), record('avoir-1', 800, 'refund'),
    record('frais-1', 140, 'fee'), record('cout-1', 660, 'cost'), record('vente-historique', 5000, 'payment', false, 35)];
  const load = (batch) => request(instance, '/api/revenue/import', { site, entries: batch });
  assert.deepEqual(await (await load(entries)).json(), { added: 5, submitted: 5 });
  assert.deepEqual(await (await load(entries)).json(), { added: 0, submitted: 5 });
  const failed = await load([record('autre-vente', 4200), { ...entries[0], amount: 4201 }]);
  assert.equal(failed.status, 409);
  assert.equal((await load([{ ...entries[0], date: '2026-02-31' }])).status, 400);
  const out = await (await request(instance, path)).json();
  assert.equal(out.live.gross, 4200);
  assert.equal(out.live.net, 3400);
  assert.equal(out.live.balance, 2600);
  assert.equal(out.live.recurringGross, 4200);
  assert.equal(out.previous.net, 5000);
  assert.equal((await (await request(instance, path + '&source=helloasso')).json()).live.entries, 0);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM revenue_entries').get().n, 5);
  assert.ok(instance.sqlite.prepare('SELECT reference FROM revenue_entries').all().every((row) => row.reference.length === 64));
});

test('HelloAsso partenaire : signature, filtre de formulaire et remboursement exact sans donnée payeur', async () => {
  const instance = await setup();
  const settings = await config(instance, { channel: 'helloasso', signature });
  assert.equal(settings.signatureStored, true);
  assert.ok(!JSON.stringify(settings).includes(signature));
  assert.ok(!instance.sqlite.prepare('SELECT sealed FROM revenue_settings').get().sealed.includes(signature));
  const { endpoint } = settings;
  assert.equal((await sendHook(instance, endpoint, notification(), 'cle-fausse')).status, 401);
  assert.equal((await sendHook(instance, endpoint, notification({ order: { organizationSlug: 'autre' } }))).status, 200);
  assert.equal((await sendHook(instance, endpoint, notification({ state: 'Pending' }))).status, 200);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM revenue_entries').get().n, 0);
  for (let i = 0; i < 2; i++) assert.equal((await sendHook(instance, endpoint, notification())).status, 200);
  const refund = notification({ state: 'Refunded', refundOperations: [
    { id: 43, amount: 1700, amountTip: 300, status: 'PROCESSED', meta: { updatedAt: '2024-06-08T14:11:15.0825381+02:00' } },
    { id: 44, amount: 300, status: 'PROCESSING' },
  ] });
  for (let i = 0; i < 2; i++) assert.equal((await sendHook(instance, endpoint, refund)).status, 200);
  const entries = instance.sqlite.prepare('SELECT reference,kind,amount,recurring FROM revenue_entries ORDER BY reference').all();
  assert.deepEqual(entries.map(row => Object.values(row)), [['payment:123','payment',2400,null],['refund:43','refund',1700,null]]);
  assert.ok(!JSON.stringify(entries).includes('personne'));
  await config(instance, { channel: 'csv' });
  assert.equal((await sendHook(instance, endpoint, notification())).status, 404);
});

test('HelloAsso association : origine directe Cloudflare requise et absence de doublon', async () => {
  const instance = await setup();
  const { endpoint, signatureStored } = await config(instance, { channel: 'helloasso' });
  assert.equal(signatureStored, false);
  const callback = endpoint.split('/').pop();
  const send = async (origin, edge, extra = {}) => {
    const request = new Request('https://center.test' + endpoint, { method: 'POST', body: JSON.stringify(notification()),
      headers: { 'CF-Connecting-IP': origin, ...extra } });
    if (edge) Object.defineProperty(request, 'cf', { value: { colo: 'CDG', asn: 8075 } });
    return receiveHelloAsso(request, instance, callback);
  };
  await assert.rejects(send('51.138.206.200', false), { status: 401 });
  await assert.rejects(send('192.0.2.1', true), { status: 401 });
  await assert.rejects(send('51.138.206.200', true, { 'CF-Worker': 'example.invalid' }), { status: 401 });
  assert.deepEqual(await send('51.138.206.200', true), { ok: true });
  assert.deepEqual(await send('51.138.206.200', true), { ok: true });
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM revenue_entries').get().n, 1);
});

test('Brouillon automatique contrôlé, unique, sans modification de la version publique', async () => {
  const instance = await setup(true);
  const at = Date.now();
  const state = instance.sqlite.prepare('SELECT active,generation FROM sites WHERE id=?');
  const before = state.get(site);
  const count = instance.sqlite.prepare('SELECT count(*) AS n FROM revisions');
  const live = async () => (await request(instance, '/s/' + site + '/', undefined, false)).text();
  await config(instance, { channel: 'csv' });
  assert.deepEqual(await runGrowth(instance.DB, at), { state: 'idle' });
  assert.deepEqual((await growthTargets(instance.DB)).sites, []);
  await config(instance, { channel: 'csv', autoDrafts: true });
  assert.equal((await growthTargets(instance.DB)).sites[0].id, site);
  assert.equal((await request(instance, '/api/revenue/draft', { site, base: 'version-obsolete' })).status, 409);
  assert.deepEqual(await runGrowth(instance.DB, at), { state: 'draft' });
  const status = await growthHealth(instance.DB);
  assert.equal(status.last.outcome, 'contrôles réussis');
  assert.deepEqual(state.get(site), before);
  assert.equal(await live(), baseline);
  const view = await (await request(instance, '/api/revenue?site=' + site)).json();
  assert.equal(view.proposal.state, 'draft');
  const candidate = await (await request(instance, '/api/revision?id=' + view.proposal.draft)).json();
  assert.equal(candidate.audit.ok, true);
  assert.ok(candidate.files[0].html.includes(checkout));
  assert.equal((await request(instance, '/api/publish', { id: candidate.id, confirm: true, generation: before.generation })).status, 409);
  assert.equal((await (await request(instance, '/api/revenue/draft', { site, base: before.active })).json()).id, candidate.id);
  assert.equal(count.get().n, 2);
});

test('Un brouillon déjà en cours empêche de créer une version concurrente', async () => {
  const instance = await setup(true);
  await config(instance, { channel: 'csv', autoDrafts: true });
  const other = await request(instance, '/api/import', { site, files: pages(baseline.replace('Le club</h1>', 'Notre club</h1>')) });
  assert.equal(other.status, 201);
  assert.deepEqual(await runGrowth(instance.DB), { state: 'pending' });
  assert.equal(instance.sqlite.prepare('SELECT count(*) n FROM revisions').get().n, 2);
});

test('La liaison existante lit les agrégats sans ouvrir les réglages ni le journal privé', async () => {
  const instance = await setup(true);
  await config(instance, { channel: 'csv', autoDrafts: true });
  const entries = [record('vente-privee', 1500)];
  await request(instance, '/api/revenue/import', { site, entries });
  const link = await request(instance, '/api/studio-link', { confirm: true, action: 'rotate' });
  const key = (await link.json()).key;
  const rpc = (name, args = {}) => worker.fetch(new Request('https://center.test/mcp', { method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  }), instance).then(response => response.json()).then(data => JSON.parse(data.result.content[0].text));
  assert.deepEqual((await rpc('studio_status')).revenue.targets, [site]);
  for (const data of [(await rpc('studio_project', { site })).revenue, await rpc('studio_revenue', { site })]) {
    assert.equal(data.live.net, 1500);
    assert.ok(!Object.hasOwn(data, 'configured'));
    assert.ok(!JSON.stringify(data).includes('vente-privee'));
  }
});
