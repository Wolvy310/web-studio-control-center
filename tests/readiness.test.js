import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { getReadiness, readinessPublicationGuard, recordStripeConnection } from '../src/readiness.js';
import { configureRevenue } from '../src/revenue.js';
import { receiveStripe } from '../src/stripe-feed.js';
import { env } from './adapter.js';

const site = 'essai-connexion';
const checkout = 'https://buy.stripe.com/Synthetic01';
const stripeLink = 'plink_Synthetic01';
const signature = 'whsec_cleFictiveIntegration';
const newSignature = 'whsec_autreCleFictiveIntegration';
const at = Date.UTC(2026, 11, 8, 11, 0, 0);
const pages = (...links) => [{ name: 'index.html', html: links.map((url) => `<a href="${url}">Payer</a>`).join('') }];

function instance() {
  const setup = env();
  for (const migration of ['0003_studio.sql', '0004_revenue.sql', '0005_payment_context.sql', '0008_readiness.sql']) {
    setup.sqlite.exec(readFileSync(new URL('../migrations/' + migration, import.meta.url), 'utf8'));
  }
  setup.sqlite.prepare('INSERT INTO sites(id,name) VALUES(?,?)').run(site, 'Essai de connexion');
  return setup;
}

async function connect(app, overrides = {}) {
  const { configured } = await configureRevenue(app, {
    site, channel: 'stripe', checkout, stripeLink, signature, autoDrafts: false, operator: 'Exploitant fictif',
    scope: 'business', ...overrides,
  });
  return configured.endpoint.split('/').at(-1);
}

function linkEvent(object = {}, event = {}) {
  return {
    livemode: true, type: 'payment_link.updated', created: at / 1000, ...event,
    data: { object: {
      object: 'payment_link', livemode: true, id: stripeLink, url: checkout,
      active: true, currency: 'eur', metadata: { internal: 'contenu fictif non conservé' }, ...object,
    } },
  };
}

function send(app, endpoint, payload, { key = signature, timestamp = at } = {}) {
  const body = JSON.stringify(payload);
  const sent = timestamp / 1000;
  const hmac = createHmac('sha256', key).update(sent + '.' + body).digest('hex');
  const request = new Request('https://center.test/hooks/stripe/' + endpoint, {
    method: 'POST', headers: { 'Stripe-Signature': `t=${sent},v1=${hmac}` }, body,
  });
  return receiveStripe(request, app, endpoint, timestamp);
}

const stripeReadiness = (app) => getReadiness(app.DB, site, pages(checkout), ['stripe']);
const readGuard = async (app, guard) => (await app.DB.prepare(`SELECT ${guard.sql} AS allowed`).bind(...guard.bindings).first()).allowed;

test('Un site statique sans raccordement déclaré passe et les fonctions non raccordées bloquent', async () => {
  const app = instance();
  const scope = ['form', 'account', 'reservation', 'external'];
  assert.deepEqual(await getReadiness(app.DB, site, pages()), { ready: true, checks: [] });
  const readiness = await getReadiness(app.DB, site, pages(), scope);
  assert.equal(readiness.ready, false);
  assert.deepEqual(readiness.checks.map(({ id, status }) => [id, status]), scope.map((id) => [id, 'blocked']));
  assert.equal(await readGuard(app, await readinessPublicationGuard(app.DB, site, pages(), scope)), 0);
  assert.equal((await getReadiness(app.DB, site, pages(), ['stripe'])).ready, false);
  const otherProviders = await getReadiness(app.DB, site, pages('https://www.paypal.com/ncp/payment/Synthetic01', 'https://paymentlink.mollie.com/Synthetic01'));
  assert.deepEqual(otherProviders.checks.map(({ id }) => id), ['paypal', 'mollie']);
  assert.equal(otherProviders.ready, false);
  const comment = [{ name: 'index.html', html: `<!-- <a href="${checkout}">Lien non visible</a> -->` }];
  assert.equal((await getReadiness(app.DB, site, comment, ['stripe'])).ready, false);
  const anotherStripeLink = checkout.replace('Synthetic01', 'Synthetic02');
  assert.equal((await getReadiness(app.DB, site, pages(checkout, anotherStripeLink))).ready, false);
});

test('Un événement signé de production confirme le lien exact sans encaissement', async () => {
  const app = instance();
  assert.match((await stripeReadiness(app)).checks[0].detail, /Enregistrez/);
  const endpoint = await connect(app);
  const guard = await readinessPublicationGuard(app.DB, site, pages(checkout), ['stripe']);
  assert.equal(await readGuard(app, guard), 0);
  assert.match((await stripeReadiness(app)).checks[0].detail, /attend une notification signée/);
  await assert.rejects(send(app, endpoint, linkEvent(), { key: 'fausse signature' }), { status: 401 });

  for (const event of [
    linkEvent({}, { livemode: false }), linkEvent({ livemode: false }), linkEvent({ id: 'plink_OtherSynthetic' }),
    linkEvent({}, { account: 'acct_Synthetic' }), linkEvent({}, { context: 'acct_Synthetic' }),
  ]) await send(app, endpoint, event);
  assert.equal(app.sqlite.prepare('SELECT count(*) AS total FROM stripe_connection_checks').get().total, 0);
  assert.equal(await readGuard(app, guard), 0);

  await send(app, endpoint, linkEvent({}, { type: 'payment_link.created' }));
  const proof = await stripeReadiness(app);
  assert.equal(proof.ready, true);
  assert.equal(proof.checks[0].verifiedAt, at);
  assert.equal(await readGuard(app, guard), 1);
  assert.equal((await getReadiness(app.DB, site, pages(checkout, checkout))).ready, true);
  assert.equal(app.sqlite.prepare('SELECT count(*) AS total FROM revenue_entries').get().total, 0);
  assert.deepEqual(Object.keys(app.sqlite.prepare('SELECT * FROM stripe_connection_checks').get()), ['site', 'status', 'occurred', 'observed']);
});

test('Un lien désactivé, différent ou hors périmètre bloque et les anciens événements ne rétablissent pas la preuve', async () => {
  const app = instance();
  const endpoint = await connect(app);
  const guard = await readinessPublicationGuard(app.DB, site, pages(checkout));
  const update = (object, seconds) => send(app, endpoint, linkEvent(object, { created: at / 1000 + seconds }), { timestamp: at + 30_000 });
  await update({}, 1);
  assert.equal(await readGuard(app, guard), 1);
  await update({ active: false }, 2);
  await update({}, 1);
  await update({}, 2);
  assert.equal(await readGuard(app, guard), 0);
  assert.match((await stripeReadiness(app)).checks[0].detail, /désactivé/);

  await update({ url: 'https://buy.stripe.com/Synthetic02' }, 3);
  assert.equal(await readGuard(app, guard), 0);
  assert.match((await stripeReadiness(app)).checks[0].detail, /diffère/);
  await update({ submit_type: 'subscribe' }, 4);
  assert.equal(await readGuard(app, guard), 0);
  assert.match((await stripeReadiness(app)).checks[0].detail, /ponctuel en euros/);
  await update({}, 5);
  assert.equal(await readGuard(app, guard), 1);
});

test('La rotation de signature invalide la preuve jusque dans la requête atomique', async () => {
  const app = instance();
  const endpoint = await connect(app);
  await send(app, endpoint, linkEvent());
  const currentConfig = app.sqlite.prepare('SELECT * FROM revenue_settings').get();
  const guard = await readinessPublicationGuard(app.DB, site, pages(checkout));
  assert.equal(await readGuard(app, guard), 1);
  assert.equal(await connect(app, { signature: '', autoDrafts: true }), endpoint);
  assert.equal(await readGuard(app, guard), 1);
  assert.equal(await connect(app, { signature: newSignature }), endpoint);
  assert.equal(await readGuard(app, guard), 0);

  await recordStripeConnection(app.DB, currentConfig, linkEvent().data.object, at, at);
  assert.equal(await readGuard(app, guard), 0);
  await assert.rejects(send(app, endpoint, linkEvent()), { status: 401 });
  await send(app, endpoint, linkEvent(), { key: newSignature });
  assert.equal(await readGuard(app, guard), 1);
});
