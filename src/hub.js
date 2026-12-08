import { audit, enc, MAX_BYTES, pack, revisionId, sha, slug } from './core.js';
import { audiencePortfolio, audienceSnapshot } from './audience.js';
import { hubRevenue, revenueVersion } from './revenue.js';
import { requireWorkspaceSite, siteLifecycleAvailable } from './site-lifecycle.js';
import { pendingSiteChangeCounts } from './site-approvals.js';

export const hubVersion = revenueVersion;
const statuses = new Set(['open', 'planned', 'done', 'dismissed']);
const priorities = new Map([['high', 0], ['medium', 1], ['low', 2]]);
const observedRevenue = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const digest = /^[a-f0-9]{64}$/;
const day = 86_400_000;
const maxFindings = 12;
const select = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
const rows = async (db, sql, ...args) => (await db.prepare(sql).bind(...args).all()).results;
const problem = (message, status = 400) => Object.assign(new Error(message), { status });

export async function hubAvailable(db) {
  const row = await select(db, `SELECT count(*) AS total FROM sqlite_master WHERE type='table'
    AND name IN ('audience_settings','audience_daily','audience_daily_counters','hub_audits','hub_actions')`);
  return row?.total === 5;
}

async function findSite(db, site) {
  const { id, name, active } = await requireWorkspaceSite(db, site);
  return { id, name, active };
}

function cleanText(value, label, max) {
  if (typeof value !== 'string' || value.length > max || !value.trim() || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw problem(label + ' manquant ou invalide.');
  }
  return value.trim().replace(/\s+/gu, ' ');
}

function normalizeFinding(finding) {
  if (!priorities.has(finding?.priority)) throw problem('Priorité de recommandation invalide.');
  return {
    priority: finding.priority,
    area: cleanText(finding.area, 'Domaine', 60),
    title: cleanText(finding.title, 'Titre', 120),
    evidence: cleanText(finding.evidence, 'Observation', 600),
    action: cleanText(finding.action, 'Action proposée', 600),
  };
}

async function exactPages(revision) {
  try {
    const files = JSON.parse(revision.body);
    if (pack(files) === revision.body && await sha(revision.body) === revision.hash) return files;
  } catch {
    // Une révision historique illisible reste visible dans la liste des versions.
  }
  return null;
}

export async function recordHubAudit(db, input, { origin = 'import', at = Date.now() } = {}) {
  const { site, revision, sha256, summary, findings } = input ?? {};
  if (!['studio', 'import'].includes(origin) || !slug(site) || !revisionId(revision) ||
      typeof sha256 !== 'string' || !digest.test(sha256) ||
      !Array.isArray(findings) || findings.length > maxFindings) {
    throw problem('Audit invalide. Renseignez le site, la révision, l’empreinte et une liste de 12 recommandations au maximum.');
  }
  await requireWorkspaceSite(db, site);
  const candidate = await select(db, 'SELECT body, hash FROM revisions WHERE id = ? AND site = ?', revision, site);
  if (!candidate) throw problem('Version introuvable pour ce site.', 404);
  if (candidate.hash !== sha256 || !await exactPages(candidate)) {
    throw problem('L’empreinte de l’audit doit correspondre à la version vérifiée.', 409);
  }
  const title = cleanText(summary, 'Résumé', 300);
  const normalized = findings.map(normalizeFinding);
  if (new Set(normalized.map(item => JSON.stringify(item))).size !== normalized.length) {
    throw problem('Les recommandations de l’audit doivent être distinctes.');
  }
  const id = await sha(JSON.stringify({ site, revision, sha256, origin, title, normalized }));
  const result = await db.prepare(`INSERT INTO hub_audits
    (id, site, revision, candidate_sha256, origin, created, summary, findings)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`)
    .bind(id, site, revision, sha256, origin, at, title, JSON.stringify(normalized)).run();
  return { id, reused: result.meta.changes === 0, revision };
}

const entities = new Map([
  ['amp', '&'], ['lt', '<'], ['gt', '>'], ['quot', '"'], ['apos', "'"], ['nbsp', ' '],
  ['eacute', 'é'], ['egrave', 'è'], ['agrave', 'à'], ['ccedil', 'ç'], ['rsquo', '’'],
]);

function plainText(markup) {
  const text = markup.replace(/<[^>]*>/g, ' ').replace(/&(#x[\da-f]{1,6}|#\d{1,7}|[a-z]+);/gi, (whole, entity) => {
    if (!entity.startsWith('#')) return entities.get(entity) ?? whole;
    const hexadecimal = entity[1].toLowerCase() === 'x';
    const code = parseInt(entity.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10);
    if (code > 0x10ffff || code < 32 || (code >= 0xd800 && code <= 0xdfff)) return whole;
    return String.fromCodePoint(code);
  });
  return text.replace(/\s+/gu, ' ').trim().slice(0, 360);
}

function descriptionOf(html) {
  for (const tag of html.matchAll(/<meta\b((?:[^'"<>]|"[^"]*"|'[^']*')*)>/gi)) {
    const attrs = new Map(Array.from(tag[1].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g),
      ([, name, double, single, bare]) => [name.toLowerCase(), double ?? single ?? bare]));
    if (attrs.get('name')?.toLowerCase() === 'description') return plainText(attrs.get('content') ?? '');
  }
  return '';
}

function revisionRef(revision, active) {
  return revision ? { id: revision.id, sha256: revision.hash, public: revision.id === active } : null;
}

async function readContent(db, site) {
  const revisions = await rows(db, `SELECT r.id, r.hash, r.body, v.verdict
    FROM revisions r LEFT JOIN reviews v ON v.revision = r.id
    WHERE r.site = ? AND r.id IN (?, (
      SELECT id FROM revisions WHERE site = ? ORDER BY created DESC, rowid DESC LIMIT 1
    )) ORDER BY r.created DESC, r.rowid DESC`, site.id, site.active, site.id);
  const latest = revisions[0];
  const selected = site.active ? revisions.find(revision => revision.id === site.active) : latest;
  const revision = revisionRef(selected, site.active);
  const latestDraft = latest && latest.id !== selected?.id ? revisionRef(latest, site.active) : null;
  if (!selected) return { revision, latestDraft, pages: [], integrity: site.active ? 'invalid' : 'empty' };
  const files = await exactPages(selected);
  if (!files || (revision.public && selected.verdict !== 'approve')) {
    return { revision, latestDraft, pages: [], integrity: 'invalid' };
  }
  const checks = audit(selected.body, { historical: revision.public });
  const pages = files.map(({ name, html }) => {
    const markup = html.replace(/<!--[\s\S]*?-->/g, '');
    const prefix = name + ' : ';
    const issues = [...new Set(checks.errors.filter(error => error.startsWith(prefix)).map(error => error.slice(prefix.length)))];
    return {
      name,
      title: plainText(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(markup)?.[1] ?? ''),
      description: descriptionOf(markup),
      h1: plainText(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i.exec(markup)?.[1] ?? ''),
      bytes: enc.encode(html).length,
      issues: issues.slice(0, 20),
      issueCount: issues.length,
      warnings: [...new Set(checks.warnings.filter(item => item.startsWith(prefix)).map(item => item.slice(prefix.length)))],
    };
  });
  return { revision, latestDraft, pages, integrity: 'verified', packedBytes: enc.encode(selected.body).length };
}

const auditActionId = (id, index) => 'audit-' + id + '-' + index;
const systemActionId = (rule, site, revision) => 'system-' + rule + ':' + site + ':' + (revision ?? '-');

function formatAudit(row, revisions, status) {
  const stale = !revisions.includes(row.revision);
  const findings = JSON.parse(row.findings).map((finding, index) => {
    const id = auditActionId(row.id, index);
    return { ...finding, id, revision: row.revision, origin: row.origin, status: status.get(id) ?? 'open' };
  });
  return { id: row.id, revision: row.revision, created: row.created, summary: row.summary, origin: row.origin, stale, findings };
}

const rules = new Set([
  'integrity', 'first-version', 'structure', 'metadata', 'assets', 'indexation', 'draft',
  'audience-source', 'popular-page', 'audience-change', 'revenue-source', 'negative-balance', 'audience-revenue',
]);

function completeAudience(audience, days) {
  return audience.coverageDays === days && !audience.cappedDays && Number.isSafeInteger(audience.views);
}

function recommendations(site, content, audience, revenue, days, status) {
  const list = [];
  const revision = content.revision?.id ?? null;
  function add(rule, priority, area, title, evidence, action) {
    const id = systemActionId(rule, site.id, revision);
    list.push({ id, priority, area, title, evidence, action, revision, origin: 'system', status: status.get(id) ?? 'open' });
  }
  if (content.integrity === 'invalid') {
    add('integrity', 'high', 'Intégrité', 'Vérifier la révision active',
      'Les fichiers ou l’approbation attendue de la version affichée ne correspondent plus à l’état enregistré.',
      'Relire la version dans le Control Center et réimporter une copie vérifiée avant tout nouveau déploiement.');
  } else if (content.integrity === 'empty') {
    add('first-version', 'medium', 'Contenu', 'Préparer le premier brouillon',
      'Aucune révision de site n’est disponible dans le dossier.', 'Créer les pages à partir du brief, puis les importer et les examiner.');
  }
  const invalid = content.pages.filter(page => page.issues.length);
  if (invalid.length) {
    const sample = invalid.map(page => page.name + ' (' + page.issues[0] + ')').join(', ');
    add('structure', 'high', 'Technique', 'Corriger les alertes structurelles', sample,
      'Corriger les pages concernées dans un brouillon et rejouer le contrôle avant publication.');
  }
  const duplicate = ['title', 'description'].filter(field => {
    const values = content.pages.map(page => page[field].toLocaleLowerCase('fr-FR')).filter(Boolean);
    return new Set(values).size < values.length;
  });
  if (duplicate.length) {
    add('metadata', 'medium', 'Contenu', 'Différencier les métadonnées des pages',
      'Certaines pages partagent leur ' + duplicate.map(field => field === 'title' ? 'titre' : 'description').join(' ou leur ') + '.',
      'Décrire le sujet et l’action de chaque page dans ses propres métadonnées.');
  }
  if (content.packedBytes > MAX_BYTES * 0.8) {
    add('assets', 'low', 'Performance', 'Examiner le poids des pages et des médias',
      `${content.packedBytes} octets sérialisés sur la limite de ${MAX_BYTES} octets de l’hébergement statique.`,
      'Examiner les médias intégrés et mesurer une version allégée sur le même parcours.');
  }
  const warned = content.pages.filter(page => page.warnings.length);
  if (warned.length) {
    add('indexation', 'low', 'Référencement', 'Vérifier l’indexation souhaitée', warned.map(page => page.name + ' (' + page.warnings[0] + ')').join(', '),
      'Confirmer l’intention du propriétaire pour chaque page avant tout changement d’indexation.');
  }
  if (content.latestDraft?.id) {
    add('draft', 'medium', 'Versions', 'Relire la version récente',
      'Une révision plus récente existe à côté de la version publiée affichée.',
      'Comparer cette révision et son audit à la version publique, puis décider de la suite.');
  }
  if (site.active && audience.views === null && !audience.enabled && audience.source === 'native') {
    add('audience-source', 'medium', 'Audience', 'Renseigner une source d’audience',
      'La collecte par site est désactivée et aucune vue native ne couvre la période sélectionnée.',
      'Choisir la collecte agrégée du site ou une source de statistiques importées.');
  }
  const comparable = completeAudience(audience, days) && audience.previousCoverageDays === days &&
    !audience.previousCappedDays && Number.isSafeInteger(audience.previousViews);
  const top = audience.pages[0];
  if (!audience.cappedDays && audience.views >= 30 && top?.views >= audience.views * 0.6) {
    add('popular-page', 'medium', 'Audience', 'Tester le parcours de la page la plus vue',
      `${top.page} concentre ${top.views} des ${audience.views} vues sur ${audience.coverageDays} jours renseignés.`,
      'Vérifier sur téléphone le message principal et l’action attendue, puis mesurer l’effet d’une variante.');
  }
  if (comparable && audience.previousViews >= 30 && audience.views <= audience.previousViews * 0.8) {
    add('audience-change', 'medium', 'Audience', 'Examiner la baisse de fréquentation',
      `${audience.views} vues sur la période, ${audience.previousViews} sur la période précédente de même durée et de même source.`,
      'Comparer les pages et les canaux, puis vérifier les dates de publication ou de campagne.');
  }
  if (site.active && !revenue.entries) {
    add('revenue-source', 'low', 'Revenus', 'Documenter les opérations de la période',
      'La source de revenus sélectionnée ne contient aucune opération sur la période.',
      'Relier les données autorisées au site ou importer un relevé si le site a vocation à générer des revenus.');
  }
  if (revenue.entries && revenue.balance < 0) {
    add('negative-balance', 'high', 'Revenus', 'Rapprocher revenus et dépenses du site',
      `Solde de ${observedRevenue.format(revenue.balance / 100)} après les remboursements, frais et coûts saisis.`,
      'Vérifier les charges, les remboursements et la couverture de la source avant de modifier l’offre.');
  }
  if (comparable && revenue.entries && revenue.previous.entries && audience.previousViews >= 30 &&
      audience.views >= audience.previousViews * 1.2 && revenue.balance < revenue.previous.balance) {
    add('audience-revenue', 'medium', 'Revenus', 'Examiner les vues et le solde ensemble',
      `Les vues passent de ${audience.previousViews} à ${audience.views}. Le solde saisi passe de ${observedRevenue.format(revenue.previous.balance / 100)} à ${observedRevenue.format(revenue.balance / 100)}.`,
      'Vérifier les coûts et le parcours de l’offre. Traiter ces deux séries comme des observations agrégées.');
  }
  return list;
}

async function readAudits(db, site, revisions, status) {
  const history = await rows(db, `SELECT id, revision, created, origin, summary, findings FROM hub_audits
    WHERE site = ? ORDER BY created DESC, rowid DESC LIMIT 20`, site);
  const missing = revisions.filter(revision => !history.some(entry => entry.revision === revision));
  const linked = await Promise.all(missing.map(revision => select(db, `SELECT id, revision, created, origin, summary, findings
    FROM hub_audits WHERE site = ? AND revision = ? ORDER BY created DESC, rowid DESC LIMIT 1`, site, revision)));
  return history.concat(linked.filter(Boolean)).map(row => formatAudit(row, revisions, status));
}

const stillOpen = status => status === 'open' || status === 'planned';
const rankRecommendations = (left, right) => Number(stillOpen(right.status)) - Number(stillOpen(left.status)) ||
  priorities.get(left.priority) - priorities.get(right.priority);

async function siteMetrics(db, site, { days, audience, revenue, at }) {
  const observed = await audienceSnapshot(db, site, { days, source: audience, at });
  const financial = await hubRevenue(db, site, revenue, observed.from, observed.to, at);
  return { audience: observed, revenue: financial };
}

async function portfolio(db, options) {
  const visible = await siteLifecycleAvailable(db) ? 's.trashed_at IS NULL' : '1=1';
  const [sites, records, states, pending] = await Promise.all([
    rows(db, `SELECT s.id, s.name, s.active
      FROM sites s WHERE ${visible} ORDER BY s.name COLLATE NOCASE, s.id`),
    rows(db, `WITH targets(site, revision) AS (
      SELECT s.id, s.active FROM sites s WHERE s.active IS NOT NULL AND ${visible}
      UNION
      SELECT s.id, (SELECT id FROM revisions WHERE site = s.id ORDER BY created DESC, rowid DESC LIMIT 1)
      FROM sites s WHERE ${visible}
    )
    SELECT a.id, a.site, a.findings FROM targets t JOIN hub_audits a ON a.id = (
      SELECT id FROM hub_audits WHERE site = t.site AND revision = t.revision ORDER BY created DESC, rowid DESC LIMIT 1
    )`),
    rows(db, `SELECT a.site, a.id, a.status FROM hub_actions a JOIN sites s ON s.id=a.site WHERE ${visible}`),
    pendingSiteChangeCounts(db),
  ]);
  const audienceBySite = await audiencePortfolio(db, sites.map(site => site.id), {
    days: options.days, source: options.audience, at: options.at,
  });
  const to = Math.floor(options.at / day) * day;
  const from = to - options.days * day;
  return Promise.all(sites.map(async site => {
    const audience = audienceBySite.get(site.id);
    const revenue = await hubRevenue(db, site.id, options.revenue, from, to, options.at);
    const status = new Map(states.filter(entry => entry.site === site.id).map(entry => [entry.id, entry.status]));
    const auditActions = records.filter(record => record.site === site.id).reduce((count, record) => count +
      JSON.parse(record.findings).filter((_, index) => stillOpen(status.get(auditActionId(record.id, index)) ?? 'open')).length, 0);
    return { ...site, views: audience.views, todayViews: audience.todayViews,
      net: revenue.entries ? revenue.net : null, balance: revenue.entries ? revenue.balance : null,
      audienceSource: options.audience, revenueSource: revenue.source, revenueConfigured: revenue.configured,
      entries: revenue.entries, openActions: auditActions, pendingChanges: pending.get(site.id) ?? 0 };
  }));
}

function hubOptions({ days = 30, audience = 'native', revenue, at = Date.now() }) {
  if (![7, 30, 90].includes(days) || !['native', 'import'].includes(audience) ||
      (revenue != null && !['csv', 'stripe'].includes(revenue))) {
    throw problem('Période ou source de données invalide.');
  }
  return { days, audience, revenue, at };
}

export async function getHub(db, site, filters = {}) {
  const options = hubOptions(filters);
  const { days } = options;
  if (site === null) return { version: hubVersion, days, sites: await portfolio(db, options) };
  const selected = await findSite(db, site);
  const [metrics, content, states] = await Promise.all([
    siteMetrics(db, site, options),
    readContent(db, selected),
    rows(db, 'SELECT id, status FROM hub_actions WHERE site = ?', site),
  ]);
  const status = new Map(states.map(entry => [entry.id, entry.status]));
  const observed = metrics.audience;
  const financial = metrics.revenue;
  const revisions = [content.revision?.id, content.latestDraft?.id].filter(Boolean);
  const audits = await readAudits(db, site, revisions, status);
  const linked = revisions.flatMap(revision => audits.find(entry => entry.revision === revision)?.findings ?? []);
  const actions = recommendations(selected, content, observed, financial, days, status);
  const balancePerHundredViews = completeAudience(observed, days) && observed.views > 0 && financial.entries
    ? Math.round((financial.balance * 100) / observed.views) : null;
  return { version: hubVersion, site: selected, period: { from: observed.from, to: observed.to, days },
    audience: observed, revenue: { ...financial, balancePerHundredViews }, content,
    recommendations: [...actions, ...linked].sort(rankRecommendations), audits };
}

export async function setHubAction(db, input, { at = Date.now() } = {}) {
  const { site, id, status } = input ?? {};
  if (!slug(site) || typeof id !== 'string' || id.length > 130 || !statuses.has(status)) {
    throw problem('Site, recommandation ou statut invalide.');
  }
  const selected = await findSite(db, site);
  const linkedAudit = /^audit-([a-f0-9]{64})-(\d{1,2})$/.exec(id);
  const system = /^system-([a-z-]+):([a-z0-9-]+):(-|[a-f0-9]{32})$/.exec(id);
  let belongs = false;
  if (linkedAudit) {
    const row = await select(db, 'SELECT json_array_length(findings) AS n FROM hub_audits WHERE id = ? AND site = ?', linkedAudit[1], site);
    const index = Number(linkedAudit[2]);
    belongs = index < row?.n && id === auditActionId(linkedAudit[1], index);
  } else if (system && rules.has(system[1]) && system[2] === site) {
    const options = hubOptions({ ...input, at });
    const [metrics, content] = await Promise.all([siteMetrics(db, site, options), readContent(db, selected)]);
    belongs = recommendations(selected, content, metrics.audience, metrics.revenue, options.days, new Map()).some(item => item.id === id);
  }
  if (!belongs) throw problem('Recommandation introuvable pour ce site.', 404);
  await db.prepare(`INSERT INTO hub_actions (site, id, status, updated) VALUES (?, ?, ?, ?)
    ON CONFLICT(site, id) DO UPDATE SET status = excluded.status, updated = excluded.updated`)
    .bind(site, id, status, at).run();
  return { id, status };
}
