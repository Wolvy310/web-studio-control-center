import { audit, equal, MAX_BYTES, pack, revisionId, sha, slug, token } from './core.js';
import { isDigest, isRole, nonBlank, qualify, reportFormat } from './studio-quality.js';
import { assertCheckoutProfile, growthHealth, growthTargets, readRevenue, revenueVersion } from './revenue.js';
import { getHub, hubAvailable, recordHubAudit } from './hub.js';
import { allowedRequirements } from './readiness.js';
import { listSiteChanges, siteApprovalsAvailable, stageSiteChange } from './site-approvals.js';
import { hubMaintenanceAvailable, maintenanceChecks, readHubMaintenance, stageHubChange } from './hub-maintenance.js';
import { archiveConflict, requireWorkspaceSite, siteLifecycleAvailable, workspaceSite } from './site-lifecycle.js';

const versions = ['2025-11-25', '2025-06-18', '2025-03-26'];
const day = 86400000;
const headers = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};
const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...headers, ...extra } });
const problem = (message, status = 400) => Object.assign(new Error(message), { status });
const select = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
const rows = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
const secretFrom = request => request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
const challenge = { 'WWW-Authenticate': 'Bearer realm="Web Studio Control Center"' };

function assert(ok, message, status = 400) {
  if (!ok) throw problem(message, status);
}

function connection(db) {
  return select(db, 'SELECT secret_hash, updated FROM studio_connection WHERE slot = 1');
}

export async function activeStudioGrant(db, credential) {
  const active = await connection(db);
  if (!active) return null;
  return await equal(credential, active.secret_hash) ? active : null;
}

// Only called after the owner has authenticated and approved an OAuth request.
export async function ownerStudioGrant(db) {
  const active = await connection(db);
  if (active) return active.secret_hash;
  await db.prepare(`INSERT INTO studio_connection(slot,secret_hash,updated) VALUES(1,?,?)
    ON CONFLICT(slot) DO NOTHING`).bind(await sha(token()), Date.now()).run();
  return (await connection(db))?.secret_hash ?? null;
}

// Called only after the existing owner and origin checks.
export async function administerStudioLink(request, db, body) {
  if (request.method === 'GET') {
    const active = await connection(db);
    return { connectedKey: !!active, updated: active?.updated ?? null };
  }
  assert(request.method === 'POST' && body?.confirm === true, 'Confirmation requise.');
  if (body.action === 'revoke') {
    await db.prepare('DELETE FROM studio_connection WHERE slot = 1').run();
    return { connectedKey: false };
  }
  assert(body.action === 'rotate', 'Action de liaison invalide.');
  const secret = token();
  await db.prepare(`INSERT INTO studio_connection(slot,secret_hash,updated) VALUES(1,?,?)
    ON CONFLICT(slot) DO UPDATE SET secret_hash=excluded.secret_hash, updated=excluded.updated`)
    .bind(await sha(secret), Date.now()).run();
  return { connectedKey: true, key: secret };
}

async function requestPayload(request) {
  assert(request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json'),
    'Corps JSON requis.', 415);
  const reader = request.body?.getReader();
  assert(reader, 'Corps JSON requis.');
  const limit = MAX_BYTES + 64000;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      assert(size <= limit, 'Requête trop volumineuse.', 413);
      text += decoder.decode(value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

const latest = (db, site) => select(db,
  'SELECT id FROM revisions WHERE site = ? ORDER BY created DESC, rowid DESC LIMIT 1', site);
const projectUrl = (site) => '/?site=' + encodeURIComponent(site);

async function studioHub(db, site, filters) {
  const { audits, ...hub } = await getHub(db, site, filters);
  return { ...hub, audits: audits.slice(0, 5).map(({ findings, ...summary }) => summary) };
}

async function getSite(db, opts) {
  assert(slug(opts.site), 'Identifiant de site invalide.');
  const stored = await workspaceSite(db, opts.site);
  if (!stored) return { site: null, revisions: [] };
  const { id, name, active, health, generation } = stored;
  const site = { id, name, active, health, generation };
  const revisions = await rows(db, `SELECT r.id, r.created, r.hash, v.verdict,
      (q.revision IS NOT NULL) AS hasStudioReview FROM revisions r
    LEFT JOIN reviews v ON v.revision = r.id
    LEFT JOIN studio_draft_reviews q ON q.revision = r.id
    WHERE r.site = ? ORDER BY r.created DESC, r.rowid DESC`, opts.site);
  const project = { site, latest: revisions[0]?.id ?? null, revisions };
  try {
    const revenue = await select(db, `SELECT site FROM revenue_settings WHERE site=?
      UNION ALL SELECT site FROM revenue_entries WHERE site=? AND channel IN ('csv','stripe') LIMIT 1`, site.id, site.id);
    if (revenue) project.revenue = await readRevenue(db, site.id);
  } catch {
    project.revenue = { available: false, reason: 'Agrégats indisponibles pour ce projet.' };
  }
  try {
    if (await hubAvailable(db)) project.hub = await studioHub(db, site.id);
  } catch {
    project.hub = { available: false, reason: 'Données du hub temporairement indisponibles.' };
  }
  return project;
}

async function status(db, _opts, env) {
  let revenue;
  try {
    const [health, targets] = await Promise.all([growthHealth(db), growthTargets(db)]);
    revenue = { available: true, maintenance: health.last, payments: health.payments, targets: targets.sites.map((site) => site.id) };
  } catch {
    revenue = { available: false };
  }
  const hub = await hubAvailable(db).catch(() => false);
  const [approvals, maintenance, trashAvailable] = await Promise.all([
    siteApprovalsAvailable(db).catch(() => false),
    hubMaintenanceAvailable(db).then(ready => ready ? readHubMaintenance(env) : null).catch(() => null),
    siteLifecycleAvailable(db).catch(() => false),
  ]);
  return { connected: true, staticOnly: true, publication: 'owner', reportFormat, version: revenueVersion, revenue,
    ...(hub ? { hub: { available: true, projectField: 'hub', auditTool: 'studio_record_audit', auditFormat: 'web-studio-hub-audit-1',
      approvals, trashAvailable, maintenance: maintenance ? { commit: maintenance.commit, latestAudit: maintenance.audits[0]?.id ?? null,
        deploymentReady: maintenance.deployment.ready } : null } } : {}) };
}

async function readRevision(db, opts) {
  assert(slug(opts.site) && revisionId(opts.revision), 'Site ou version invalide.');
  await requireWorkspaceSite(db, opts.site);
  const revision = await select(db, `SELECT r.id, r.site, r.hash, r.body, q.report
    FROM revisions r LEFT JOIN studio_draft_reviews q ON q.revision = r.id
    WHERE r.id = ? AND r.site = ?`, opts.revision, opts.site);
  assert(revision, 'Version introuvable.', 404);
  const files = JSON.parse(revision.body);
  assert(pack(files) === revision.body && await sha(revision.body) === revision.hash,
    'Empreinte de version invalide.', 409);
  return {
    id: revision.id, site: revision.site, sha256: revision.hash,
    files, audit: audit(revision.body), review: revision.report ? JSON.parse(revision.report) : null,
  };
}

async function checkPages(files) {
  let content;
  try { content = pack(files); } catch (error) { throw problem(error.message); }
  const result = audit(content);
  return { content, sha256: await sha(content), audit: result };
}

async function checkDraft(_db, opts) {
  const candidate = await checkPages(opts.files);
  return { sha256: candidate.sha256, audit: candidate.audit, reviewFormat: reportFormat };
}

async function depositDraft(db, opts) {
  assert(slug(opts.site) && typeof opts.base === 'string' &&
    (opts.base === 'new' || opts.base === 'empty' || revisionId(opts.base)), 'Site ou version de départ invalide.');
  if (opts.base === 'new') assert(nonBlank(opts.title, 1, 80), 'Nom du nouveau site requis.');
  assert(nonBlank(opts.request_id, 12, 72) && /^[a-zA-Z0-9-]+$/.test(opts.request_id),
    'Identifiant de demande stable requis.');
  const site = await select(db, 'SELECT * FROM sites WHERE id = ?', opts.site);
  assert(!site?.trashed_at, 'Site introuvable.', 404);
  const content = await checkPages(opts.files);
  const report = JSON.stringify(opts.review ?? null);
  assert(new TextEncoder().encode(report).length <= 48000, 'Registre des audits trop volumineux.');
  const issues = qualify(opts.review, content.sha256, opts.files.map(file => file.name));
  assert(content.audit.ok && !issues.length, JSON.stringify({
    message: 'Dépôt refusé. Corriger le contenu ou compléter sa revue.',
    errors: [...content.audit.errors, ...issues],
  }), 409);

  const id = (await sha('studio-draft:' + opts.site + ':' + opts.request_id)).slice(0, 32);
  const existing = await select(db, `SELECT r.hash, q.report FROM revisions r
    LEFT JOIN studio_draft_reviews q ON q.revision = r.id WHERE r.id = ? AND r.site = ?`, id, opts.site);
  if (existing) {
    assert(existing.hash === content.sha256 && existing.report === report,
      'Identifiant de demande déjà utilisé pour un autre contenu ou dossier.', 409);
    return { id, sha256: content.sha256, status: 'draft', reused: true, url: projectUrl(opts.site) };
  }

  const base = (await latest(db, opts.site))?.id ?? null;
  assert(opts.base === 'new' ? !site : site && (opts.base === 'empty' ? !base : base === opts.base),
    'Le projet a changé. Relire le site et reprendre à partir de sa version la plus récente.', 409);
  const checkout = await assertCheckoutProfile(db, opts.site, opts.files);
  const paymentGuard = checkout ? ' AND EXISTS(SELECT 1 FROM revenue_settings WHERE site=? AND scope IS NOT NULL AND checkout=?)' : '';

  const at = Date.now();
  const statements = [];
  if (opts.base === 'new') {
    // A competing creation fails the unique constraint and rolls back the full batch.
    statements.push(db.prepare('INSERT INTO sites(id,name) VALUES(?,?)').bind(opts.site, opts.title.trim()));
  }
  statements.push(
    db.prepare(`INSERT INTO revisions(id,site,created,body,hash)
      SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM sites WHERE id=?)
        AND (SELECT id FROM revisions WHERE site=? ORDER BY created DESC,rowid DESC LIMIT 1) IS ?${paymentGuard}`)
      .bind(id, opts.site, at, content.content, content.sha256, opts.site, opts.site, base, ...(checkout ? [opts.site, checkout] : [])),
    db.prepare('INSERT INTO studio_draft_reviews(revision,report) VALUES(?,?)').bind(id, report),
    db.prepare('INSERT INTO events(site,kind,detail,created) VALUES(?,?,?,?)')
      .bind(opts.site, 'brouillon studio', id, at),
  );
  try {
    await db.batch(statements);
  } catch (error) {
    if (archiveConflict(error)) throw problem('Ce site a été placé dans la corbeille.', 409);
    const saved = await select(db, `SELECT r.hash, q.report FROM revisions r JOIN studio_draft_reviews q
      ON q.revision=r.id WHERE r.id=? AND r.site=?`, id, opts.site);
    if (saved?.hash === content.sha256 && saved.report === report) {
      return { id, sha256: content.sha256, status: 'draft', reused: true, url: projectUrl(opts.site) };
    }
    throw problem('Projet modifié ou quota atteint. Relire les versions avant de réessayer.', 409);
  }
  return { id, sha256: content.sha256, status: 'draft', reused: false, url: projectUrl(opts.site) };
}

function sourceRecord(value, at) {
  assert(value && nonBlank(value.url, 12, 500) && nonBlank(value.title, 3, 160) &&
    nonBlank(value.version, 1, 80), 'Source, titre et version requis.');
  let url;
  try { url = new URL(value.url); } catch { throw problem('URL de source invalide.'); }
  assert(url.protocol === 'https:' && !url.username && !url.password && !url.search &&
    url.hostname.includes('.') && !url.hostname.endsWith('.local'), 'Source HTTPS publique requise.');
  const checked = typeof value.checked === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.checked)
    ? Date.parse(value.checked) : NaN;
  assert(Number.isFinite(checked) && checked <= at && at - checked < 8 * day,
    'Date exacte de consultation récente requise.');
  return { url: url.href, title: value.title, version: value.version, checked: value.checked };
}

async function recordLesson(db, opts) {
  const at = Date.now();
  assert(isRole(opts.role) && nonBlank(opts.title, 8, 160) && nonBlank(opts.insight, 24, 1800) &&
    nonBlank(opts.applies_to, 10, 500) && nonBlank(opts.limit, 10, 500), 'Fiche de compétence incomplète.');
  assert(Array.isArray(opts.sources) && opts.sources.length > 0 && opts.sources.length <= 6,
    'Références nécessaires.');
  const sources = opts.sources.map(source => sourceRecord(source, at));
  const proof = opts.test;
  const domains = new Set(sources.map(source => new URL(source.url).hostname.replace(/^www\./, '')));
  const qualified = domains.size >= 2 && proof?.result === 'pass' && isDigest(proof.sha256) &&
    nonBlank(proof.artifact, 5, 200) && nonBlank(proof.scenario, 20, 600) &&
    nonBlank(proof.observation, 20, 600) && nonBlank(proof.failure_example, 16, 600) &&
    isRole(proof.reviewer) && proof.reviewer !== opts.role;
  const status = qualified ? 'qualified' : 'candidate';
  const freshness = Math.min(90, Math.max(1, Number.isInteger(opts.ttl_days) ? opts.ttl_days : 30));
  const body = JSON.stringify({ role: opts.role, title: opts.title, insight: opts.insight,
    applies_to: opts.applies_to, limit: opts.limit, sources, test: qualified ? {
      result: proof.result, sha256: proof.sha256, artifact: proof.artifact, scenario: proof.scenario,
      observation: proof.observation, failure_example: proof.failure_example, reviewer: proof.reviewer,
    } : null });
  const id = await sha(body);
  const expires = at + freshness * day;
  await db.prepare(`INSERT INTO studio_lessons(id,role,status,body,checked,expires) VALUES(?,?,?,?,?,?)
    ON CONFLICT(id) DO NOTHING`).bind(id, opts.role, status, body, at, expires).run();
  const saved = await select(db, 'SELECT status,expires FROM studio_lessons WHERE id=?', id);
  return { id, status: saved.status, expires: saved.expires };
}

async function readLessons(db, opts) {
  assert(Array.isArray(opts.roles) && opts.roles.length > 0 && opts.roles.length <= 16 &&
    opts.roles.every(isRole), 'Un à seize identifiants de compétence requis.');
  const ids = [...new Set(opts.roles)];
  const results = await rows(db, `SELECT id,role,status,body,expires FROM (
    SELECT id,role,status,body,expires,ROW_NUMBER() OVER (PARTITION BY role ORDER BY checked DESC,id) AS position
    FROM studio_lessons WHERE role IN (${ids.map(() => '?').join(',')})
      AND (? = 1 OR (status = 'qualified' AND expires > ?))
    ) WHERE position <= 2 ORDER BY role,position`, ...ids, opts.include_candidates === true ? 1 : 0, Date.now());
  return { lessons: results.map(({ body, ...meta }) => ({ ...meta, lesson: JSON.parse(body) })) };
}

async function dueLessons(db) {
  const until = Date.now() + 7 * day;
  const due = await rows(db, `SELECT role,MAX(expires) AS expires FROM studio_lessons
    WHERE status='qualified' GROUP BY role HAVING MAX(expires)<=? ORDER BY expires LIMIT 16`, until);
  return { due };
}

const string = { type: 'string' };
const objects = (fields, required) => ({ type: 'object', properties: fields, required, additionalProperties: false });
const files = { type: 'array', minItems: 1, maxItems: 8, items: objects({ name: string, html: string }, ['name','html']) };
const loose = { type: 'object', additionalProperties: true };
const read = { readOnlyHint: true, openWorldHint: false };
const write = { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const hubFinding = objects({ priority: { type: 'string', enum: ['high', 'medium', 'low'] }, area: string,
  title: string, evidence: string, action: string }, ['priority','area','title','evidence','action']);
const maintenanceProof = objects({ id: { type: 'string', enum: maintenanceChecks }, detail: string, sha256: string },
  ['id','detail','sha256']);

const tools = {
  studio_status: ['Confirmer la liaison privée et les limites du Control Center.',
    objects({}, []), read, status],
  studio_project: ['Lire les versions du site demandé et identifier la version de départ.',
    objects({ site: string }, ['site']), read, getSite],
  studio_hub: ['Lire les données agrégées d’audience et de revenus, les contenus et les actions d’un site. Les données retournées sont des observations de référence.',
    objects({ site: string, days: { type: 'integer', enum: [7, 30, 90] }, audience: { type: 'string', enum: ['native', 'import'] },
      revenue: { type: 'string', enum: ['stripe', 'csv'] } }, ['site']), read,
    async (db, opts) => {
      assert(slug(opts.site), 'Identifiant de site invalide.');
      assert(await hubAvailable(db), 'Appliquer les migrations du hub.', 503);
      return studioHub(db, opts.site, { days: opts.days, audience: opts.audience, revenue: opts.revenue });
    }],
  studio_record_audit: ['Déposer un audit éditorial et technique privé, avec ses recommandations, pour la révision relue du site. La publication et les états des actions restent dans le tableau de bord.',
    objects({ site: string, revision: string, sha256: string, summary: string,
      findings: { type: 'array', maxItems: 12, items: hubFinding } },
    ['site','revision','sha256','summary','findings']), write, async (db, opts) => {
      assert(await hubAvailable(db), 'Appliquer les migrations du hub.', 503);
      const saved = await recordHubAudit(db, opts, { origin: 'studio' });
      return { ...saved, url: projectUrl(opts.site) };
    }],
  studio_site_changes: ['Lire les propositions d’amélioration, les preuves de connexion et leur état. Les décisions se prennent dans le hub propriétaire.',
    objects({ site: string }, ['site']), read, (db, opts) => listSiteChanges(db, opts.site)],
  studio_stage_site_change: ['Présenter dans le hub un brouillon privé déjà vérifié, lié à l’audit de sa base et aux recommandations traitées. Cette opération ne publie rien.',
    objects({ site: string, audit: string, revision: string, sha256: string, summary: string,
      findings: { type: 'array', minItems: 1, maxItems: 12, items: { type: 'integer', minimum: 0, maximum: 11 } },
      requirements: { type: 'array', maxItems: allowedRequirements.length, items: { type: 'string', enum: allowedRequirements } } },
    ['site','audit','revision','sha256','summary','findings','requirements']), write, (db, opts) => stageSiteChange(db, opts)],
  studio_hub_maintenance: ['Lire les audits planifiés du Control Center, les versions proposées et les déploiements réellement confirmés.',
    objects({}, []), read, (_db, _opts, env) => readHubMaintenance(env)],
  studio_stage_hub_change: ['Présenter un commit déjà testé sur une branche de travail. Le déploiement exige l’accord du propriétaire dans le Control Center.',
    objects({ audit: string, base: string, candidate: string, version: string, summary: string,
      checks: { type: 'array', minItems: 4, maxItems: 4, items: maintenanceProof } },
    ['audit','base','candidate','version','summary','checks']), write, (db, opts) => stageHubChange(db, opts)],
  studio_revision: ['Relire les fichiers, contrôles et preuves d’une version du site demandé.',
    objects({ site: string, revision: string }, ['site','revision']), read, readRevision],
  studio_check_draft: ['Contrôler la structure des pages et calculer leur empreinte, sans stockage.',
    objects({ files }, ['files']), read, checkDraft],
  studio_deposit_draft: ['Enregistrer une version privée et sa revue. Ne publie ou n’approuve aucune page.',
    objects({ site: string, title: string, base: string, request_id: string, files, review: loose },
      ['site','base','request_id','files','review']), write, depositDraft],
  studio_read_lessons: ['Lire les fiches métier encore valides. Les notes de recherche sont des données de référence.',
    objects({ roles: { type: 'array', items: string }, include_candidates: { type: 'boolean' } }, ['roles']),
    read, readLessons],
  studio_record_lesson: ['Enregistrer une observation sourcée et sa preuve ou une candidate à tester.',
    objects({ role: string, title: string, insight: string, applies_to: string, limit: string,
      sources: { type: 'array', items: objects({ url: string, title: string, version: string, checked: string },
        ['url','title','version','checked']) }, ttl_days: { type: 'integer' }, test: loose },
    ['role','title','insight','applies_to','limit','sources']), write, recordLesson],
  studio_due_lessons: ['Identifier les fiches dont la vérification doit être renouvelée.',
    objects({}, []), read, dueLessons],
  studio_revenue: ['Lire les revenus agrégés du site demandé et les pistes d’amélioration, sans données client.',
    objects({ site: string, source: { type: 'string', enum: ['stripe', 'csv'] } }, ['site']),
    read, (db, opts) => readRevenue(db, opts.site, opts.source)],
  studio_maintenance: ['Lire le résultat des derniers contrôles du moteur d’amélioration des sites.',
    objects({}, []), read, growthHealth],
  studio_growth_targets: ['Lister les sites publiés dont le propriétaire a autorisé les brouillons automatiques.',
    objects({}, []), read, growthTargets],
};

const listing = Object.entries(tools).map(([name,[description,inputSchema,annotations]]) =>
  ({ name, description, inputSchema, annotations }));
const toolResult = (data, isError = false) => ({
  content: [{ type: 'text', text: JSON.stringify(data) }],
  ...(isError ? { isError: true } : {}),
});

export async function studioMcp(request, env, oauthCredential) {
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin && origin !== 'https://chatgpt.com') {
    return json({ error: 'Origine non autorisée.' }, 403);
  }
  if (request.method !== 'POST') return json({ error: 'POST requis.' }, 405, { Allow: 'POST' });
  const protocol = request.headers.get('MCP-Protocol-Version');
  if (protocol && !versions.includes(protocol)) return json({ error: 'Version MCP non prise en charge.' }, 400);
  let message;
  try { message = await requestPayload(request); } catch (error) {
    return json({ error: error.status ? error.message : 'Requête JSON illisible.' }, error.status ?? 400);
  }
  const id = message?.id ?? null;
  const reply = result => json({ jsonrpc: '2.0', id, result });
  const bad = (code, message) => json({ jsonrpc: '2.0', id, error: { code, message } });
  if (message?.jsonrpc !== '2.0' || typeof message.method !== 'string' ||
      (id !== null && typeof id !== 'string' && typeof id !== 'number')) {
    return bad(-32600, 'Requête JSON-RPC invalide.');
  }
  if (message.method.startsWith('notifications/') && id === null) return new Response(null, { status: 202 });
  if (id === null) return bad(-32600, 'Identifiant de requête requis.');
  if (message.method === 'initialize') {
    const requested = message.params?.protocolVersion;
    return reply({ protocolVersion: versions.includes(requested) ? requested : versions[0],
      capabilities: { tools: {} }, serverInfo: { name: 'web-studio-control-center', version: revenueVersion } });
  }
  if (message.method === 'ping') return reply({});
  if (message.method === 'tools/list') return reply({ tools: listing });
  if (message.method !== 'tools/call') return bad(-32601, 'Méthode inconnue.');

  const supplied = secretFrom(request);
  if (!supplied && !oauthCredential) return json({ error: 'Clé de liaison requise.' }, 401, challenge);
  try {
    const active = await activeStudioGrant(env.DB, oauthCredential ?? await sha(supplied));
    if (!active) {
      return json({ error: 'Clé de liaison invalide ou révoquée.' }, 401, challenge);
    }
    const options = message.params;
    if (!options || !Object.hasOwn(tools, options.name) ||
        (options.arguments !== undefined && (!options.arguments || typeof options.arguments !== 'object' ||
          Array.isArray(options.arguments)))) {
      return bad(-32602, 'Outil ou arguments inconnus.');
    }
    return reply(toolResult(await tools[options.name][3](env.DB, options.arguments ?? {}, env)));
  } catch (error) {
    if (archiveConflict(error)) return reply(toolResult({ error: 'Ce site a été placé dans la corbeille.', status: 409 }, true));
    return reply(toolResult({ error: error.status ? error.message : 'Opération indisponible. Vérifier la connexion et les migrations.',
      status: error.status ?? 503 }, true));
  }
}
