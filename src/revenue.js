import { audit, enc, pack, sha, token } from './core.js';
import { checkoutDestination, checkoutLinks } from './checkout.js';
import { requireWorkspaceSite, siteLifecycleAvailable } from './site-lifecycle.js';

export const revenueVersion = '0.8.0';
const day = 86400000;
const sources = ['csv', 'stripe'];
const scopes = ['personal', 'business', 'association', 'client'];
const kinds = ['payment', 'refund', 'fee', 'cost'];
const problem = (message, status = 400) => Object.assign(new Error(message), { status });
const select = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
export const activeSettings = (db, site) => select(db, 'SELECT * FROM revenue_settings WHERE site=?', site);
export const incoming = (amount) => Number.isSafeInteger(amount) && amount > 0 && amount <= 1000000000;
const occurredAt = (value, at) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return null;
  const parsed = Date.parse(value);
  const date = Date.parse(value.slice(0, 10));
  if (!Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== value.slice(0, 10)) return null;
  return parsed >= Date.UTC(2000, 0, 1) && parsed <= at + 5 * 60000 ? parsed : null;
};

const bytes = (hex) => Uint8Array.from(hex.match(/../g), (part) => parseInt(part, 16));
const hex = (array) => Array.from(array, (part) => part.toString(16).padStart(2, '0')).join('');

async function signatureVault(env) {
  if (!/^[a-f0-9]{64}$/.test(env.ADMIN_TOKEN ?? '')) throw problem('Clé du Control Center indisponible.', 503);
  const key = await crypto.subtle.digest('SHA-256', enc.encode('wsc-stripe-v1:' + env.ADMIN_TOKEN));
  return crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function signatureContext(config, iv) {
  return { name: 'AES-GCM', iv, additionalData: enc.encode(JSON.stringify([
    config.site, config.scope, config.operator, config.endpoint, config.checkout, config.stripe_link,
  ])) };
}

export async function stripeSecret(env, config) {
  const [iv, encrypted] = config.sealed.split(':').map(bytes);
  try { return await crypto.subtle.decrypt(signatureContext(config, iv), await signatureVault(env), encrypted); }
  catch { throw problem('Clé de signature à enregistrer de nouveau dans le Control Center.', 503); }
}

export async function configureRevenue(env, input) {
  const db = env.DB;
  await requireWorkspaceSite(db, input.site);
  if (!sources.includes(input.channel) || typeof input.autoDrafts !== 'boolean') throw problem('Source ou réglage invalide.');
  const operator = typeof input.operator === 'string' ? input.operator.trim() : '';
  if (!scopes.includes(input.scope) || !operator || operator.length > 100 || /[\u0000-\u001f]/.test(operator)) {
    throw problem('Indiquez le contexte et l’exploitant propres à ce site.');
  }
  const destination = checkoutDestination(input.checkout);
  if (input.checkout !== '' && !destination) throw problem('Ce lien ne correspond pas à un format de paiement pris en charge. La console peut recevoir un CSV sans lien de paiement.');
  const previous = await activeSettings(db, input.site);
  const checkout = destination?.url ?? null;
  const stripeLink = input.channel === 'stripe' ? input.stripeLink : null;
  if (input.channel === 'stripe' && (destination?.provider !== 'stripe' || typeof stripeLink !== 'string' || !/^plink_[a-zA-Z0-9]{6,120}$/.test(stripeLink))) {
    throw problem('Indiquez l’URL Stripe et l’identifiant plink_ du même lien de paiement.');
  }
  const sameFeed = input.channel === 'stripe' && previous?.channel === 'stripe' && previous.checkout === checkout &&
    previous.scope === input.scope && previous.operator === operator && previous.stripe_link === stripeLink;
  const endpoint = input.channel === 'stripe' ? (sameFeed ? previous.endpoint : token().slice(0, 32)) : null;
  let sealed = sameFeed ? previous.sealed : null;
  const signature = input.signature ?? '';
  if (signature !== '') {
    if (input.channel !== 'stripe' || typeof signature !== 'string' || !/^whsec_[a-zA-Z0-9]{16,200}$/.test(signature)) {
      throw problem('Clé de signature Stripe invalide.');
    }
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const config = { site: input.site, scope: input.scope, operator, checkout, endpoint, stripe_link: stripeLink };
    sealed = hex(iv) + ':' + hex(new Uint8Array(await crypto.subtle.encrypt(
      signatureContext(config, iv), await signatureVault(env), enc.encode(signature)
    )));
  }
  let saved;
  try {
    saved = await select(db, `INSERT INTO revenue_settings(site,scope,operator,checkout,channel,stripe_link,endpoint,sealed,auto_drafts)
      VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(site) DO UPDATE SET scope=excluded.scope,operator=excluded.operator,
        checkout=excluded.checkout, channel=excluded.channel, stripe_link=excluded.stripe_link,
        endpoint=excluded.endpoint, sealed=excluded.sealed, auto_drafts=excluded.auto_drafts, checked=0, last_result=NULL
      WHERE revenue_settings.scope IS NULL
        OR (revenue_settings.scope=excluded.scope AND revenue_settings.operator=excluded.operator)
        OR NOT EXISTS(SELECT 1 FROM revenue_entries WHERE site=excluded.site AND channel IN ('csv','stripe'))
      RETURNING site`, input.site, input.scope, operator, checkout, input.channel, stripeLink, endpoint, sealed, +input.autoDrafts);
  } catch (error) {
    if (error.message.includes('UNIQUE constraint')) throw problem('Ce lien de paiement est déjà rattaché à un autre site.', 409);
    throw error;
  }
  if (!saved) throw problem('Ce site possède déjà un historique au nom de cet exploitant. Utilisez un dossier distinct pour un autre exploitant.', 409);
  return ownerRevenue(db, input.site);
}

export function writeEntry(db, config, channel, item, at) {
  const insert = `INSERT INTO revenue_entries(site,channel,reference,occurred,received,kind,amount,recurring)
    SELECT ?,?,?,?,?,?,?,?`;
  const binding = channel === 'stripe' ? ' AND channel=? AND endpoint=? AND sealed=?' : '';
  const guard = ' WHERE EXISTS(SELECT 1 FROM revenue_settings WHERE site=? AND scope=? AND operator=?' + binding + ')';
  // An exact repeat is a no-op. An inconsistent repeat triggers a rollback of the entire batch.
  const conflict = ` ON CONFLICT(site,channel,reference) DO UPDATE SET amount=excluded.amount
    WHERE ${channel === 'csv' ? 'occurred<>excluded.occurred OR ' : ''}kind<>excluded.kind OR amount<>excluded.amount OR recurring IS NOT excluded.recurring`;
  return db.prepare(insert + guard + conflict).bind(config.site, channel, item.reference, item.occurred, at,
    item.kind, item.amount, item.recurring, config.site, config.scope, config.operator,
    ...(channel === 'stripe' ? [channel, config.endpoint, config.sealed] : []));
}

export async function importRevenue(db, input, at = Date.now()) {
  await requireWorkspaceSite(db, input.site);
  const config = await activeSettings(db, input.site);
  if (!config?.scope || !config.operator) throw problem('Déclarez d’abord l’exploitant de ce site dans les réglages des revenus.', 409);
  if (!Array.isArray(input.entries) || !input.entries.length || input.entries.length > 40) throw problem('Saisissez 1 à 40 opérations par lot.');
  const entries = [];
  for (const [index, item] of input.entries.entries()) {
    const occurred = occurredAt(item?.date, at);
    if (!item || Object.keys(item).some((key) => !['reference', 'date', 'kind', 'amount', 'recurring'].includes(key)) ||
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/.test(item.reference ?? '') || !incoming(item.amount) ||
        !kinds.includes(item.kind) || occurred === null || ![null, true, false].includes(item.recurring) ||
        (item.kind !== 'payment' && item.recurring !== null)) throw problem('Opération invalide à la ligne ' + (index + 2) + '.');
    entries.push({ ...item, reference: await sha(item.reference), occurred, recurring: item.recurring === null ? null : +item.recurring });
  }
  try {
    const saved = await db.batch(entries.map((item) => writeEntry(db, config, 'csv', item, at)));
    return { added: saved.reduce((sum, item) => sum + item.meta.changes, 0), submitted: entries.length };
  } catch (error) {
    if (error.message.includes('revenue entry conflict')) throw problem('Une référence existe avec un montant, une date ou une catégorie différents. Lot rejeté.', 409);
    throw error;
  }
}

export async function assertCheckoutProfile(db, site, files) {
  const links = files.flatMap((page) => checkoutLinks(page.html));
  if (!links.length) return null;
  const config = await activeSettings(db, site);
  if (!config?.scope || !config.operator || links.some((link) => link !== config.checkout)) {
    throw problem('Le lien de paiement doit être enregistré pour l’exploitant de ce site dans le Control Center.', 409);
  }
  return config.checkout;
}

async function period(db, site, channel, from, to) {
  const data = await select(db, `SELECT count(*) AS entries,
    coalesce(sum(CASE WHEN kind='payment' THEN 1 ELSE 0 END),0) AS payments,
    coalesce(sum(CASE WHEN kind='payment' THEN amount ELSE 0 END),0) AS gross,
    coalesce(sum(CASE WHEN kind='refund' THEN amount ELSE 0 END),0) AS refunds,
    coalesce(sum(CASE WHEN kind='fee' THEN amount ELSE 0 END),0) AS fees,
    coalesce(sum(CASE WHEN kind='cost' THEN amount ELSE 0 END),0) AS costs,
    coalesce(sum(CASE WHEN kind='payment' AND recurring IS NULL THEN 1 ELSE 0 END),0) AS unknownRecurring,
    coalesce(sum(CASE WHEN kind='payment' AND recurring=1 THEN amount ELSE 0 END),0) AS recurringGross,
    max(received) AS lastReceipt FROM revenue_entries WHERE site=? AND channel=? AND occurred>=? AND occurred<?`,
    site, channel, from, to);
  return { from, to, ...data, net: data.gross - data.refunds, balance: data.gross - data.refunds - data.fees - data.costs };
}

export async function hubRevenue(db, site, channel, from, to, at = Date.now()) {
  const config = await activeSettings(db, site);
  const source = channel ?? config?.channel ?? 'csv';
  if (!sources.includes(source)) throw problem('Source de revenus invalide.');
  const [current, previous, today] = await Promise.all([
    period(db, site, source, from, to),
    period(db, site, source, from - (to - from), from),
    period(db, site, source, to, Math.max(at, to) + 1),
  ]);
  const totals = ({ entries, payments, refunds, gross, fees, costs, net, balance }) =>
    ({ entries, payments, refunds, gross, fees, costs, net, balance });
  const configured = Boolean(config?.scope && config?.operator);
  const coverage = source === 'stripe'
    ? 'Paiements ponctuels attribués et remboursements reçus. Frais, coûts et versements à rapprocher.'
    : 'Relevés importés en euros. Le solde couvre les frais et les coûts saisis.';
  return { source, configured, coverage, ...totals(current), previous: totals(previous), today: totals(today) };
}

async function assessCheckout(db, site, config) {
  if (!config?.scope || !config.operator) return { state: 'context', reason: 'Déclarer le contexte et l’exploitant de ce site.' };
  if (!config?.checkout) return { state: 'setup', reason: 'Associer le lien de paiement de l’offre à ce site.' };
  if (!site.active) return { state: 'unpublished', reason: 'Préparer le parcours de paiement avec le plugin sur le prochain brouillon.' };
  const base = await select(db, `SELECT r.id,r.body,r.hash FROM revisions r JOIN reviews v ON v.revision=r.id
    WHERE r.id=? AND r.site=? AND v.verdict='approve'`, site.active, site.id);
  if (!base || (await sha(base.body)) !== base.hash || !audit(base.body).ok) {
    return { state: 'blocked', reason: 'Contrôler l’intégrité de la version publiée avant de préparer une modification.' };
  }
  const files = JSON.parse(base.body);
  const existingLinks = files.flatMap((page) => checkoutLinks(page.html));
  if (existingLinks.some((link) => link !== config.checkout)) {
    return { state: 'pending', reason: 'Le site contient un autre lien de paiement. Vérifier l’offre et remplacer ce lien dans un nouveau brouillon.' };
  }
  if (existingLinks.includes(config.checkout)) {
    return { state: 'present', reason: 'Le lien de paiement configuré est déjà présent sur le site en ligne.' };
  }
  const latest = await select(db, 'SELECT id FROM revisions WHERE site=? ORDER BY created DESC,rowid DESC LIMIT 1', site.id);
  if (latest?.id !== base.id) {
    const prior = await select(db, 'SELECT draft FROM revenue_improvements WHERE site=? AND base=? AND draft=?', site.id, base.id, latest?.id ?? '');
    return prior
      ? { state: 'draft', draft: prior.draft, reason: 'Le bouton est prêt dans le brouillon. Relire le contexte et tester le lien avant publication.' }
      : { state: 'pending', reason: 'Examiner la version plus récente ou y intégrer le lien avec le plugin.' };
  }
  return { state: 'ready', base: base.id, files, reason: 'Ajouter un bouton de paiement lié à l’offre déjà configurée.' };
}

function revenueSignals(recent, previous) {
  const signals = [];
  if (recent.payments >= 5 && previous.payments >= 5 && previous.net > 0 && recent.net < 0.85 * previous.net) {
    signals.push({ kind: 'decline', action: 'Comparer les tarifs, la disponibilité et le parcours mobile. Préparer une seule variante et mesurer les résultats sur des périodes comparables.' });
  }
  if (recent.payments >= 5 && recent.refunds > 0 && recent.refunds >= 0.1 * recent.gross) {
    signals.push({ kind: 'refunds', action: 'Vérifier les motifs des remboursements et clarifier les conditions, dates ou informations sur l’offre. Les remboursements peuvent porter sur des ventes antérieures.' });
  }
  if (recent.payments && !recent.unknownRecurring && recent.recurringGross === 0) {
    signals.push({ kind: 'recurrence', action: 'Tester une formule de renouvellement cohérente avec l’activité, après vérification de la marge et des conditions applicables.' });
  }
  return signals;
}

async function revenueSnapshot(db, site, config, channel, at) {
  const id = site.id;
  const source = channel ?? config?.channel ?? 'csv';
  if (!sources.includes(source)) throw problem('Source de revenus invalide.');
  const today = Math.floor(at / day) * day;
  const [live, recent, previous, checkout, journal] = await Promise.all([
    period(db, id, source, at - 30 * day, at + 1), period(db, id, source, today - 30 * day, today),
    period(db, id, source, today - 60 * day, today - 30 * day), assessCheckout(db, site, config),
    select(db, 'SELECT max(received) AS lastReceipt FROM revenue_entries WHERE site=? AND channel=?', id, source),
  ]);
  const { files, ...proposal } = checkout;
  const context = config?.scope ? { scope: config.scope, operator: config.operator } : null;
  const coverage = source === 'stripe'
    ? 'Paiements ponctuels en euros de ce lien et remboursements rattachés à des paiements déjà reçus. Abonnements, litiges, frais et versements bancaires demandent un rapprochement séparé.'
    : 'Import en euros. Le solde retranche les frais et coûts renseignés. Les périodes se comparent à source et périmètre constants.';
  return { site: id, source, context, provider: checkoutDestination(config?.checkout)?.provider ?? null,
    checkout: context ? config.checkout : null, live, recent, previous, proposal,
    signals: source === 'stripe' ? revenueSignals(recent, previous).filter((signal) => signal.kind !== 'recurrence') : revenueSignals(recent, previous),
    lastReceipt: journal.lastReceipt, coverage };
}

export async function readRevenue(db, id, channel, at = Date.now()) {
  const [site, config] = await Promise.all([requireWorkspaceSite(db, id), activeSettings(db, id)]);
  if (!config?.scope) return { available: false, site: site.id, reason: 'Exploitant du projet à confirmer.' };
  return revenueSnapshot(db, site, config, channel, at);
}

export async function ownerRevenue(db, id, channel) {
  const [site, config] = await Promise.all([requireWorkspaceSite(db, id), activeSettings(db, id)]);
  const result = await revenueSnapshot(db, site, config, channel, Date.now());
  return { ...result, configured: {
    source: config?.channel ?? 'csv', checkout: config?.checkout ?? '', autoDrafts: config?.auto_drafts === 1,
    scope: config?.scope ?? '', operator: config?.operator ?? '', stripeLink: config?.stripe_link ?? '',
    endpoint: config?.endpoint ? '/hooks/stripe/' + config.endpoint : null, signatureStored: !!config?.sealed,
    lastCheck: config?.checked || null, lastResult: config?.last_result ?? null,
  } };
}

export async function prepareRevenueDraft(db, input) {
  const site = await requireWorkspaceSite(db, input.site);
  const config = await activeSettings(db, input.site);
  const proposal = await assessCheckout(db, site, config);
  if (proposal.state !== 'ready') return { state: proposal.state, reason: proposal.reason, id: proposal.draft ?? null };
  if (input.base && input.base !== proposal.base) throw problem('Version publiée modifiée. Relire les données avant de recommencer.', 409);
  const callToAction = '\n<section aria-label="Paiement"><p><a href="' + config.checkout + '" rel="noreferrer">Consulter l’offre et le paiement</a></p></section>\n';
  const page = proposal.files.find((file) => file.name === 'index.html');
  const closing = /<\/main\s*>/i.test(page.html) ? /<\/main\s*>/i : /<\/body\s*>/i;
  if (!closing.test(page.html)) return { state: 'blocked', reason: 'Impossible de placer le lien de façon fiable dans la page.' };
  page.html = page.html.replace(closing, (tag) => callToAction + tag);
  let body;
  try { body = pack(proposal.files); } catch (error) { throw problem(error.message, 409); }
  if (!audit(body).ok || !checkoutLinks(page.html).includes(config.checkout)) throw problem('La modification échoue au contrôle structurel.', 409);

  const id = (await sha('revenue-draft:' + site.id + ':' + proposal.base + ':' + config.checkout)).slice(0, 32);
  const now = Date.now();
  try {
    await db.batch([
      db.prepare(`INSERT INTO revisions(id,site,created,body,hash) SELECT ?,?,?,?,?
        WHERE (SELECT active FROM sites WHERE id=? AND generation=?)=?
          AND (SELECT id FROM revisions WHERE site=? ORDER BY created DESC,rowid DESC LIMIT 1)=?
          AND EXISTS(SELECT 1 FROM revenue_settings WHERE site=? AND checkout=? AND scope=? AND operator=?)`).bind(
        id, site.id, now, body, await sha(body), site.id, site.generation, proposal.base, site.id, proposal.base,
        site.id, config.checkout, config.scope, config.operator),
      db.prepare('INSERT INTO revenue_improvements(id,site,base,draft,created) VALUES(?,?,?,?,?)')
        .bind(id, site.id, proposal.base, id, now),
      db.prepare('INSERT INTO events(site,kind,detail,created) VALUES(?,?,?,?)')
        .bind(site.id, 'brouillon revenus', id, now),
    ]);
  } catch (error) {
    if (!await select(db, 'SELECT draft FROM revenue_improvements WHERE id=?', id)) {
      throw problem(error.message.includes('quota revisions') ? 'Quota de versions atteint pour ce site.' : 'Version ou réglages modifiés. Relire le projet.', 409);
    }
  }
  return { state: 'draft', id, reason: 'Brouillon créé avec contrôle structurel. Vérifier la présentation et le parcours de paiement avant l’avis humain.' };
}

export async function growthHealth(db) {
  const visible = await siteLifecycleAvailable(db) ? ' AND s.trashed_at IS NULL' : '';
  const [last, payments] = await Promise.all([
    select(db, 'SELECT checked,version,outcome FROM studio_maintenance WHERE slot=1'),
    select(db, `SELECT (SELECT count(*) FROM revenue_settings g JOIN sites s ON s.id=g.site
        WHERE g.channel='stripe' AND g.sealed IS NOT NULL${visible}) AS stripeReady,
      (SELECT count(*) FROM retired_payment_settings g JOIN sites s ON s.id=g.site
        WHERE g.channel='helloasso'${visible}) AS retiredLiveConfigurations,
      (SELECT count(*) FROM revenue_entries g JOIN sites s ON s.id=g.site
        WHERE g.channel='helloasso'${visible}) AS archivedOperations`),
  ]);
  return { version: revenueVersion, last: last?.version === revenueVersion ? last : null,
    payments: { defaultProvider: null, archivedConnector: 'disabled', ...payments } };
}

export async function growthTargets(db) {
  const { results } = await db.prepare(`SELECT s.id,s.active,g.channel AS source,g.checked
    FROM revenue_settings g JOIN sites s ON s.id=g.site
    WHERE g.auto_drafts=1 AND g.scope IS NOT NULL AND s.active IS NOT NULL ORDER BY g.checked,s.id`).all();
  return { sites: results };
}

export async function runGrowth(db, at = Date.now()) {
  let last = await select(db, 'SELECT checked,version,outcome FROM studio_maintenance WHERE slot=1');
  if (!last || last.version !== revenueVersion || at - last.checked >= day) {
    const html = '<html lang="fr"><title>Contrôle</title><meta name="description" content="Contrôle"><h1>Contrôle</h1>';
    const valid = ['https://buy.stripe.com/abc123', 'https://www.paypal.com/ncp/payment/TEST123', 'https://paymentlink.mollie.com/j2o9h']
      .every((url) => audit(pack([{ name: 'index.html', html: html + '<a href="' + url + '">Payer</a>' }])).ok);
    const retired = audit(pack([{ name: 'index.html', html: html + '<a href="https://www.helloasso.com/associations/exemple/adhesions/cotisation">Payer</a>' }])).ok;
    const invalid = audit(pack([{ name: 'index.html', html: html + '<a href="https://exemple.invalid">Payer</a>' }])).ok;
    const broken = audit(pack([{ name: 'index.html', html: html + '<a href="absente.html">Payer</a>' }])).ok;
    last = { checked: at, outcome: valid && !retired && !invalid && !broken ? 'contrôles réussis' : 'contrôles en échec' };
    await db.prepare(`INSERT INTO studio_maintenance(slot,checked,version,outcome) VALUES(1,?,?,?)
      ON CONFLICT(slot) DO UPDATE SET checked=excluded.checked,version=excluded.version,outcome=excluded.outcome`)
      .bind(at, revenueVersion, last.outcome).run();
  }
  if (last.outcome !== 'contrôles réussis') return { state: 'blocked' };
  const config = await select(db, `SELECT g.site FROM revenue_settings g JOIN sites s ON s.id=g.site
    WHERE g.auto_drafts=1 AND g.scope IS NOT NULL AND s.active IS NOT NULL AND g.checked<=? ORDER BY g.checked,g.site LIMIT 1`, at - day);
  if (!config) return { state: 'idle' };
  let result;
  try { result = await prepareRevenueDraft(db, config); }
  catch (error) { result = { state: 'blocked', reason: error.status ? error.message : 'Échec technique de la préparation du brouillon.' }; }
  await db.prepare('UPDATE revenue_settings SET checked=?,last_result=? WHERE site=?').bind(at, result.reason, config.site).run();
  return { state: result.state };
}
