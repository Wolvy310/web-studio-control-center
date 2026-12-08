import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { enc, pack, sha } from '../src/core.js';
import { getHub, recordHubAudit, setHubAction } from '../src/hub.js';
import { env } from './adapter.js';

const day = 86_400_000;
const midnight = Date.UTC(2026, 11, 8);
const at = midnight + 11 * 3_600_000;
const atelier = 'atelier-test';
const second = 'second-test';
const id = index => index.toString(16).padStart(32, '0');

function setup(t) {
  const { DB, sqlite } = env();
  t.after(() => sqlite.close());
  for (const migration of ['0003_studio.sql', '0004_revenue.sql', '0005_payment_context.sql', '0006_audience.sql', '0007_hub.sql']) {
    sqlite.exec(readFileSync(new URL('../migrations/' + migration, import.meta.url), 'utf8'));
  }
  const insertSite = sqlite.prepare('INSERT INTO sites(id, name) VALUES (?, ?)');
  insertSite.run(atelier, 'Atelier test');
  insertSite.run(second, 'Deuxième projet');
  return { db: DB, sqlite };
}

const page = (name = 'index.html', title = 'Atelier &amp; arts', h1 = '<em>Réparation</em>', extra = '') => ({
  name,
  html: `<!doctype html><html lang="fr"><head><title>${title}</title><meta name='description' content='Prendre rendez-vous'></head>
    <body><main><h1>${h1}</h1>${extra}</main></body></html>`,
});

async function insertRevision(sqlite, site, index, pages = [page()], published = false, created = at + index) {
  const body = pack(pages);
  const revision = id(index);
  const sha256 = await sha(body);
  sqlite.prepare('INSERT INTO revisions(id, site, created, body, hash) VALUES (?, ?, ?, ?, ?)')
    .run(revision, site, created, body, sha256);
  if (published) {
    sqlite.prepare(`INSERT INTO reviews(revision,verdict,actor,note,created) VALUES (?,'approve','owner','Essai',?)`)
      .run(revision, at);
    sqlite.prepare('UPDATE sites SET active = ? WHERE id = ?').run(revision, site);
  }
  return { site, revision, sha256, summary: 'Audit sur deux parcours', findings: [{ priority: 'high', area: 'Parcours',
    title: 'Vérifier le lien', evidence: 'Le lien se situe en bas de page.', action: 'Observer la tâche au clavier.' }] };
}

function enterRevenue(sqlite, site, kind, amount, reference, offset = 1, source = 'csv') {
  sqlite.prepare(`INSERT INTO revenue_entries(site,channel,reference,occurred,received,kind,amount)
    VALUES (?,?,?,?,?,?,?)`).run(site, source, reference, midnight - offset * day + 1000, at, kind, amount);
}

function enterView(sqlite, site, dayOffset, views, source = 'native') {
  sqlite.prepare(`INSERT INTO audience_daily(site,source,day,page,channel,device,views)
    VALUES (?,?,?,'index.html','direct','mobile',?)`).run(site, source, midnight - dayOffset * day, views);
}

test('Hub : état vide et validation des filtres sans zéros financiers inventés', async t => {
  const { db } = setup(t);
  const out = await getHub(db, atelier, { days: 7, at });
  assert.deepEqual(out.period, { days: 7, from: midnight - 7 * day, to: midnight });
  assert.deepEqual(out.content, { revision: null, latestDraft: null, pages: [], integrity: 'empty' });
  assert.equal(out.audience.views, null);
  assert.equal(out.revenue.entries, 0);
  assert.equal(out.revenue.balancePerHundredViews, null);
  assert.match(out.recommendations[0].title, /premier brouillon/);
  const { sites } = await getHub(db, null, { days: 7, at });
  assert.deepEqual(sites.map(({ views, net, balance }) => [views, net, balance]), [[null, null, null], [null, null, null]]);
  await assert.rejects(getHub(db, 'absent'), { status: 404 });
  await assert.rejects(getHub(db, atelier, { days: 4 }), { status: 400 });
  await assert.rejects(getHub(db, atelier, { audience: 'toute-source' }), { status: 400 });
});

test('Hub : contenu de la version publique et détection du brouillon sans mélanger les pages', async t => {
  const { db, sqlite } = setup(t);
  const files = [page(), page('offre.html', 'Atelier &amp; arts', 'Devis', '<a href="inconnue.html">Offre</a>')];
  const active = await insertRevision(sqlite, atelier, 1, files, true);
  const draft = await insertRevision(sqlite, atelier, 2, [page('index.html', 'Nouveau titre')]);
  await insertRevision(sqlite, second, 3, [page('index.html', 'Contenu confidentiel du projet voisin')]);
  const hub = await getHub(db, atelier, { at });
  assert.deepEqual(hub.content.revision, { id: active.revision, sha256: active.sha256, public: true });
  assert.deepEqual(hub.content.latestDraft, { id: draft.revision, sha256: draft.sha256, public: false });
  assert.deepEqual(hub.content.pages[0], { name: 'index.html', title: 'Atelier & arts', description: 'Prendre rendez-vous',
    h1: 'Réparation', bytes: enc.encode(files[0].html).length, issues: [], issueCount: 0, warnings: [] });
  assert.match(hub.content.pages[1].issues[0], /lien interne introuvable/);
  assert.equal(hub.recommendations[0].priority, 'high');
  assert.ok(hub.recommendations.some(item => item.title.includes('métadonnées')));
  assert.ok(!JSON.stringify(hub).includes('Contenu confidentiel'));
});

test('Hub : audit lié à l’empreinte, dépôt répétable et suivi par site', async t => {
  const { db, sqlite } = setup(t);
  const candidate = await insertRevision(sqlite, atelier, 1, [page()], true);
  const foreign = await insertRevision(sqlite, second, 2, [page()]);
  await assert.rejects(recordHubAudit(db, { ...candidate, site: second }), { status: 404 });
  await assert.rejects(recordHubAudit(db, { ...candidate, revision: foreign.revision }), { status: 404 });
  await assert.rejects(recordHubAudit(db, { ...candidate, sha256: 'f'.repeat(64) }), { status: 409 });
  await assert.rejects(recordHubAudit(db, { ...candidate, findings: Array(13).fill(candidate.findings[0]) }), { status: 400 });
  const first = await recordHubAudit(db, candidate, { origin: 'studio', at });
  const repeat = await recordHubAudit(db, candidate, { origin: 'studio', at: at + 100 });
  assert.deepEqual(repeat, { ...first, reused: true });
  const current = await getHub(db, atelier, { at });
  assert.deepEqual(current.audits.map(({ id, stale, origin }) => [id, stale, origin]), [[first.id, false, 'studio']]);
  const action = current.recommendations.find(item => item.origin === 'studio');
  assert.equal(action.status, 'open');
  await assert.rejects(setHubAction(db, { site: second, id: action.id, status: 'done' }), { status: 404 });
  await assert.rejects(setHubAction(db, { site: atelier, id: action.id, status: 'valide' }), { status: 400 });
  for (const status of ['planned', 'done', 'open']) {
    await setHubAction(db, { site: atelier, id: action.id, status }, { at });
    const result = await getHub(db, atelier, { at });
    assert.equal(result.recommendations.find(item => item.id === action.id).status, status);
    const card = (await getHub(db, null, { at })).sites[0];
    assert.equal(card.openActions, status === 'done' ? 0 : 1);
  }
  const clean = await recordHubAudit(db, { ...candidate, summary: 'Contrôles réussis', findings: [] }, { at: at + 101 });
  const auditTrail = (await getHub(db, atelier, { at })).audits;
  assert.deepEqual(auditTrail.map(item => item.id), [clean.id, first.id]);
});

test('Hub : conclusions des anciennes versions visibles dans l’historique', async t => {
  const { db, sqlite } = setup(t);
  const archived = await insertRevision(sqlite, atelier, 1, [page()]);
  const previous = await insertRevision(sqlite, atelier, 3, [page()], true);
  const draft = await insertRevision(sqlite, atelier, 2, [page('index.html', 'Nouveau')], false, at + 3);
  await recordHubAudit(db, archived, { at: at - 100 });
  await recordHubAudit(db, previous, { at });
  await recordHubAudit(db, { ...draft, summary: 'Audit du nouveau brouillon' }, { at: at + 100 });
  let hub = await getHub(db, atelier, { at });
  assert.equal(hub.content.latestDraft.id, draft.revision);
  assert.equal(hub.audits.find(item => item.revision === draft.revision).stale, false);
  assert.equal(hub.audits.find(item => item.revision === archived.revision).stale, true);
  assert.ok(hub.recommendations.some(item => item.origin === 'import' && item.revision === previous.revision));
  assert.ok(hub.recommendations.some(item => item.origin === 'import' && item.revision === draft.revision));
  assert.ok(!hub.recommendations.some(item => item.origin === 'import' && item.revision === archived.revision));
  assert.equal((await getHub(db, null, { at })).sites[0].openActions, 2);
  sqlite.prepare('UPDATE sites SET active=NULL WHERE id = ?').run(atelier);
  hub = await getHub(db, atelier, { at });
  assert.deepEqual(hub.audits.map(item => item.stale), [false, true, true]);
  assert.equal(hub.audits[1].findings[0].title, 'Vérifier le lien');
  assert.ok(hub.recommendations.some(item => item.origin === 'import' && item.revision === draft.revision));
});

test('Hub : comparaison sur fenêtres UTC complètes et sources séparées', async t => {
  const { db, sqlite } = setup(t);
  await insertRevision(sqlite, atelier, 1, [page()], true);
  for (let offset = 1; offset <= 14; offset++) enterView(sqlite, atelier, offset, offset <= 7 ? 10 : 8);
  enterView(sqlite, atelier, 1, 200, 'import');
  enterView(sqlite, atelier, 0, 5);
  enterView(sqlite, second, 0, 15);
  enterRevenue(sqlite, atelier, 'payment', 6000, 'vente');
  enterRevenue(sqlite, atelier, 'refund', 1000, 'avoir');
  enterRevenue(sqlite, atelier, 'fee', 500, 'frais');
  enterRevenue(sqlite, atelier, 'cost', 5000, 'charge');
  enterRevenue(sqlite, atelier, 'payment', 10000, 'vente-precedente', 10);
  enterRevenue(sqlite, atelier, 'payment', 8500, 'vente-aujourdhui', 0);
  enterRevenue(sqlite, atelier, 'payment', 50000, 'vente-stripe', 1, 'stripe');
  const result = await getHub(db, atelier, { days: 7, at });
  assert.deepEqual([result.audience.views, result.audience.previousViews, result.audience.todayViews], [70, 56, 5]);
  assert.deepEqual([result.revenue.gross, result.revenue.net, result.revenue.balance], [6000, 5000, -500]);
  assert.equal(result.revenue.today.net, 8500);
  assert.equal(result.revenue.balancePerHundredViews, Math.round(-50000 / 70));
  assert.equal(result.recommendations[0].title, 'Rapprocher revenus et dépenses du site');
  assert.ok(result.recommendations.some(item => item.id.startsWith('system-audience-revenue:')));
  const external = await getHub(db, atelier, { days: 7, audience: 'import', revenue: 'stripe', at });
  assert.deepEqual([external.audience.views, external.revenue.gross, external.revenue.balancePerHundredViews], [200, 50000, null]);
  assert.ok(!external.recommendations.some(item => item.id.startsWith('system-audience-revenue:')));
  const { sites } = await getHub(db, null, { days: 7, at });
  assert.deepEqual(sites.map(({ views, todayViews, net, balance }) => [views, todayViews, net, balance]),
    [[70, 5, 5000, -500], [null, 15, null, null]]);
});

test('Hub : pas de ratio si la collecte est plafonnée', async t => {
  const { db, sqlite } = setup(t);
  for (let offset = 1; offset <= 14; offset++) enterView(sqlite, atelier, offset, offset === 1 ? 2000 : 20);
  enterRevenue(sqlite, atelier, 'payment', 1000, 'vente');
  const out = await getHub(db, atelier, { days: 7, at });
  assert.equal(out.audience.cappedDays, 1);
  assert.equal(out.revenue.balancePerHundredViews, null);
  assert.ok(!out.recommendations.some(item => item.id.startsWith('system-popular-page:')));
});

test('Hub : suivi d’une recommandation automatique selon les filtres de la vue', async t => {
  const { db, sqlite } = setup(t);
  await insertRevision(sqlite, atelier, 1, [page()], true);
  enterRevenue(sqlite, atelier, 'cost', 200, 'charge', 10, 'stripe');
  const result = await getHub(db, atelier, { days: 30, revenue: 'stripe', at });
  const action = result.recommendations.find(item => item.id.startsWith('system-negative-balance:'));
  const input = { site: atelier, id: action.id, status: 'planned', revenue: 'stripe' };
  await assert.rejects(setHubAction(db, { ...input, days: 7 }, { at }), { status: 404 });
  await assert.rejects(setHubAction(db, { ...input, revenue: 'csv' }, { at }), { status: 404 });
  await setHubAction(db, { ...input, days: 30 }, { at });
  const saved = await getHub(db, atelier, { days: 30, revenue: 'stripe', at });
  assert.equal(saved.recommendations.find(item => item.id === action.id).status, 'planned');
});
