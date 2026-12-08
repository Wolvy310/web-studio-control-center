import { filename, slug } from './core.js';

const dayMs = 86_400_000;
const retentionDays = 180;
const nativeDailyCap = 2_000;
const importBatchSize = 40;
const channels = new Set(['direct', 'search', 'social', 'referral', 'internal', 'unknown']);
const devices = new Set(['mobile', 'tablet', 'desktop', 'unknown']);
const importFields = new Set(['date', 'page', 'channel', 'device', 'views']);
const searchHosts = ['google.com', 'google.fr', 'google.be', 'google.ca', 'google.ch', 'google.co.uk', 'google.de',
  'google.es', 'google.it', 'bing.com', 'search.yahoo.com', 'duckduckgo.com', 'qwant.com', 'ecosia.org', 'search.brave.com'];
const socialHosts = ['facebook.com', 'fb.com', 'instagram.com', 'linkedin.com', 'x.com', 't.co', 'twitter.com',
  'tiktok.com', 'pinterest.com', 'reddit.com', 'youtube.com', 'youtu.be', 'bsky.app', 'threads.net'];
const unattended = /bot\b|crawler|spider|slurp|headless|preview|facebookexternalhit|\bcurl\b|\bwget\b/i;
const utcDay = (at) => Math.floor(at / dayMs) * dayMs;
const isoDay = (at) => new Date(at).toISOString().slice(0, 10);
const problem = (message, status = 400) => Object.assign(new Error(message), { status });
const select = (db, sql, ...values) => db.prepare(sql).bind(...values).first();
const domainMatches = (hostname, domains) => domains.some((domain) => hostname === domain || hostname.endsWith('.' + domain));

async function ensureSite(db, site) {
  if (!slug(site)) throw problem('Site invalide.');
  if (!await select(db, 'SELECT id FROM sites WHERE id=?', site)) throw problem('Site introuvable.', 404);
}

function categoryOfReferrer(value, url, site) {
  if (!value) return 'direct';
  if (value.length > 2_048) return 'unknown';
  let origin;
  try { origin = new URL(value); } catch { return 'unknown'; }
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password) return 'unknown';
  if (origin.origin === url.origin && origin.pathname.startsWith('/s/' + site + '/')) return 'internal';
  if (domainMatches(origin.hostname, searchHosts)) return 'search';
  if (domainMatches(origin.hostname, socialHosts)) return 'social';
  return 'referral';
}

function categoryOfDevice(headers, userAgent) {
  const mobileHint = headers.get('Sec-CH-UA-Mobile');
  if (/ipad|tablet/i.test(userAgent)) return 'tablet';
  if (mobileHint === '?1' || /mobile|iphone|ipod/i.test(userAgent)) return 'mobile';
  if (/android/i.test(userAgent)) return 'tablet';
  if (mobileHint === '?0' || /windows nt|macintosh|linux|cros/i.test(userAgent)) return 'desktop';
  return 'unknown';
}

export async function recordAudience(db, request, site, page, at = Date.now()) {
  if (!slug(site) || !filename(page) || request.method !== 'GET') return false;
  const headers = request.headers;
  const userAgent = (headers.get('User-Agent') ?? '').slice(0, 512);
  const purpose = ['Sec-Purpose', 'Purpose', 'X-Purpose', 'X-Moz'].map((name) => headers.get(name) ?? '').join(' ');
  if (headers.get('Sec-Fetch-Mode') !== 'navigate' || headers.get('Sec-Fetch-Dest') !== 'document' ||
      headers.get('DNT') === '1' || headers.get('Sec-GPC') === '1' ||
      /prefetch|prerender|preview/i.test(purpose) || unattended.test(userAgent)) return false;
  const url = new URL(request.url);
  const root = '/s/' + site + '/';
  if (url.pathname !== root + page && !(page === 'index.html' && url.pathname === root)) return false;

  const day = utcDay(at);
  const channel = categoryOfReferrer(headers.get('Referer'), url, site);
  const device = categoryOfDevice(headers, userAgent);
  // The aggregate and its limit are updated in the same SQL statement, including concurrent navigations.
  const saved = await db.prepare(`INSERT INTO audience_daily(site,source,day,page,channel,device,views)
    SELECT ?,'native',?,?,?,?,1
    WHERE EXISTS(SELECT 1 FROM audience_settings WHERE site=? AND enabled=1 AND since<=?)
      AND coalesce((SELECT views FROM audience_daily_counters WHERE site=? AND day=?),0)<?
    ON CONFLICT(site,source,day,page,channel,device) DO UPDATE SET views=views+1`)
    .bind(site, day, page, channel, device, site, at, site, day, nativeDailyCap).run();
  return saved.meta.changes > 0;
}

export async function configureAudience(db, input, at = Date.now()) {
  const { site, enabled } = input ?? {};
  await ensureSite(db, site);
  if (typeof enabled !== 'boolean') throw problem('Choix d’activation invalide.');
  const setting = await select(db, `INSERT INTO audience_settings(site,enabled,since) VALUES(?,?,?)
    ON CONFLICT(site) DO UPDATE SET enabled=excluded.enabled,
      since=CASE WHEN excluded.enabled=1 AND audience_settings.enabled=0 THEN excluded.since ELSE audience_settings.since END
    RETURNING enabled,since`, site, Number(enabled), enabled ? at : null);
  return { enabled: setting.enabled === 1, since: setting.since };
}

function validateImportedRow(row, position, cutoff, today) {
  const date = row?.date;
  const day = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? Date.parse(date) : NaN;
  if (!row || Object.keys(row).some((key) => !importFields.has(key)) ||
      !Number.isFinite(day) || day < cutoff || day > today || isoDay(day) !== date ||
      !filename(row.page) || !channels.has(row.channel) || !devices.has(row.device) ||
      !Number.isSafeInteger(row.views) || row.views < 0 || row.views > 1_000_000) {
    throw problem('Ligne d’audience invalide à la ligne ' + (position + 2) + '.');
  }
  return day;
}

export async function importAudience(db, input, at = Date.now()) {
  const { site, rows } = input ?? {};
  await ensureSite(db, site);
  if (!Array.isArray(rows) || !rows.length || rows.length > importBatchSize) {
    throw problem('Importer de 1 à ' + importBatchSize + ' lignes d’audience par lot.');
  }
  const today = utcDay(at);
  const cutoff = today - retentionDays * dayMs;
  const seen = new Set();
  const statements = rows.map((row, position) => {
    const day = validateImportedRow(row, position, cutoff, today);
    const key = [day, row.page, row.channel, row.device].join('/');
    if (seen.has(key)) throw problem('Agrégat d’audience répété à la ligne ' + (position + 2) + '.');
    seen.add(key);
    return db.prepare(`INSERT INTO audience_daily(site,source,day,page,channel,device,views) VALUES(?,'import',?,?,?,?,?)
      ON CONFLICT(site,source,day,page,channel,device) DO UPDATE SET views=excluded.views WHERE views<>excluded.views`)
      .bind(site, day, row.page, row.channel, row.device, row.views);
  });
  try {
    const saved = await db.batch(statements);
    return { added: saved.reduce((count, result) => count + result.meta.changes, 0), submitted: statements.length };
  } catch (error) {
    if (error.message.includes('audience import conflict')) {
      throw problem('Un agrégat existe avec un autre total de vues. Lot rejeté.', 409);
    }
    throw error;
  }
}

function periodBounds(days, source, at) {
  if (![7, 30, 90].includes(days) || !['native', 'import'].includes(source)) throw problem('Période ou source d’audience invalide.');
  const to = utcDay(at);
  return { from: to - days * dayMs, to };
}

export async function audiencePortfolio(db, siteIds, { days = 30, source = 'native', at = Date.now() } = {}) {
  const { from, to } = periodBounds(days, source, at);
  if (!Array.isArray(siteIds) || siteIds.length > 5 || !siteIds.every(slug)) throw problem('Liste de sites invalide.');
  const summaries = new Map(siteIds.map((site) => [site, { views: null, todayViews: null }]));
  if (!summaries.size) return summaries;
  const placeholders = Array.from(summaries, () => '?').join(',');
  const { results } = await db.prepare(`SELECT site,
    sum(CASE WHEN day<? THEN views END) AS views,
    sum(CASE WHEN day=? THEN views END) AS todayViews
    FROM audience_daily WHERE site IN (${placeholders}) AND source=? AND day>=? AND day<=? GROUP BY site`)
    .bind(to, to, ...summaries.keys(), source, from, to).all();
  for (const { site, views, todayViews } of results) summaries.set(site, { views, todayViews });
  return summaries;
}

export async function audienceSnapshot(db, site, { days = 30, source = 'native', at = Date.now() } = {}) {
  const { from, to } = periodBounds(days, source, at);
  await ensureSite(db, site);
  const previousFrom = from - days * dayMs;
  const group = (column, limit) => db.prepare(`SELECT ${column},sum(views) AS views FROM audience_daily
    WHERE site=? AND source=? AND day>=? AND day<? GROUP BY ${column} ORDER BY views DESC,${column} LIMIT ?`)
    .bind(site, source, from, to, limit);
  const [settings, totals, pages, channelGroups, deviceGroups, capped] = await db.batch([
    db.prepare('SELECT enabled,since FROM audience_settings WHERE site=?').bind(site),
    db.prepare(`SELECT day,sum(views) AS views FROM audience_daily
      WHERE site=? AND source=? AND day>=? AND day<=? GROUP BY day`).bind(site, source, previousFrom, to),
    group('page', 12), group('channel', channels.size), group('device', devices.size),
    db.prepare(`SELECT day FROM audience_daily_counters WHERE site=? AND ?='native' AND day>=? AND day<=? AND views>=?`)
      .bind(site, source, previousFrom, to, nativeDailyCap),
  ]);
  const setting = settings.results[0];
  const daily = new Map(totals.results.map(({ day, views }) => [day, views]));
  const series = Array.from({ length: days }, (_, index) => {
    const day = from + index * dayMs;
    return { date: isoDay(day), views: daily.get(day) ?? null };
  });
  const current = series.filter(({ views }) => views !== null);
  const previous = totals.results.filter(({ day }) => day < from);
  const sum = (observations) => observations.length ? observations.reduce((value, { views }) => value + views, 0) : null;
  return {
    source, enabled: setting?.enabled === 1, since: setting?.since ?? null, from, to,
    views: sum(current), previousViews: sum(previous), todayViews: daily.get(to) ?? null,
    coverageDays: current.length, previousCoverageDays: previous.length, series,
    pages: pages.results, channels: channelGroups.results, devices: deviceGroups.results,
    cappedDays: capped.results.filter(({ day }) => day >= from && day < to).length,
    previousCappedDays: capped.results.filter(({ day }) => day < from).length,
    todayCapped: capped.results.some(({ day }) => day === to),
  };
}

export async function pruneAudience(db, at = Date.now()) {
  const cutoff = utcDay(at) - retentionDays * dayMs;
  const [daily, counters] = await db.batch([
    db.prepare(`DELETE FROM audience_daily WHERE (site,source,day,page,channel,device) IN (
      SELECT site,source,day,page,channel,device FROM audience_daily WHERE day<? ORDER BY day LIMIT 1000
    )`).bind(cutoff),
    db.prepare('DELETE FROM audience_daily_counters WHERE day<?').bind(cutoff),
  ]);
  return { daily: daily.meta.changes, counters: counters.meta.changes };
}
