import { audit, pack, revisionId, sha, slug } from './core.js';
import { allowedRequirements, getReadiness, readinessPublicationGuard } from './readiness.js';
import { assertCheckoutProfile } from './revenue.js';
import { requireWorkspaceSite } from './site-lifecycle.js';
import { isDigest, qualify, qualifyProjectProof } from './studio-quality.js';

const select = (db, sql, ...bindings) => db.prepare(sql).bind(...bindings).first();
const problem = (message, status = 400) => Object.assign(new Error(message), { status });
const newest = (site, exclude) => `(SELECT id FROM revisions WHERE site=${site}${exclude ? ` AND id<>${exclude}` : ''}
  ORDER BY created DESC, rowid DESC LIMIT 1)`;
const projectSources = `JOIN hub_audits a ON a.site=s.id
  JOIN revisions b ON b.site=s.id AND b.id=a.revision AND b.hash=a.candidate_sha256
  JOIN revisions r ON r.site=s.id
  JOIN studio_draft_reviews q ON q.revision=r.id`;
const sameDraft = `s.active IS NOT r.id AND r.hash<>b.hash
  AND r.id=${newest('s.id')} AND b.id=${newest('s.id', 'r.id')}`;
const currentSnapshot = `EXISTS(SELECT 1 FROM sites s ${projectSources}
  WHERE s.id=site_changes.site AND s.generation=site_changes.generation AND s.active IS site_changes.active_at_stage
    AND a.id=site_changes.audit AND b.id=site_changes.base AND b.hash=site_changes.base_sha256
    AND r.id=site_changes.revision AND r.hash=site_changes.sha256 AND ${sameDraft})`;

export async function siteApprovalsAvailable(db) {
  const found = await select(db, "SELECT 1 AS ready FROM sqlite_master WHERE type='table' AND name='site_changes'");
  return found?.ready === 1;
}

export async function hasSiteChangeForRevision(db, site, revision) {
  if (!await siteApprovalsAvailable(db)) return false;
  return !!await select(db, 'SELECT id FROM site_changes WHERE site=? AND revision=?', site, revision);
}

async function requireSiteApprovals(db, site) {
  if (!slug(site)) throw problem('Site invalide.');
  if (!await siteApprovalsAvailable(db)) throw problem('Le suivi des propositions requiert la migration du Control Center.', 503);
  await requireWorkspaceSite(db, site);
}

export async function pendingSiteChangeCounts(db) {
  if (!await siteApprovalsAvailable(db)) return new Map();
  const { results } = await db.prepare(`SELECT site,count(*) AS pending FROM site_changes
    WHERE status='pending' AND ${currentSnapshot}
      AND NOT EXISTS(SELECT 1 FROM reviews WHERE revision=site_changes.revision AND verdict='reject')
    GROUP BY site`).all();
  return new Map(results.map(row => [row.site, row.pending]));
}

function parsed(value) {
  try { return JSON.parse(value); } catch { return null; }
}

async function qualifiedFiles(candidate, { site, base, candidateHash, requirements }) {
  if (candidate.verdict === 'reject') throw problem('La revue de cette version est défavorable.', 409);
  const files = parsed(candidate.body);
  let canonical;
  try { canonical = pack(files); } catch { canonical = null; }
  if (canonical !== candidate.body || !canonical || await sha(canonical) !== candidateHash || !audit(canonical).ok) {
    throw problem('L’intégrité ou l’audit structurel du candidat ne permet pas sa publication.', 409);
  }
  const review = parsed(candidate.report);
  if (qualify(review, candidateHash, files.map(file => file.name)).length) {
    throw problem('La proposition requiert une revue favorable complète pour ce candidat.', 409);
  }
  const proof = review.project_proof;
  if (proof?.cible !== 'service' || qualifyProjectProof(proof, { site, base, candidateHash }).length) {
    throw problem('Le dossier de livraison du service doit correspondre au candidat et à sa base auditée.', 409);
  }
  if (proof.exigences.some(item => allowedRequirements.includes(item.id) && !requirements.includes(item.id))) {
    throw problem('Renseignez aussi les connexions requises par le dossier de livraison.', 409);
  }
  return files;
}

const readChanges = `SELECT site_changes.*, s.active AS site_active, a.findings AS audit_findings,
    ${currentSnapshot} AS current, CASE WHEN site_changes.status='pending' AND s.generation=site_changes.generation
      AND s.active IS site_changes.active_at_stage AND site_changes.revision=${newest('s.id')}
      THEN r.body ELSE NULL END AS body, q.report, v.verdict
  FROM site_changes JOIN sites s ON s.id=site_changes.site
  JOIN hub_audits a ON a.id=site_changes.audit
  JOIN revisions r ON r.id=site_changes.revision
  LEFT JOIN studio_draft_reviews q ON q.revision=r.id
  LEFT JOIN reviews v ON v.revision=r.id`;

const changeById = (db, site, id) => select(db, `${readChanges} WHERE site_changes.site=? AND site_changes.id=?`, site, id);
const contextFor = (row, requirements) => ({ site: row.site, base: row.base, candidateHash: row.sha256, requirements });

async function checksFor(db, row, requirements) {
  try {
    const files = await qualifiedFiles(row, contextFor(row, requirements));
    return await getReadiness(db, row.site, files, requirements);
  } catch (error) {
    if (error.status !== 409) throw error;
    return { ready: false, checks: [{ id: 'review', status: 'blocked', label: 'Dossier de livraison', detail: error.message }] };
  }
}

async function present(db, row) {
  const requirements = JSON.parse(row.requirements);
  const auditFindings = JSON.parse(row.audit_findings);
  const status = row.status === 'pending' && !row.current ? 'stale' : row.status;
  const active = row.site_active === row.revision;
  return {
    id: row.id, audit: row.audit, base: row.base, baseSha256: row.base_sha256, activeAtStage: row.active_at_stage,
    revision: row.revision, sha256: row.sha256, summary: row.summary,
    findings: JSON.parse(row.findings).map(index => ({ ...auditFindings[index], index, id: `audit-${row.audit}-${index}` })),
    requirements, created: row.created, decided: row.decided, status,
    readiness: status === 'pending' ? await checksFor(db, row, requirements) : { ready: false, checks: [] },
    public: active, url: active ? `/s/${row.site}/` : null,
  };
}

export async function listSiteChanges(db, site) {
  await requireSiteApprovals(db, site);
  const info = await select(db, `SELECT id AS site, active, generation, ${newest('sites.id')} AS latest FROM sites WHERE id=?`, site);
  if (!info) throw problem('Site introuvable.', 404);
  const { results } = await db.prepare(`${readChanges} WHERE site_changes.site=? ORDER BY site_changes.created DESC, site_changes.id`)
    .bind(site).all();
  return { ...info, changes: await Promise.all(results.map(item => present(db, item))) };
}

function normalizeStage(input) {
  const { site, audit: auditId, revision, sha256, summary, requirements, findings } = input ?? {};
  if (!slug(site) || !isDigest(auditId) || !revisionId(revision) || !isDigest(sha256)) {
    throw problem('Site, audit, version et empreinte du candidat requis.');
  }
  if (!Array.isArray(findings) || !findings.length || findings.length > 12 || new Set(findings).size !== findings.length ||
      !findings.every(index => Number.isInteger(index) && index >= 0 && index < 12)) {
    throw problem('Sélectionnez une à douze recommandations distinctes de cet audit.');
  }
  if (!Array.isArray(requirements) || requirements.length > allowedRequirements.length ||
      new Set(requirements).size !== requirements.length || !requirements.every(name => allowedRequirements.includes(name))) {
    throw problem('Déclarez les connexions requises parmi celles suivies dans le hub.');
  }
  if (typeof summary !== 'string' || !summary.trim() || summary.length > 400 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(summary)) {
    throw problem('Décrivez les modifications proposées en 400 caractères au maximum.');
  }
  return { site, audit: auditId, revision, sha256, summary: summary.trim().replace(/\s+/gu, ' '),
    requirements: [...requirements].sort(), findings: [...findings].sort((a, b) => a - b) };
}

export async function stageSiteChange(db, input, { at = Date.now() } = {}) {
  const plan = normalizeStage(input);
  const { site, audit: auditId, revision, sha256, summary, findings, requirements } = plan;
  await requireSiteApprovals(db, site);
  const previous = await select(db, `${readChanges} WHERE site_changes.site=? AND site_changes.revision=?`, site, revision);
  if (previous) {
    if (previous.audit !== auditId || previous.sha256 !== sha256 || previous.summary !== summary ||
        previous.findings !== JSON.stringify(findings) || previous.requirements !== JSON.stringify(requirements)) {
      throw problem('Cette version est déjà liée à une proposition différente.', 409);
    }
    return { ...await present(db, previous), reused: true };
  }

  const candidate = await select(db, `SELECT s.active, s.generation, b.id AS base, a.findings, b.hash AS base_hash,
      r.body, q.report, v.verdict FROM sites s ${projectSources} LEFT JOIN reviews v ON v.revision=r.id
    WHERE s.id=? AND a.id=? AND r.id=? AND r.hash=? AND ${sameDraft}`, site, auditId, revision, sha256);
  if (!candidate) throw problem('L’audit doit porter sur la base de la dernière version de ce site. Vérifiez les révisions et leurs empreintes.', 409);
  if (!findings.every(index => index < JSON.parse(candidate.findings).length)) {
    throw problem('La proposition inclut une recommandation absente de cet audit.');
  }
  await qualifiedFiles(candidate, { site, base: candidate.base, candidateHash: sha256, requirements });

  const id = await sha(JSON.stringify({ ...plan, base: candidate.base, baseSha256: candidate.base_hash,
    active: candidate.active, generation: candidate.generation }));
  const result = await db.prepare(`INSERT INTO site_changes
      (id, site, audit, base, base_sha256, active_at_stage, generation, revision, sha256, summary, findings, requirements, created)
    SELECT ?, s.id, a.id, b.id, b.hash, s.active, s.generation, r.id, r.hash, ?, ?, ?, ?
    FROM sites s ${projectSources}
    WHERE s.id=? AND a.id=? AND r.id=? AND r.hash=? AND b.id=? AND b.hash=? AND s.active IS ? AND s.generation=?
      AND q.report=? AND ${sameDraft} AND NOT EXISTS(SELECT 1 FROM reviews WHERE revision=r.id AND verdict='reject')
    ON CONFLICT (site, revision) DO NOTHING`)
    .bind(id, summary, JSON.stringify(findings), JSON.stringify(requirements), at, site, auditId, revision, sha256,
      candidate.base, candidate.base_hash, candidate.active, candidate.generation, candidate.report).run();
  const saved = await changeById(db, site, id);
  if (!saved) throw problem('Le site ou la proposition a changé pendant la préparation.', 409);
  return { ...await present(db, saved), reused: result.meta.changes === 0 };
}

export async function decideSiteChange(db, input, { at = Date.now() } = {}) {
  const { site, id, sha256, decision, confirm } = input ?? {};
  if (!slug(site) || !isDigest(id) || !isDigest(sha256) || !['approve', 'reject'].includes(decision) || confirm !== true) {
    throw problem('Choisissez une décision et confirmez la proposition et son empreinte exactes.');
  }
  await requireSiteApprovals(db, site);
  const candidate = await changeById(db, site, id);
  if (!candidate) throw problem('Proposition introuvable pour ce site.', 404);
  if (candidate.sha256 !== sha256) throw problem('L’empreinte ne correspond pas à cette proposition.', 409);
  const status = decision === 'approve' ? 'applied' : 'rejected';
  if (candidate.status === status) return { ...await present(db, candidate), reused: true };
  if (candidate.status !== 'pending') throw problem('Une décision a déjà été enregistrée pour cette proposition.', 409);

  let guard = '';
  let bindings = [];
  if (decision === 'approve') {
    if (!candidate.current) throw problem('La version du site a changé. Faites préparer une nouvelle proposition.', 409);
    const requirements = JSON.parse(candidate.requirements);
    const files = await qualifiedFiles(candidate, contextFor(candidate, requirements));
    const readiness = await getReadiness(db, site, files, requirements);
    if (!readiness.ready) throw problem(readiness.checks.find(check => check.status === 'blocked').detail, 409);
    const payment = await readinessPublicationGuard(db, site, files, requirements);
    if (payment.sql === '0') throw problem('Une connexion requise pour la mise en ligne reste à vérifier.', 409);
    const checkout = await assertCheckoutProfile(db, site, files);
    const checkoutGuard = checkout ? `AND EXISTS(SELECT 1 FROM revenue_settings
      WHERE site=site_changes.site AND scope IS NOT NULL AND operator<>'' AND checkout=?)` : '';
    guard = `AND ${currentSnapshot} AND (${payment.sql}) ${checkoutGuard}
      AND EXISTS(SELECT 1 FROM studio_draft_reviews WHERE revision=site_changes.revision AND report=?)
      AND NOT EXISTS(SELECT 1 FROM reviews WHERE revision=site_changes.revision AND verdict='reject')`;
    bindings = [...payment.bindings, ...(checkout ? [checkout] : []), candidate.report];
  }

  const saved = await select(db, `UPDATE site_changes SET status=?, decided=?
    WHERE id=? AND site=? AND sha256=? AND status='pending' ${guard} RETURNING id`, status, at, id, site, sha256, ...bindings);
  const after = await changeById(db, site, id);
  if (!saved && after?.status !== status) {
    throw problem('Le site, la décision ou les connexions ont changé. Actualisez le dossier.', 409);
  }
  return { ...await present(db, after), reused: !saved };
}
