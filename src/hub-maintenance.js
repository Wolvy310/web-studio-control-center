import { revisionId, sha } from './core.js';
import { getHub } from './hub.js';
import { installationHealth } from './installation.js';
import { revenueVersion } from './revenue.js';
import { siteApprovalsAvailable } from './site-approvals.js';
import { isDigest, nonBlank } from './studio-quality.js';

const repository = 'Wolvy310/web-studio-control-center';
const github = 'https://api.github.com/repos/' + repository;
const ref = 'refs/heads/main';
const day = 86_400_000;
const monday = 4 * day;
const minute = 60_000;
const fullCommit = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
export const maintenanceChecks = ['tests', 'bundle', 'migration', 'owner-gates'];
// The build command replaces this identifier with the revision compiled into the Worker.
const builtCommit = typeof CONTROL_CENTER_BUILD_SHA === 'string' && fullCommit(CONTROL_CENTER_BUILD_SHA)
  ? CONTROL_CENTER_BUILD_SHA : null;
const select = (db, query, ...args) => db.prepare(query).bind(...args).first();
const rows = async (db, query, ...args) => (await db.prepare(query).bind(...args).all()).results;
const run = (db, query, ...args) => db.prepare(query).bind(...args).run();
const problem = (message, status = 400) => Object.assign(new Error(message), { status });
const check = (id, label, ok, detail) => ({ id, label, status: ok ? 'verified' : 'blocked', detail });

export async function hubMaintenanceAvailable(db) {
  const found = await select(db, `SELECT count(*) AS total FROM sqlite_master WHERE type='table'
    AND name IN ('hub_maintenance_audits','hub_maintenance_changes')`);
  return found?.total === 2;
}

function deployment(env, commit) {
  const tokenPresent = typeof env.HUB_RELEASE_GITHUB_TOKEN === 'string' && env.HUB_RELEASE_GITHUB_TOKEN.trim().length > 20;
  const detail = !commit ? 'Empreinte de la version hébergée non disponible.'
    : !tokenPresent ? 'La connexion GitHub de déploiement est à configurer dans Cloudflare.'
      : 'Le Worker possède une clé de déploiement. GitHub et Cloudflare vérifieront la mise en service.';
  return { ready: !!commit && tokenPresent, detail };
}

async function githubRequest(fetcher, path, init = {}) {
  const { headers, ...options } = init;
  const response = await fetcher(github + path, { ...options, redirect: 'error', signal: AbortSignal.timeout(6000),
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'web-studio-control-center',
      'Cache-Control': 'no-cache', 'X-GitHub-Api-Version': '2022-11-28', ...headers } });
  if (!response.ok) throw Object.assign(new Error('GitHub indisponible.'), {
    githubStatus: response.status, writing: options.method === 'PATCH',
  });
  return response.json();
}

async function currentMain(fetcher) {
  const body = await githubRequest(fetcher, '/git/ref/heads/main');
  if (body.ref !== ref || body.object?.type !== 'commit' || !fullCommit(body.object.sha)) {
    throw new Error('Réponse GitHub inattendue.');
  }
  return body.object.sha;
}

async function directChild(fetcher, commit, base) {
  const body = await githubRequest(fetcher, '/git/commits/' + commit);
  return body.sha === commit && body.parents?.length === 1 && body.parents[0].sha === base;
}

export async function runWeeklyHubAudit(env, at = Date.now(), { fetcher = fetch, commit = builtCommit } = {}) {
  const db = env.DB;
  if (!await hubMaintenanceAvailable(db)) return null;
  const week = Math.floor((at - monday) / (7 * day));
  const already = await select(db, 'SELECT id FROM hub_maintenance_audits WHERE week=?', week);
  if (already) return { id: already.id, reused: true };
  const [installation, portfolio, approvals, head] = await Promise.all([
    installationHealth(db, at),
    getHub(db, null, { days: 7, at }).catch(() => null),
    Promise.all([siteApprovalsAvailable(db),
      select(db, "SELECT name FROM sqlite_master WHERE name='stripe_connection_checks' AND type='table'"),
    ]).then(([available, proof]) => available && !!proof).catch(() => false),
    commit ? currentMain(fetcher).catch(() => null) : null,
  ]);
  const { inconsistent } = await select(db, `SELECT count(*) AS inconsistent FROM sites s
    WHERE s.active IS NOT NULL AND NOT EXISTS(SELECT 1 FROM revisions r JOIN reviews v ON v.revision=r.id
      WHERE r.id=s.active AND r.site=s.id AND v.verdict='approve')`);
  const cron = installation.cron;
  const checks = [
    check('database', 'Base et données du tableau de bord', installation.ready && !!portfolio,
      installation.ready && portfolio ? 'Les tables requises et les agrégats sur sept jours répondent.'
        : 'Une migration ou la lecture du tableau de bord est à vérifier.'),
    check('site-approval', 'Circuit de validation des sites', approvals,
      approvals ? 'Le stockage des décisions et des preuves de connexion répond.' : 'Migrations de validation à vérifier.'),
    check('public-versions', 'Versions actives avec accord', inconsistent === 0,
      inconsistent === 0 ? 'Toutes les versions publiques dans la base ont une révision et un avis favorable.'
        : `${inconsistent} version(s) active(s) demandent une vérification de leur avis.`),
    check('cron', 'Surveillance planifiée des sites', cron.state === 'récent', 'État du dernier contrôle enregistré · ' + cron.state),
    check('git', 'Version hébergée et branche principale', !!head && head === commit,
      head && head === commit ? 'Le commit compilé correspond à la branche principale vérifiée.'
        : !commit ? 'Le build doit fournir son empreinte.' : 'Vérifier la branche principale et le dernier déploiement Cloudflare.'),
  ];
  const blocked = checks.filter(item => item.status === 'blocked').length;
  const summary = blocked ? `${blocked} contrôle(s) à traiter. Les observations et la suite figurent ci-dessous.`
    : 'Les cinq contrôles planifiés ont réussi.';
  const id = (await sha('hub-maintenance:' + week)).slice(0, 32);
  await run(db, `INSERT INTO hub_maintenance_audits(id,week,created,version,commit_sha,summary,checks)
    VALUES(?,?,?,?,?,?,?) ON CONFLICT(week) DO NOTHING`, id, week, at, revenueVersion, commit, summary, JSON.stringify(checks));
  return { id, reused: false };
}

function describe(change, commit) {
  const status = change.status === 'pending' && commit && change.base_sha !== commit ? 'stale' : change.status;
  return { id: change.id, audit: change.audit, created: change.created, version: change.version, base: change.base_sha,
    commit: change.commit_sha, summary: change.summary, status, checks: JSON.parse(change.checks), detail: change.detail,
    decidedAt: change.decided_at, finishedAt: change.finished_at };
}

export async function readHubMaintenance(env, { commit = builtCommit } = {}) {
  const db = env.DB;
  if (!await hubMaintenanceAvailable(db)) throw problem('Migration de maintenance du hub requise.', 503);
  const [audits, changes] = await Promise.all([
    rows(db, 'SELECT * FROM hub_maintenance_audits ORDER BY week DESC LIMIT 12'),
    rows(db, 'SELECT * FROM hub_maintenance_changes ORDER BY created DESC,id LIMIT 12'),
  ]);
  return { repository, version: revenueVersion, commit, deployment: deployment(env, commit),
    audits: audits.map(row => ({ id: row.id, created: row.created, version: row.version, commit: row.commit_sha,
      summary: row.summary, checks: JSON.parse(row.checks) })),
    changes: changes.map(row => describe(row, commit)),
  };
}

export async function stageHubChange(db, input, { at = Date.now(), fetcher = fetch, commit = builtCommit } = {}) {
  const { audit, base, candidate, version, summary, checks } = input ?? {};
  const parts = value => value.split('.').map(Number);
  if (!revisionId(audit) || !fullCommit(base) || !fullCommit(candidate) || candidate === base ||
      typeof version !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version) || !nonBlank(summary, 8, 600) ||
      !Array.isArray(checks) || checks.length !== maintenanceChecks.length ||
      !maintenanceChecks.every(name => checks.filter(item => item?.id === name).length === 1)) {
    throw problem('Audit, commits, version et quatre preuves de recette distinctes requis.');
  }
  const [major, minor, patch] = parts(version);
  const [liveMajor, liveMinor, livePatch] = parts(revenueVersion);
  if (!(major > liveMajor || (major === liveMajor && (minor > liveMinor || (minor === liveMinor && patch > livePatch))))) {
    throw problem('La version proposée doit être ultérieure à celle en service.', 409);
  }
  if (!checks.every(item => nonBlank(item?.detail, 12, 400) && isDigest(item.sha256))) {
    throw problem('Un résultat vérifiable et son empreinte sont requis pour chaque contrôle.');
  }
  const labels = ['Suite de tests', 'Bundle et exécution Worker', 'Migrations et données existantes', 'Contrôles des autorisations'];
  const encoded = JSON.stringify(maintenanceChecks.map((name, index) => {
    const item = checks.find(result => result.id === name);
    return { ...check(name, labels[index], true, item.detail.trim()), sha256: item.sha256 };
  }));
  const refAudit = await select(db, 'SELECT commit_sha FROM hub_maintenance_audits WHERE id=?', audit);
  if (!commit || base !== commit || refAudit?.commit_sha !== base) {
    throw problem('Relisez le dernier audit du commit actuellement en service.', 409);
  }
  const id = (await sha(repository + ':' + candidate)).slice(0, 32);
  const save = () => select(db, 'SELECT * FROM hub_maintenance_changes WHERE id=?', id);
  const reuse = row => {
    if (row.audit !== audit || row.base_sha !== base || row.version !== version || row.checks !== encoded || row.summary !== summary.trim()) {
      throw problem('Ce commit possède déjà un dossier différent.', 409);
    }
    return { ...describe(row, commit), reused: true };
  };
  const existing = await save();
  if (existing) return reuse(existing);
  const exact = await Promise.all([currentMain(fetcher), directChild(fetcher, candidate, base)])
    .catch(() => { throw problem('Vérification du dépôt GitHub indisponible.', 502); });
  if (exact[0] !== base || !exact[1]) throw problem('Le candidat doit prolonger directement la branche principale auditée.', 409);
  const saved = await select(db, `INSERT INTO hub_maintenance_changes
    (id,audit,created,version,base_sha,commit_sha,summary,checks) VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO NOTHING RETURNING *`, id, audit, at, version, base, candidate, summary.trim(), encoded);
  return saved ? { ...describe(saved, commit), reused: false } : reuse(await save());
}

export async function decideHubChange(env, input, { at = Date.now(), commit = builtCommit } = {}) {
  const { id, commit: exact, decision, confirm } = input ?? {};
  if (!revisionId(id) || !fullCommit(exact) || !['approve', 'reject'].includes(decision) || confirm !== true) {
    throw problem('Décision et confirmation du commit exact requises.');
  }
  const db = env.DB;
  const change = await select(db, 'SELECT * FROM hub_maintenance_changes WHERE id=?', id);
  if (!change) throw problem('Proposition introuvable.', 404);
  if (change.commit_sha !== exact) throw problem('Le commit ne correspond pas à la proposition examinée.', 409);
  if ((decision === 'approve' && ['approved', 'deploying', 'applied'].includes(change.status)) ||
      (decision === 'reject' && change.status === 'rejected')) return describe(change, commit);
  if (decision === 'approve' && (!deployment(env, commit).ready || commit !== change.base_sha)) {
    throw problem('Le déploiement est indisponible ou la version en service a changé.', 409);
  }
  const approved = decision === 'approve';
  const saved = await select(db, `UPDATE hub_maintenance_changes SET status=?, decided_at=?, finished_at=?, detail=?
    WHERE id=? AND commit_sha=? AND (status='pending' OR (?=0 AND status='approved'))
    AND (?=0 OR NOT EXISTS(SELECT 1 FROM hub_maintenance_changes WHERE status IN ('approved','deploying'))) RETURNING *`,
    approved ? 'approved' : 'rejected', at, approved ? null : at,
    approved ? 'Accord enregistré. Déploiement à lancer.' : 'Refus enregistré par le propriétaire.',
    id, exact, +approved, +approved);
  if (!saved) throw problem('La proposition a changé ou un autre déploiement est en cours.', 409);
  return describe(saved, commit);
}

export async function runHubRelease(env, at = Date.now(), { fetcher = fetch, commit = builtCommit, version = revenueVersion } = {}) {
  const db = env.DB;
  if (!commit || !await hubMaintenanceAvailable(db)) return null;
  const applied = await select(db, `UPDATE hub_maintenance_changes
    SET status='applied', finished_at=?, detail='Le Worker sert le commit approuvé et sa version annoncée.'
    WHERE commit_sha=? AND version=? AND (status='deploying' OR (status='blocked' AND sent_at IS NOT NULL))
    RETURNING id`, at, commit, version);
  if (applied) return { status: 'applied' };

  const active = await select(db, "SELECT * FROM hub_maintenance_changes WHERE status IN ('approved','deploying')");
  if (!active) return null;
  const finish = async (status, detail) => {
    await run(db, `UPDATE hub_maintenance_changes SET status=?, finished_at=?, detail=? WHERE id=? AND status='deploying'`,
      status, at, detail, active.id);
    return { status };
  };
  if (active.sent_at !== null) {
    if (at - active.sent_at > 90 * minute) return finish('blocked', 'GitHub a accepté le commit. Cloudflare ne sert pas la version attendue après 90 minutes.');
    return { status: 'deploying' };
  }
  if (!deployment(env, commit).ready) return { status: active.status };

  // A single worker owns an attempt. A later cron can recover a lost GitHub response.
  const claimed = await select(db, `UPDATE hub_maintenance_changes SET status='deploying', next_attempt=?,
    detail='Vérification du dépôt, puis déclenchement du build.' WHERE id=?
    AND status IN ('approved','deploying') AND sent_at IS NULL AND next_attempt<=? RETURNING id`,
    at + 10 * minute, active.id, at);
  if (!claimed) return null;
  try {
    const head = await currentMain(fetcher);
    if (head !== active.commit_sha) {
      if (commit !== active.base_sha || head !== active.base_sha || !await directChild(fetcher, active.commit_sha, active.base_sha)) {
        return finish('stale', 'La branche principale ou la version hébergée a changé. Un nouvel accord est requis.');
      }
      const body = await githubRequest(fetcher, '/git/refs/heads/main', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.HUB_RELEASE_GITHUB_TOKEN },
        body: JSON.stringify({ sha: active.commit_sha, force: false }),
      });
      if (body.ref !== ref || body.object?.sha !== active.commit_sha) throw new Error('Écriture GitHub à vérifier.');
    }
    await run(db, `UPDATE hub_maintenance_changes SET sent_at=?, detail=? WHERE id=? AND status='deploying' AND sent_at IS NULL`,
      at, 'Commit exact sur GitHub. En attente de la version effectivement servie par Cloudflare.', active.id);
    return { status: 'deploying' };
  } catch (error) {
    if (error.writing && [401, 403, 404, 409, 422].includes(error.githubStatus)) {
      return finish('blocked', 'GitHub a refusé la publication. Vérifiez la connexion et les protections du dépôt.');
    }
    return { status: 'deploying' };
  }
}
