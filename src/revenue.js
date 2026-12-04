import { audit, enc, pack, sha, slug, token } from './core.js';
import { checkoutDestination, checkoutLinks } from './checkout.js';

export const revenueVersion = '0.4.0';
const day = 86400000;
const sources = ['csv', 'helloasso'];
const kinds = ['payment', 'refund', 'fee', 'cost'];
const problem = (message, status = 400) => Object.assign(new Error(message), { status });
const select = (db, sql, ...args) => db.prepare(sql).bind(...args).first();
const activeSettings = (db, site) => select(db, 'SELECT * FROM revenue_settings WHERE site=?', site);
const incoming = (amount) => Number.isSafeInteger(amount) && amount > 0 && amount <= 1000000000;
const occurredAt = (value, at) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return null;
  const parsed = Date.parse(value);
  const date = Date.parse(value.slice(0, 10));
  if (!Number.isFinite(date) || new Date(date).toISOString().slice(0, 10) !== value.slice(0, 10)) return null;
  return parsed >= Date.UTC(2000, 0, 1) && parsed <= at + 5 * 60000 ? parsed : null;
};

async function findSite(db, site) {
  if (!slug(site)) throw problem('Site invalide.');
  const result = await select(db, 'SELECT id,active,generation FROM sites WHERE id=?', site);
  if (!result) throw problem('Site introuvable.', 404);
  return result;
}

const bytes = (hex) => Uint8Array.from(hex.match(/../g), (part) => parseInt(part, 16));
const hex = (array) => Array.from(array, (part) => part.toString(16).padStart(2, '0')).join('');

async function signatureVault(env) {
  if (!/^[a-f0-9]{64}$/.test(env.ADMIN_TOKEN ?? '')) throw problem('Clé du Control Center indisponible.', 503);
  const key = await crypto.subtle.digest('SHA-256', enc.encode('wsc-helloasso-v1:' + env.ADMIN_TOKEN));
  return crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

function signatureContext(config, iv) {
  return { name: 'AES-GCM', iv, additionalData: enc.encode(config.site + ':' + config.endpoint + ':' + config.checkout) };
}

export async function configureRevenue(env, input) {
  const db = env.DB;
  await findSite(db, input.site);
  if (!sources.includes(input.channel) || typeof input.autoDrafts !== 'boolean') throw problem('Source ou réglage invalide.');
  const destination = checkoutDestination(input.checkout);
  if (input.checkout !== '' && !destination) throw problem('Utilisez un lien public de campagne HelloAsso ou un lien de paiement Stripe pris en charge.');
  if (input.autoDrafts && !destination) throw problem('Un lien de paiement est nécessaire pour préparer un brouillon automatique.');
  const previous = await activeSettings(db, input.site);
  const checkout = destination?.url ?? null;
  const canReuse = destination?.provider === 'helloasso' && previous?.checkout === checkout && previous?.sealed;
  let endpoint = canReuse ? previous.endpoint : null;
  let sealed = canReuse ? previous.sealed : null;
  const signature = input.signature ?? '';
  if (signature !== '') {
    if (destination?.provider !== 'helloasso' || typeof signature !== 'string' || !/^[\x21-\x7e]{16,512}$/.test(signature)) {
      throw problem('Clé de signature HelloAsso invalide.');
    }
    endpoint ??= token().slice(0, 32);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const config = { site: input.site, checkout, endpoint };
    sealed = hex(iv) + ':' + hex(new Uint8Array(await crypto.subtle.encrypt(
      signatureContext(config, iv), await signatureVault(env), enc.encode(signature)
    )));
  } else if (destination?.provider === 'helloasso') {
    endpoint ??= previous?.checkout === checkout ? previous.endpoint || token().slice(0, 32) : token().slice(0, 32);
  }
  if (input.channel === 'helloasso' && destination?.provider !== 'helloasso') throw problem('Un formulaire public HelloAsso est requis pour la collecte en direct.');
  if (input.channel !== 'helloasso') {
    endpoint = null;
    sealed = null;
  }
  await db.prepare(`INSERT INTO revenue_settings(site,checkout,channel,endpoint,sealed,auto_drafts) VALUES(?,?,?,?,?,?)
    ON CONFLICT(site) DO UPDATE SET checkout=excluded.checkout, channel=excluded.channel,
      endpoint=excluded.endpoint, sealed=excluded.sealed, auto_drafts=excluded.auto_drafts, checked=0, last_result=NULL`)
    .bind(input.site, checkout, input.channel, endpoint, sealed, +input.autoDrafts).run();
  return ownerRevenue(db, input.site);
}

function writeEntry(db, site, channel, item, at, webhook) {
  const insert = `INSERT INTO revenue_entries(site,channel,reference,occurred,received,kind,amount,recurring)
    SELECT ?,?,?,?,?,?,?,?`;
  const guard = webhook ? ' WHERE EXISTS(SELECT 1 FROM revenue_settings WHERE site=? AND endpoint=? AND sealed IS ?)' : ' WHERE 1';
  // An exact repeat is a no-op. An inconsistent repeat triggers a rollback of the entire batch.
  const conflict = ` ON CONFLICT(site,channel,reference) DO UPDATE SET amount=excluded.amount
    WHERE occurred<>excluded.occurred OR kind<>excluded.kind OR amount<>excluded.amount OR recurring IS NOT excluded.recurring`;
  return db.prepare(insert + guard + conflict).bind(site, channel, item.reference, item.occurred, at,
    item.kind, item.amount, item.recurring, ...(webhook ? [site, webhook.endpoint, webhook.sealed] : []));
}

export async function importRevenue(db, input, at = Date.now()) {
  await findSite(db, input.site);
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
    const saved = await db.batch(entries.map((item) => writeEntry(db, input.site, 'csv', item, at)));
    return { added: saved.reduce((sum, item) => sum + item.meta.changes, 0), submitted: entries.length };
  } catch (error) {
    if (error.message.includes('revenue entry conflict')) throw problem('Une référence existe avec un montant, une date ou une catégorie différents. Lot rejeté.', 409);
    throw error;
  }
}

export function helloAssoEntries(notification, destination, at) {
  if (notification?.eventType !== 'Payment') return [];
  const payment = notification.data;
  const order = payment?.order;
  if (order?.organizationSlug !== destination.organization || order?.formSlug !== destination.form ||
      String(order?.formType ?? '').toLowerCase() !== destination.type) return [];
  if (!['Authorized', 'Refunding', 'Refunded'].includes(payment.state)) return [];
  if (payment.amount === 0) return [];
  const occurred = occurredAt(payment.date, at);
  if (!Number.isSafeInteger(payment.id) || payment.id < 1 || !incoming(payment.amount) || occurred === null) {
    throw problem('Notification de paiement incomplète.');
  }
  const result = [{ reference: 'payment:' + payment.id, occurred, kind: 'payment', amount: payment.amount, recurring: null }];
  const refunds = payment.refundOperations ?? [];
  if (!Array.isArray(refunds) || refunds.length > 20) throw problem('Notification de remboursement invalide.');
  for (const refund of refunds) {
    if (typeof refund?.status !== 'string' || refund.status.toLowerCase() !== 'processed') continue;
    const refundDate = occurredAt(refund.meta?.updatedAt, at);
    if (!Number.isSafeInteger(refund.id) || refund.id < 1 || !incoming(refund.amount) || refundDate === null) {
      throw problem('Date ou montant de remboursement invalide.');
    }
    result.push({ reference: 'refund:' + refund.id, occurred: refundDate, kind: 'refund', amount: refund.amount, recurring: null });
  }
  return result;
}

async function webhookBody(request) {
  const input = request.body?.getReader();
  if (!input) throw problem('Notification vide.');
  const buffer = new Uint8Array(128000);
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await input.read();
      if (done) return buffer.subarray(0, length);
      if (length + value.byteLength > buffer.byteLength) throw problem('Notification trop volumineuse.', 413);
      buffer.set(value, length);
      length += value.byteLength;
    }
  } finally {
    await input.cancel().catch(() => undefined);
  }
}

export async function receiveHelloAsso(request, env, endpoint, at = Date.now()) {
  if (request.method !== 'POST') throw problem('Méthode interdite.', 405);
  const config = await select(env.DB, 'SELECT * FROM revenue_settings WHERE endpoint=? AND channel=?', endpoint, 'helloasso');
  if (!config) throw problem('Canal HelloAsso indisponible.', 404);
  // HelloAsso supplies HMAC to partners. Associations use the documented production sender IP on direct Cloudflare ingress.
  const signed = Boolean(config.sealed);
  const signature = request.headers.get('x-ha-signature');
  if (signed && !/^[0-9a-f]{64}$/i.test(signature ?? '')) throw problem('Signature invalide.', 401);
  if (!signed && (!request.cf || request.headers.has('cf-worker') || request.headers.has('cf-ew-via') ||
      request.headers.get('cf-connecting-ip') !== '51.138.206.200')) throw problem('Origine HelloAsso invalide.', 401);
  const raw = await webhookBody(request);
  if (signed) {
    const [iv, encrypted] = config.sealed.split(':').map(bytes);
    let secret;
    try { secret = await crypto.subtle.decrypt(signatureContext(config, iv), await signatureVault(env), encrypted); }
    catch { throw problem('Clé de signature HelloAsso à enregistrer de nouveau.', 503); }
    const key = await crypto.subtle.importKey('raw', secret, { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
    if (!await crypto.subtle.verify('HMAC', key, bytes(signature), raw)) throw problem('Signature invalide.', 401);
  }
  let payload;
  try { payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)); }
  catch { throw problem('Notification illisible.'); }
  const entries = helloAssoEntries(payload, checkoutDestination(config.checkout), at);
  if (entries.length) {
    await env.DB.batch(entries.map((item) => writeEntry(env.DB, config.site, 'helloasso', item, at, config)));
  }
  return { ok: true };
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

async function assessCheckout(db, site, config) {
  if (!config?.checkout) return { state: 'setup', reason: 'Associer le lien de paiement de l’offre à ce site.' };
  if (!site.active) return { state: 'unpublished', reason: 'Préparer le parcours de paiement avec le plugin sur le prochain brouillon.' };
  const base = await select(db, `SELECT r.id,r.body,r.hash FROM revisions r JOIN reviews v ON v.revision=r.id
    WHERE r.id=? AND r.site=? AND v.verdict='approve'`, site.active, site.id);
  if (!base || (await sha(base.body)) !== base.hash || !audit(base.body).ok) {
    return { state: 'blocked', reason: 'Contrôler l’intégrité de la version publiée avant de préparer une modification.' };
  }
  const files = JSON.parse(base.body);
  if (files.some((page) => checkoutLinks(page.html).includes(config.checkout))) {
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

export async function readRevenue(db, id, channel, at = Date.now()) {
  const site = await findSite(db, id);
  const config = await activeSettings(db, id);
  const source = channel ?? config?.channel ?? 'csv';
  if (!sources.includes(source)) throw problem('Source de revenus invalide.');
  const today = Math.floor(at / day) * day;
  const [live, recent, previous, checkout, journal] = await Promise.all([
    period(db, id, source, at - 30 * day, at + 1), period(db, id, source, today - 30 * day, today),
    period(db, id, source, today - 60 * day, today - 30 * day), assessCheckout(db, site, config),
    select(db, 'SELECT max(received) AS lastReceipt FROM revenue_entries WHERE site=? AND channel=?', id, source),
  ]);
  const { files, ...proposal } = checkout;
  return { site: id, source, checkout: config?.checkout ?? null, live, recent, previous, proposal,
    signals: revenueSignals(recent, previous), lastReceipt: journal.lastReceipt,
    coverage: 'Montants en EUR, par source. Le solde retranche les frais et coûts saisis. Il dépend des données reçues et ne couvre ni les litiges bancaires HelloAsso ni le rapprochement bancaire et fiscal. Les périodes ne prouvent pas l’effet d’une version.' };
}

export async function ownerRevenue(db, id, channel) {
  const result = await readRevenue(db, id, channel);
  const config = await activeSettings(db, id);
  return { ...result, configured: {
    source: config?.channel ?? 'csv', checkout: config?.checkout ?? '', autoDrafts: config?.auto_drafts === 1,
    endpoint: config?.endpoint ? '/hooks/helloasso/' + config.endpoint : null, signatureStored: !!config?.sealed,
    lastCheck: config?.checked || null, lastResult: config?.last_result ?? null,
  } };
}

export async function prepareRevenueDraft(db, input) {
  const site = await findSite(db, input.site);
  const config = await activeSettings(db, input.site);
  const proposal = await assessCheckout(db, site, config);
  if (proposal.state !== 'ready') return { state: proposal.state, reason: proposal.reason, id: proposal.draft ?? null };
  if (input.base && input.base !== proposal.base) throw problem('Version publiée modifiée. Relire les données avant de recommencer.', 409);
  const label = checkoutDestination(config.checkout).provider === 'helloasso' ? 'Voir l’offre sur HelloAsso' : 'Consulter l’offre et le paiement';
  const callToAction = '\n<section aria-label="Paiement"><p><a href="' + config.checkout + '" rel="noreferrer">' + label + '</a></p></section>\n';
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
          AND (SELECT checkout FROM revenue_settings WHERE site=?)=?`).bind(
        id, site.id, now, body, await sha(body), site.id, site.generation, proposal.base, site.id, proposal.base, site.id, config.checkout),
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
  return { version: revenueVersion, last: (await select(db, 'SELECT checked,version,outcome FROM studio_maintenance WHERE slot=1')) ?? null };
}

export async function growthTargets(db) {
  const { results } = await db.prepare(`SELECT s.id,s.active,g.channel AS source,g.checked
    FROM revenue_settings g JOIN sites s ON s.id=g.site
    WHERE g.auto_drafts=1 AND s.active IS NOT NULL ORDER BY g.checked,s.id`).all();
  return { sites: results };
}

export async function runGrowth(db, at = Date.now()) {
  let last = (await growthHealth(db)).last;
  if (!last || last.version !== revenueVersion || at - last.checked >= day) {
    const html = '<html lang="fr"><title>Contrôle</title><meta name="description" content="Contrôle"><h1>Contrôle</h1>';
    const url = 'https://www.helloasso.com/associations/exemple/adhesions/cotisation';
    const valid = audit(pack([{ name: 'index.html', html: html + '<a href="' + url + '">Payer</a>' }])).ok;
    const invalid = audit(pack([{ name: 'index.html', html: html + '<a href="https://exemple.invalid">Payer</a>' }])).ok;
    const broken = audit(pack([{ name: 'index.html', html: html + '<a href="absente.html">Payer</a>' }])).ok;
    last = { checked: at, outcome: valid && !invalid && !broken ? 'contrôles réussis' : 'contrôles en échec' };
    await db.prepare(`INSERT INTO studio_maintenance(slot,checked,version,outcome) VALUES(1,?,?,?)
      ON CONFLICT(slot) DO UPDATE SET checked=excluded.checked,version=excluded.version,outcome=excluded.outcome`)
      .bind(at, revenueVersion, last.outcome).run();
  }
  if (last.outcome !== 'contrôles réussis') return { state: 'blocked' };
  const config = await select(db, `SELECT g.site FROM revenue_settings g JOIN sites s ON s.id=g.site
    WHERE g.auto_drafts=1 AND s.active IS NOT NULL AND g.checked<=? ORDER BY g.checked,g.site LIMIT 1`, at - day);
  if (!config) return { state: 'idle' };
  let result;
  try { result = await prepareRevenueDraft(db, config); }
  catch (error) { result = { state: 'blocked', reason: error.status ? error.message : 'Échec technique de la préparation du brouillon.' }; }
  await db.prepare('UPDATE revenue_settings SET checked=?,last_result=? WHERE site=?').bind(at, result.reason, config.site).run();
  return { state: result.state };
}
