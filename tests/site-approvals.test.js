import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { pack, sha } from '../src/core.js';
import { recordHubAudit } from '../src/hub.js';
import { decideSiteChange, hasSiteChangeForRevision, listSiteChanges, stageSiteChange } from '../src/site-approvals.js';
import { gates, projectProofFormat, reportFormat } from '../src/studio-quality.js';
import { env } from './adapter.js';

const site = 'atelier';
const base = '1'.repeat(32);
const revision = '2'.repeat(32);
const proofHash = 'a'.repeat(64);
const finding = (title) => ({ priority: 'medium', area: 'Contenu', title,
  evidence: 'La page ne met pas en avant le programme de cette recette.', action: 'Mieux présenter le programme.' });
const pages = (title, extra = '') => [{ name: 'index.html', html: '<!doctype html><html lang="fr"><head><title>' + title +
  '</title><meta name="description" content="Programme de la recette locale."></head><body><main><h1>' + title +
  '</h1>' + extra + '</main></body></html>' }];

function dossier(candidateHash, requirement = 'programme') {
  const evidence = kind => ({ kind, ref: 'preuve-synthetique', observation: 'Résultat fictif du test du circuit de proposition.', sha256: proofHash });
  const checks = Object.fromEntries(Object.entries(gates).map(([name, kinds]) => [name, {
    status: 'pass', author: 'metier-01', reviewer: 'revue-01',
    finding: 'Contrôle réussi uniquement pour la recette.', evidence: kinds.filter(kind => kind !== 'render').map(evidence),
  }]));
  for (const width of [390, 1440]) checks.design.evidence.push({ ...evidence('render'), page: 'index.html', width });
  const research = Object.fromEntries(['metier-01', 'revue-01'].map(role => [role, {
    decision: 'Décision fictive, valable pour cette recette.', sources: [{ url: 'https://www.w3.org/TR/', checked: '2026-12-01', version: 'test' }],
  }]));
  const audits = ['cadrage', 'faisabilite', 'conception', 'realisation', 'livraison']
    .map((phase, index) => ({ phase, sha256: String(index).repeat(64) }));
  return { format: reportFormat, candidate_sha256: candidateHash, state: 'reviewed', checks, research,
    project_proof: { format: projectProofFormat, site, base, candidate_sha256: candidateHash, cible: 'service',
      brief_sha256: proofHash, plan_sha256: proofHash, journal_sha256: proofHash, audits,
      exigences: [{ id: requirement, statut: 'reussi', preuve_requise: 'execute', origine: 'local', sha256: proofHash }] } };
}

async function fixture(t, { mutateProof, requirement, extra, published = true } = {}) {
  const instance = env();
  t.after(() => instance.sqlite.close());
  const folder = new URL('../migrations/', import.meta.url);
  for (const file of readdirSync(folder).sort().filter(file => /^000[3-9]_/.test(file))) {
    instance.sqlite.exec(readFileSync(new URL(file, folder), 'utf8'));
  }
  const { DB, sqlite } = instance;
  sqlite.prepare('INSERT INTO sites(id,name) VALUES(?,?)').run(site, 'Atelier de recette');
  const original = pack(pages('Atelier fictif'));
  const draft = pack(pages('Programme détaillé', extra));
  const baseHash = await sha(original);
  const sha256 = await sha(draft);
  const insert = sqlite.prepare('INSERT INTO revisions(id,site,created,body,hash) VALUES(?,?,?,?,?)');
  insert.run(base, site, 1, original, baseHash);
  if (published) {
    sqlite.prepare("INSERT INTO reviews(revision,verdict,actor,note,created) VALUES(?,'approve','propriétaire','Recette initiale',1)").run(base);
    sqlite.prepare('UPDATE sites SET active=? WHERE id=?').run(base, site);
  }
  const audit = await recordHubAudit(DB, { site, revision: base, sha256: baseHash, summary: 'Audit de la recette',
    findings: [finding('Mettre en avant le programme'), finding('Ajouter la salle du test')] });
  insert.run(revision, site, 2, draft, sha256);
  const report = dossier(sha256, requirement);
  mutateProof?.(report);
  sqlite.prepare('INSERT INTO studio_draft_reviews(revision,report) VALUES(?,?)').run(revision, JSON.stringify(report));
  const input = { site, audit: audit.id, revision, sha256, summary: 'Mise à jour de la page Programme', findings: [0], requirements: [] };
  const decide = (change, decision = 'approve', db = DB, overrides = {}) =>
    decideSiteChange(db, { site, id: change.id, sha256, confirm: true, decision, ...overrides });
  return { ...instance, input, decide, state: () => sqlite.prepare('SELECT active,generation FROM sites WHERE id=?').get(site) };
}

const statusIs = status => error => error.status === status;

test('proposition et accord exacts avec activation atomique, retour idempotent et suivi des recommandations', async t => {
  const f = await fixture(t);
  const [change, retry] = await Promise.all([stageSiteChange(f.DB, f.input), stageSiteChange(f.DB, f.input)]);
  assert.equal(change.id, retry.id);
  assert.equal([change, retry].filter(item => item.reused).length, 1);
  assert.equal(change.status, 'pending');
  assert.equal(change.readiness.ready, true);
  assert.equal(change.base, base);
  assert.equal(change.activeAtStage, base);
  assert.equal(f.state().active, base);
  assert.equal(f.sqlite.prepare('SELECT count(*) AS total FROM hub_actions').get().total, 0);
  assert.deepEqual((await listSiteChanges(f.DB, site)).changes.map(({ id }) => id), [change.id]);
  assert.equal(await hasSiteChangeForRevision(f.DB, site, revision), true);
  assert.equal(await hasSiteChangeForRevision(f.DB, site, base), false);

  await assert.rejects(stageSiteChange(f.DB, { ...f.input, findings: [1] }), statusIs(409));
  await assert.rejects(f.decide(change, 'approve', f.DB, { confirm: false }), statusIs(400));
  await assert.rejects(f.decide(change, 'approve', f.DB, { sha256: 'b'.repeat(64) }), statusIs(409));
  const [approved, repeated] = await Promise.all([f.decide(change), f.decide(change)]);
  assert.equal(approved.status, 'applied');
  assert.equal(approved.url, '/s/atelier/');
  assert.equal([approved, repeated].filter(item => item.reused).length, 1);
  assert.equal(f.state().active, revision);
  assert.equal(f.state().generation, 1);
  assert.equal(f.sqlite.prepare('SELECT actor,verdict FROM reviews WHERE revision=?').get(revision).verdict, 'approve');
  const [action] = f.sqlite.prepare('SELECT id,status FROM hub_actions').all();
  assert.equal(action.id, `audit-${f.input.audit}-0`);
  assert.equal(action.status, 'done');
  assert.deepEqual(f.sqlite.prepare('SELECT kind FROM events ORDER BY id').all().map(row => row.kind), ['activation', 'accord propriétaire']);
});

test('refus propriétaire durable, sans publication et sans réactivation par rejeu du dépôt', async t => {
  const f = await fixture(t);
  const change = await stageSiteChange(f.DB, f.input);
  const rejected = await f.decide(change, 'reject');
  assert.equal(rejected.status, 'rejected');
  assert.equal((await f.decide(change, 'reject')).reused, true);
  assert.equal((await stageSiteChange(f.DB, f.input)).status, 'rejected');
  await assert.rejects(f.decide(change), statusIs(409));
  assert.equal(f.state().active, base);
  assert.equal(f.sqlite.prepare('SELECT count(*) AS total FROM hub_actions').get().total, 0);
  assert.equal(f.sqlite.prepare('SELECT count(*) AS total FROM reviews WHERE revision=?').get(revision).total, 0);
});

test('modification concurrente après vérifications et avant la décision rend la proposition périmée', async t => {
  const f = await fixture(t);
  const change = await stageSiteChange(f.DB, f.input);
  const draft = pack(pages('Modifications concurrentes'));
  const hash = await sha(draft);
  const racing = { ...f.DB, prepare(sql) {
    if (sql.startsWith('UPDATE site_changes SET')) {
      f.sqlite.prepare('INSERT INTO revisions(id,site,created,body,hash) VALUES(?,?,?,?,?)').run('3'.repeat(32), site, 3, draft, hash);
    }
    return f.DB.prepare(sql);
  } };
  await assert.rejects(f.decide(change, 'approve', racing), statusIs(409));
  const list = await listSiteChanges(f.DB, site);
  assert.equal(list.changes[0].status, 'stale');
  assert.equal(f.state().active, base);
  assert.equal(f.sqlite.prepare('SELECT count(*) AS total FROM hub_actions').get().total, 0);
  assert.equal(f.sqlite.prepare('SELECT count(*) AS total FROM reviews WHERE revision=?').get(revision).total, 0);
});

test('une connexion requise reste visible et empêche la mise en ligne même avec confirmation explicite', async t => {
  const f = await fixture(t, { requirement: 'form', published: false });
  await assert.rejects(stageSiteChange(f.DB, f.input), /connexions requises par le dossier/);
  const change = await stageSiteChange(f.DB, { ...f.input, requirements: ['form'] });
  assert.equal(change.status, 'pending');
  assert.equal(change.readiness.ready, false);
  assert.equal(change.readiness.checks[0].id, 'form');
  await assert.rejects(f.decide(change), /formulaire fonctionnel/);
  assert.equal(f.state().active, null);
  assert.equal(f.sqlite.prepare('SELECT count(*) AS total FROM reviews').get().total, 0);
});

test('une preuve de simple aperçu et une mauvaise empreinte ne créent aucune proposition', async t => {
  const f = await fixture(t, { mutateProof: report => { report.project_proof.cible = 'apercu'; } });
  await assert.rejects(stageSiteChange(f.DB, { ...f.input, sha256: 'b'.repeat(64) }), statusIs(409));
  await assert.rejects(stageSiteChange(f.DB, { ...f.input, findings: [2] }), statusIs(400));
  await assert.rejects(stageSiteChange(f.DB, f.input), /dossier de livraison du service/);
  assert.equal((await listSiteChanges(f.DB, site)).changes.length, 0);
});

test('la révocation concurrente de la preuve Stripe bloque la publication dans le même contrôle atomique', async t => {
  const checkout = 'https://buy.stripe.com/abc123';
  const f = await fixture(t, { extra: `<a href="${checkout}">Lien de paiement</a>` });
  f.sqlite.prepare(`INSERT INTO revenue_settings(site,scope,operator,checkout,channel,stripe_link,endpoint,sealed)
    VALUES(?,'personal','Atelier fictif',?,'stripe','plink_fixture','synthetic-endpoint','synthetic-config')`).run(site, checkout);
  const change = await stageSiteChange(f.DB, f.input);
  assert.equal(change.readiness.ready, false);
  await assert.rejects(f.decide(change), /notification signée/);
  f.sqlite.prepare("INSERT INTO stripe_connection_checks (site,status,occurred,observed) VALUES(?,'active',1,1)").run(site);
  assert.equal((await listSiteChanges(f.DB, site)).changes[0].readiness.ready, true);
  const racing = { ...f.DB, prepare(sql) {
    if (sql.startsWith('UPDATE site_changes SET')) {
      f.sqlite.prepare("UPDATE revenue_settings SET sealed='synthetic-replacement' WHERE site=?").run(site);
    }
    return f.DB.prepare(sql);
  } };
  await assert.rejects(f.decide(change, 'approve', racing), statusIs(409));
  assert.equal(f.state().active, base);
  assert.equal(f.sqlite.prepare('SELECT count(*) AS total FROM hub_actions').get().total, 0);
  assert.equal((await listSiteChanges(f.DB, site)).changes[0].readiness.ready, false);
});
