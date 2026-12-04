import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import worker from '../src/index.js';
import { checkoutDestination } from '../src/checkout.js';
import { audit, pack, sha } from '../src/core.js';
import { growthHealth, growthTargets, runGrowth } from '../src/revenue.js';
import { env } from './adapter.js';

const site = 'projet-test';
const checkout = 'https://buy.stripe.com/abc123';
const historicalCheckout = 'https://www.helloasso.com/associations/club-test/adhesions/cotisation';
const stripeLink = 'plink_123456';
const signature = 'whsec_cleSignatureUniquementPourTest';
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

async function setup(publish = false, migrate = true) {
  const instance = env();
  for (const migration of ['0003_studio.sql', '0004_revenue.sql']) {
    instance.sqlite.exec(readFileSync(new URL('../migrations/' + migration, import.meta.url), 'utf8'));
  }
  if (migrate) migratePayments(instance);
  assert.equal((await request(instance, '/api/sites', { id: site, name: 'Projet de test' })).status, 201);
  if (publish) {
    const imported = await request(instance, '/api/import', { site, files: pages() });
    const { id } = await imported.json();
    assert.equal((await request(instance, '/api/owner-review', { id, confirm: true, note: 'Revue de la version de référence.' })).status, 200);
    assert.equal((await request(instance, '/api/publish', { id, confirm: true, generation: 0 })).status, 200);
  }
  return instance;
}

function migratePayments(instance) {
  instance.sqlite.exec(readFileSync(new URL('../migrations/0005_payment_context.sql', import.meta.url), 'utf8'));
}

const settingsRequest = (instance, input = {}) => request(instance, '/api/revenue/config', {
  site, checkout, channel: 'csv', scope: 'business', operator: 'Exploitant fictif', autoDrafts: false, ...input,
});

const config = async (instance, input) => {
  const response = await settingsRequest(instance, input);
  assert.equal(response.status, 200);
  return (await response.json()).configured;
};

function notification(overrides = {}, event = {}) {
  return { type: 'checkout.session.completed', livemode: true, created: Math.floor(Date.now()/1000), ...event,
    data: { object: {
      object: 'checkout.session', payment_link: stripeLink, payment_intent: 'pi_synthetic123', mode: 'payment',
      currency: 'eur', payment_status: 'paid', amount_total: 2400,
      customer_details: { email: 'personne@example.invalid' }, ...overrides,
    } },
  };
}

function sendHook(instance, endpoint, payload, key = signature, timestamp = Math.floor(Date.now()/1000)) {
  const body = JSON.stringify(payload);
  const digest = createHmac('sha256', key).update(timestamp + '.' + body).digest('hex');
  return worker.fetch(new Request('https://center.test' + endpoint, { method: 'POST', body,
    headers: { 'Stripe-Signature': 't=' + timestamp + ',v1=' + digest, 'Content-Type': 'application/json' } }), instance);
}

test('Paiement externe autorisé uniquement sur les destinations et attributs prévus', () => {
  assert.equal(checkoutDestination(checkout)?.provider, 'stripe');
  assert.equal(checkoutDestination('https://www.paypal.com/ncp/payment/TEST123')?.provider, 'paypal');
  assert.equal(checkoutDestination('https://paymentlink.mollie.com/j2o9h')?.provider, 'mollie');
  assert.equal(checkoutDestination(historicalCheckout), null);
  for (const [markup, expected] of [
    [`<a href="${checkout}">Payer</a>`, true],
    [`<a href="${historicalCheckout}">Payer</a>`, false],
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
  assert.equal((await load(entries)).status, 409);
  await config(instance, { checkout: '' });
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
  assert.equal((await (await request(instance, path + '&source=stripe')).json()).live.entries, 0);
  assert.equal((await request(instance, path + '&source=helloasso')).status, 400);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM revenue_entries').get().n, 5);
  assert.ok(instance.sqlite.prepare('SELECT reference FROM revenue_entries').all().every((row) => row.reference.length === 64));
});

test('Stripe choisi par site : signature, périmètre, doublons et remboursements attribués', async () => {
  const instance = await setup();
  const settings = await config(instance, { channel: 'stripe', stripeLink, signature });
  assert.equal(settings.signatureStored, true);
  assert.ok(!JSON.stringify(settings).includes(signature));
  assert.ok(!instance.sqlite.prepare('SELECT sealed FROM revenue_settings').get().sealed.includes(signature));
  const { endpoint } = settings;
  assert.equal((await sendHook(instance, endpoint, notification(), 'cle-fausse')).status, 401);
  assert.equal((await sendHook(instance, endpoint, notification(), signature, Math.floor(Date.now()/1000) - 360)).status, 401);
  for (const payload of [
    notification({ payment_link: 'plink_AUTRESITE' }), notification({ mode: 'subscription' }),
    notification({ currency: 'usd' }), notification({ payment_status: 'unpaid' }),
    notification({}, { livemode: false }), notification({}, { account: 'acct_autre' }),
  ]) assert.equal((await sendHook(instance, endpoint, payload)).status, 200);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM revenue_entries').get().n, 0);

  for (const type of ['checkout.session.completed','checkout.session.async_payment_succeeded']) {
    assert.equal((await sendHook(instance, endpoint, notification({}, { type }))).status, 200);
  }
  const refund = (overrides = {}) => notification({
    object: 'refund', id: 're_synthetic01', status: 'succeeded', amount: 1700, ...overrides,
  }, { type: 'refund.updated' });
  assert.equal((await sendHook(instance, endpoint, refund({ id: 're_unknown123', payment_intent: 'pi_unknown123' }))).status, 200);
  assert.equal((await sendHook(instance, endpoint, refund({ id: 're_pending123', status: 'pending' }))).status, 200);
  for (let i = 0; i < 2; i++) assert.equal((await sendHook(instance, endpoint, refund())).status, 200);
  const entries = instance.sqlite.prepare('SELECT reference,kind,amount,recurring FROM revenue_entries ORDER BY reference').all();
  assert.deepEqual(entries.map(row => Object.values(row)), [['payment:pi_synthetic123','payment',2400,0],['refund:re_synthetic01','refund',1700,null]]);
  assert.ok(!JSON.stringify(entries).includes('personne'));

  await config(instance, { channel: 'csv' });
  assert.equal((await sendHook(instance, endpoint, notification())).status, 404);
  assert.equal((await (await request(instance, '/api/revenue?site=' + site + '&source=stripe')).json()).live.net, 700);
});

test('Collecte précédente retirée, historique conservé et version publique préservée', async () => {
  const instance = await setup(false, false);
  const endpoint = 'a'.repeat(32);
  instance.sqlite.prepare(`INSERT INTO revenue_settings(site,checkout,channel,endpoint,sealed,auto_drafts)
    VALUES(?,?,'helloasso',?,'secret-test',1)`).run(site, historicalCheckout, endpoint);
  instance.sqlite.prepare(`INSERT INTO revenue_entries(site,channel,reference,occurred,received,kind,amount)
    VALUES(?,'helloasso','payment:123',?,?,'payment',400)`).run(site, Date.now(), Date.now());
  const html = baseline.replace('</main>', `<a href="${historicalCheckout}">Historique</a></main>`);
  const body = pack(pages(html));
  const revision = 'a'.repeat(32);
  instance.sqlite.prepare('INSERT INTO revisions(id,site,created,body,hash) VALUES(?,?,?,?,?)').run(revision,site,Date.now(),body,await sha(body));
  instance.sqlite.prepare("INSERT INTO reviews VALUES(?,'approve','test','Validation historique',?)").run(revision,Date.now());
  instance.sqlite.prepare('UPDATE sites SET active=? WHERE id=?').run(revision,site);
  migratePayments(instance);

  assert.equal((await request(instance, '/hooks/helloasso/' + endpoint, {}, false)).status, 410);
  assert.equal((await request(instance, '/s/' + site + '/', undefined, false)).status, 200);
  assert.equal((await settingsRequest(instance, { checkout: historicalCheckout })).status, 400);
  const status = await growthHealth(instance.DB);
  assert.deepEqual(status.payments, { defaultProvider: null, archivedConnector: 'disabled', stripeReady: 0, retiredLiveConfigurations: 1, archivedOperations: 1 });
  const result = await (await request(instance, '/api/revenue?site=' + site)).json();
  assert.equal(result.configured.checkout, '');
  assert.equal(result.configured.signatureStored, false);
  assert.equal(result.live.entries, 0);
  assert.deepEqual((await growthTargets(instance.DB)).sites, []);
});

test('Un exploitant et un lien distincts par projet, y compris si le prestataire est commun', async () => {
  const instance = await setup(true);
  await config(instance, { scope: 'personal', operator: 'Exploitant personnel fictif' });
  const other = 'projet-associatif';
  assert.equal((await request(instance, '/api/sites', { id: other, name: 'Association fictive' })).status, 201);
  assert.equal((await settingsRequest(instance, { site: other, scope: 'association', operator: 'Association fictive' })).status, 409);
  await config(instance, { site: other, checkout: 'https://paymentlink.mollie.com/j2o9h', scope: 'association', operator: 'Association fictive' });
  const entries = [record('releve-personnel', 400)];
  assert.equal((await request(instance, '/api/revenue/import', { site, entries })).status, 201);
  assert.equal((await settingsRequest(instance, { scope: 'association', operator: 'Association fictive' })).status, 409);
  assert.equal((await (await request(instance, '/api/revenue?site=' + other)).json()).live.net, 0);

  const changed = pages(baseline.replace('</main>', '<a href="https://paymentlink.mollie.com/j2o9h">Payer</a></main>'));
  const { id } = await (await request(instance, '/api/import', { site, files: changed })).json();
  assert.equal((await request(instance, '/api/owner-review', { id, confirm: true, note: 'Revue du parcours.' })).status, 200);
  assert.equal((await request(instance, '/api/publish', { id, confirm: true, generation: 1 })).status, 409);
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
