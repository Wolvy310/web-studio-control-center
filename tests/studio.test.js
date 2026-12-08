import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import worker from '../src/index.js';
import { audit, pack, sha } from '../src/core.js';
import { gates, projectProofFormat, qualify, reportFormat } from '../src/studio-quality.js';
import { env } from './adapter.js';

const origin = 'https://control-center.test';
const fixture = [{ name: 'index.html', html: '<!doctype html><html lang="fr"><head><title>Qualification locale</title><meta name="description" content="Données de test."></head><body><main><h1>Vérification locale</h1></main></body></html>' }];

function database() {
  const instance = env();
  instance.sqlite.exec(readFileSync(new URL('../migrations/0003_studio.sql', import.meta.url), 'utf8'));
  return instance;
}

function request(instance, path, body, key, extra = {}) {
  const headers = { 'Content-Type': 'application/json', ...extra };
  if (key) headers.Authorization = 'Bearer ' + key;
  return worker.fetch(new Request(origin + path, { method: body === undefined ? 'GET' : 'POST',
    headers, body: body === undefined ? undefined : JSON.stringify(body) }), instance);
}

async function keyFor(instance) {
  const reply = await request(instance, '/api/studio-link', { confirm: true, action: 'rotate' }, instance.ADMIN_TOKEN);
  assert.equal(reply.status, 200);
  return (await reply.json()).key;
}

function rpc(instance, method, params, key, extra) {
  return request(instance, '/mcp', { jsonrpc: '2.0', id: 1, method, params }, key, extra);
}

async function call(instance, name, args, key) {
  const response = await rpc(instance, 'tools/call', { name, arguments: args }, key);
  assert.equal(response.status, 200);
  const payload = (await response.json()).result;
  return { ...JSON.parse(payload.content[0].text), isError: payload.isError === true };
}

async function report(files) {
  const proofHash = await sha('test synthetic evidence');
  const evidence = kind => ({ kind, ref: 'synthetic-evidence', sha256: proofHash,
    observation: 'Résultat fictif associé uniquement au test automatisé.' });
  const source = { url: 'https://www.w3.org/TR/', checked: '2026-12-03', version: 'test' };
  const research = Object.fromEntries(['art-01','qa-01'].map(role => [role, {
    decision: 'Décision synthétique utilisée pour vérifier le registre.',
    sources: [source],
  }]));
  const checks = Object.fromEntries(Object.entries(gates).map(([name,kinds]) => [name, {
    status: 'pass', author: 'art-01', reviewer: 'qa-01',
    finding: 'Ce constat synthétique teste le format du registre et le blocage.',
    evidence: kinds.filter(kind => kind !== 'render').map(evidence),
  }]));
  for (const { name } of files) {
    for (const width of [390, 1440]) {
      checks.design.evidence.push({ ...evidence('render'), page: name, width });
    }
  }
  return { format: reportFormat, candidate_sha256: await sha(pack(files)), state: 'reviewed', checks, research };
}

test('MCP : négociation, inventaire public générique et appels privés', async () => {
  const instance = database();
  const initialized = await rpc(instance, 'initialize', { protocolVersion: '2025-03-26' });
  assert.equal((await initialized.json()).result.protocolVersion, '2025-03-26');
  const available = (await (await rpc(instance, 'tools/list')).json()).result.tools;
  assert.equal(available.length, 17);
  assert.ok(available.find(tool => tool.name === 'studio_hub')?.annotations.readOnlyHint);
  assert.equal(available.find(tool => tool.name === 'studio_record_audit')?.annotations.readOnlyHint, false);
  assert.ok(available.find(tool => tool.name === 'studio_revenue')?.annotations.readOnlyHint);
  assert.ok(available.find(tool => tool.name === 'studio_maintenance')?.annotations.readOnlyHint);
  assert.ok(available.find(tool => tool.name === 'studio_site_changes')?.annotations.readOnlyHint);
  assert.equal(available.find(tool => tool.name === 'studio_stage_site_change')?.annotations.readOnlyHint, false);
  assert.ok(available.find(tool => tool.name === 'studio_hub_maintenance')?.annotations.readOnlyHint);
  assert.equal(available.find(tool => tool.name === 'studio_stage_hub_change')?.annotations.readOnlyHint, false);
  assert.ok(available.every(tool => !/publish|approve|delete|backup/.test(tool.name)));
  const denied = await rpc(instance, 'tools/call', { name: 'studio_status' }, instance.ADMIN_TOKEN);
  assert.equal(denied.status, 401);
  const originDenied = await rpc(instance, 'tools/list', {}, null, { Origin: 'https://other.invalid' });
  assert.equal(originDenied.status, 403);
  const generated = await keyFor(instance);
  assert.equal((await call(instance, 'studio_status', {}, generated)).connected, true);
  assert.equal((await request(instance, '/api/sites', undefined, generated)).status, 401);
  assert.equal((await request(instance, '/api/studio-link', undefined, generated)).status, 401);
});

test('Liaison : rotation, clé hachée et révocation', async () => {
  const instance = database();
  const first = await keyFor(instance);
  const second = await keyFor(instance);
  assert.notEqual(first, second);
  const saved = instance.sqlite.prepare('SELECT * FROM studio_connection').get();
  assert.equal(saved.secret_hash, await sha(second));
  assert.equal((await rpc(instance, 'tools/call', { name: 'studio_status' }, first)).status, 401);
  const revoked = await request(instance, '/api/studio-link', { confirm: true, action: 'revoke' }, instance.ADMIN_TOKEN);
  assert.equal(revoked.status, 200);
  assert.equal((await rpc(instance, 'tools/call', { name: 'studio_status' }, second)).status, 401);
});

test('Qualification : une empreinte, une revue ou une recherche manquante bloque', async () => {
  const good = await report(fixture);
  const candidate = good.candidate_sha256;
  const pages = fixture.map(page => page.name);
  assert.deepEqual(qualify(good, candidate, pages), []);
  const noDesktop = structuredClone(good);
  noDesktop.checks.design.evidence = noDesktop.checks.design.evidence.filter(e => e.width !== 1440);
  assert.match(qualify(noDesktop, candidate, pages).join(' '), /mobile et bureau/);
  const noResearch = structuredClone(good);
  delete noResearch.research['art-01'];
  assert.match(qualify(noResearch, candidate, pages).join(' '), /art-01: décision/);
  const rejected = { ...good, state: 'rejected' };
  assert.match(qualify(rejected, candidate, pages).join(' '), /refusé/);
  assert.match(qualify(good, '0'.repeat(64), pages).join(' '), /ne correspond pas/);
});

test('Dépôt avec épreuve négative, échec de revue et absence de mutation', async () => {
  const instance = database();
  const generated = await keyFor(instance);
  const broken = [{ ...fixture[0], html: fixture[0].html + '<a href="missing.html">Lien</a>' }];
  const control = await call(instance, 'studio_check_draft', { files: broken }, generated);
  assert.match(control.audit.errors.join(' '), /missing\.html/);
  const rejected = await call(instance, 'studio_deposit_draft',
    { site: 'test', title: 'Test local', base: 'new', request_id: 'test-no-deposit-1',
      files: fixture, review: { ...await report(fixture), state: 'rejected' } }, generated);
  assert.equal(rejected.status, 409);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM sites').get().n, 0);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM revisions').get().n, 0);
});

test('Dépôt avec relecture, reprise d’une V1 et protection contre la concurrence', async () => {
  const instance = database();
  const generated = await keyFor(instance);
  const first = { site: 'test', title: 'Test local', base: 'new', request_id: 'test-deposit-one',
    files: fixture, review: await report(fixture) };
  const [v1, retry] = await Promise.all([
    call(instance, 'studio_deposit_draft', first, generated),
    call(instance, 'studio_deposit_draft', first, generated),
  ]);
  assert.equal(v1.status, 'draft');
  assert.equal(v1.id, retry.id);
  assert.equal([v1,retry].filter(ver => ver.reused).length, 1);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM events').get().n, 1);
  const files = [{ ...fixture[0], html: fixture[0].html.replace('Vérification locale', 'Version deux') }];
  const updated = { ...first, request_id: 'test-deposit-two', base: v1.id, files, review: await report(files) };
  const v2 = await call(instance, 'studio_deposit_draft', updated, generated);
  assert.equal(v2.status, 'draft');
  assert.notEqual(v1.id, v2.id);
  const stale = await call(instance, 'studio_deposit_draft', { ...updated, request_id: 'test-deposit-three' }, generated);
  assert.equal(stale.status, 409);
  const checked = await call(instance, 'studio_revision', { site: 'test', revision: v1.id }, generated);
  assert.equal(checked.sha256, v1.sha256);
  assert.deepEqual(checked.files, fixture);
  const state = await call(instance, 'studio_project', { site: 'test' }, generated);
  assert.equal(state.latest, v2.id);
  assert.equal(state.site.active, null);
  assert.equal((await request(instance, '/s/test/')).status, 404);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM reviews').get().n, 0);
});

test('De l’audit Studio au site servi : seul l’accord exact du propriétaire s’applique', async t => {
  const instance = database();
  t.after(() => instance.sqlite.close());
  const migrations = new URL('../migrations/', import.meta.url);
  for (const migration of readdirSync(migrations).sort().slice(3)) {
    instance.sqlite.exec(readFileSync(new URL(migration, migrations), 'utf8'));
  }
  const studio = await keyFor(instance);
  const owner = instance.ADMIN_TOKEN;
  const site = 'service-test';
  const first = await call(instance, 'studio_deposit_draft',
    { site, title: 'Recette du service', base: 'new', request_id: 'service-test-base-01',
      files: fixture, review: await report(fixture) }, studio);
  const audit = await call(instance, 'studio_record_audit', { site, revision: first.id, sha256: first.sha256,
    summary: 'Audit synthétique du premier brouillon.',
    findings: [{ priority: 'medium', area: 'Contenu', title: 'Renseigner le programme',
      evidence: 'La page commence directement au titre.', action: 'Afficher le programme de la recette.' }] }, studio);
  const files = [{ ...fixture[0], html: fixture[0].html.replace('</main>', '<p>Programme de la recette.</p></main>') }];
  const review = await report(files);
  const evidence = await sha('preuve de recette');
  review.project_proof = { format: projectProofFormat, site, base: first.id, candidate_sha256: review.candidate_sha256, cible: 'service',
    brief_sha256: evidence, plan_sha256: evidence, journal_sha256: evidence,
    audits: ['cadrage', 'faisabilite', 'conception', 'realisation', 'livraison'].map((phase, index) => ({ phase, sha256: String(index).repeat(64) })),
    exigences: [{ id: 'programme', statut: 'reussi', preuve_requise: 'execute', origine: 'local', sha256: evidence }] };
  const draft = await call(instance, 'studio_deposit_draft',
    { site, base: first.id, request_id: 'service-test-candidat-02', files, review }, studio);
  const plan = await call(instance, 'studio_stage_site_change', {
    site, audit: audit.id, revision: draft.id, sha256: draft.sha256, findings: [0], requirements: [], summary: 'Programme affiché.',
  }, studio);
  assert.equal(plan.status, 'pending');
  assert.equal(plan.readiness.ready, true);
  assert.equal((await call(instance, 'studio_site_changes', { site }, studio)).changes[0].id, plan.id);
  assert.equal((await request(instance, '/s/' + site + '/')).status, 404);
  const decision = { site, id: plan.id, sha256: plan.sha256, decision: 'approve', confirm: true };
  assert.equal((await request(instance, '/api/hub/changes/decision', decision, studio)).status, 401);
  assert.equal((await request(instance, '/api/hub/changes/decision', decision, owner, { Origin: 'https://other.invalid' })).status, 403);
  const versions = await (await request(instance, '/api/site?id=' + site, undefined, owner)).json();
  assert.equal(versions.revisions[0].approvalManaged, true);
  assert.equal((await request(instance, '/api/publish', { id: draft.id, generation: 0, confirm: true }, owner)).status, 409);

  const saved = await request(instance, '/api/hub/changes/decision', decision, owner);
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).status, 'applied');
  assert.equal(await (await request(instance, '/s/' + site + '/')).text(), files[0].html);
  const history = await (await request(instance, '/api/hub/changes?site=' + site, undefined, owner)).json();
  assert.equal(history.changes[0].public, true);
});

test('Images statiques embarquées : PNG accepté, URL distante et type déguisé refusés', () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR42mP4DwABAQEAG7buVgAAAABJRU5ErkJggg==';
  const page = src => pack([{ ...fixture[0], html: fixture[0].html.replace('</main>',
    '<img src="' + src + '" alt="Visuel du test"></main>') }]);
  assert.equal(audit(page('data:image/png;base64,' + png)).ok, true);
  assert.equal(audit(page('https://assets.invalid/image.png')).ok, false);
  assert.equal(audit(page('data:image/jpeg;base64,' + png)).ok, false);
  assert.equal(audit(page('data:image/svg+xml;base64,' + png)).ok, false);
});

test('Dépôt privé : seuls les liens enregistrés pour l’exploitant du projet sont admis', async () => {
  const instance = database();
  for (const migration of ['0004_revenue.sql', '0005_payment_context.sql']) {
    instance.sqlite.exec(readFileSync(new URL('../migrations/' + migration, import.meta.url), 'utf8'));
  }
  const key = await keyFor(instance);
  const checkout = 'https://www.paypal.com/ncp/payment/TEST123';
  const files = [{ ...fixture[0], html: fixture[0].html.replace('</main>', `<noscript><a href="${checkout}">Payer</a></noscript></main>`) }];
  const create = { title: 'Projet local', base: 'new', request_id: 'payment-project-1', site: 'test', files, review: await report(files) };
  const withoutProfile = await call(instance, 'studio_deposit_draft', create, key);
  assert.equal(withoutProfile.status, 409);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM sites').get().n, 0);

  for (const site of ['test', 'autre']) {
    assert.equal((await request(instance, '/api/sites', { id: site, name: site }, instance.ADMIN_TOKEN)).status, 201);
  }
  const profile = { checkout, scope: 'client', operator: 'Société fictive', channel: 'csv', autoDrafts: false };
  assert.equal((await request(instance, '/api/revenue/config', { site: 'test', ...profile }, instance.ADMIN_TOKEN)).status, 200);
  const wrong = await call(instance, 'studio_deposit_draft', { ...create, base: 'empty', site: 'autre' }, key);
  assert.equal(wrong.status, 409);
  const saved = await call(instance, 'studio_deposit_draft', { ...create, base: 'empty' }, key);
  assert.equal(saved.status, 'draft');
  assert.equal((await call(instance, 'studio_revision', { site: 'test', revision: saved.id }, key)).sha256, saved.sha256);
  assert.equal((await (await request(instance, '/api/revision?id=' + saved.id, undefined, instance.ADMIN_TOKEN)).json()).studioReview.candidate_sha256, saved.sha256);
  const invitation = await (await request(instance, '/api/invite', { id: saved.id }, instance.ADMIN_TOKEN)).json();
  const guest = await (await request(instance, '/api/review', undefined, invitation.token)).json();
  assert.equal(Object.hasOwn(guest, 'studioReview'), false);
  assert.equal((await request(instance, '/s/test/')).status, 404);
  assert.equal(instance.sqlite.prepare('SELECT count(*) AS n FROM revisions').get().n, 1);
});

test('Connaissance : candidate persistée, cas négatif, qualification et expiration', async () => {
  const instance = database();
  const generated = await keyFor(instance);
  const date = new Date().toISOString().slice(0, 10);
  const input = {
    role: 'X-TEST-VISUEL', title: 'Observation de démonstration',
    insight: 'Observer et confronter les résultats pour les fenêtres de test.',
    applies_to: 'Uniquement à ce jeu de données.', limit: 'Aucune généralisation à une mesure réelle.',
    sources: [
      { url: 'https://www.w3.org/TR/', title: 'Source de test W3C', version: 'test', checked: date },
      { url: 'https://playwright.dev/docs/test-snapshots', title: 'Source de test Playwright', version: 'test', checked: date },
    ],
  };
  const candidate = await call(instance, 'studio_record_lesson', input, generated);
  assert.equal(candidate.status, 'candidate');
  const read = { roles: [input.role] };
  assert.equal((await call(instance, 'studio_read_lessons', read, generated)).lessons.length, 0);
  assert.equal((await call(instance, 'studio_read_lessons', { ...read, include_candidates: true }, generated)).lessons.length, 1);
  const qualified = await call(instance, 'studio_record_lesson', { ...input, test: {
    result: 'pass', sha256: await sha('synthetic test result'), artifact: 'fixtures/report.json', reviewer: 'qa-04',
    scenario: 'Tester un exemple synthétique et comparer son résultat.',
    observation: 'La différence attendue a bien été observée sur la fixture.',
    failure_example: 'La variante avec objet déplacé est refusée par le test.',
  } }, generated);
  assert.equal(qualified.status, 'qualified');
  assert.equal((await call(instance, 'studio_read_lessons', read, generated)).lessons[0].id, qualified.id);
  instance.sqlite.prepare('UPDATE studio_lessons SET expires = 0 WHERE id = ?').run(qualified.id);
  assert.equal((await call(instance, 'studio_read_lessons', read, generated)).lessons.length, 0);
  assert.equal((await call(instance, 'studio_due_lessons', {}, generated)).due[0].role, input.role);
});

test('Migration additive préserve les sites et les révisions existants', async () => {
  const instance = env();
  instance.sqlite.prepare('INSERT INTO sites(id,name) VALUES(?,?)').run('legacy', 'Projet existant');
  const id = 'a'.repeat(32);
  const body = pack(fixture);
  instance.sqlite.prepare('INSERT INTO revisions(id,site,created,body,hash) VALUES(?,?,?,?,?)')
    .run(id, 'legacy', 1, body, await sha(body));
  instance.sqlite.exec(readFileSync(new URL('../migrations/0003_studio.sql', import.meta.url), 'utf8'));
  const linked = await keyFor(instance);
  const result = await call(instance, 'studio_revision', { site: 'legacy', revision: id }, linked);
  assert.deepEqual(result.files, fixture);
  assert.equal(result.review, null);
});
