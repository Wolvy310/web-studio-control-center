import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { audiencePortfolio, audienceSnapshot, configureAudience, importAudience, pruneAudience, recordAudience } from '../src/audience.js';
import { env } from './adapter.js';

const day = 86_400_000;
const today = Date.UTC(2026, 11, 8);
const at = today + 12 * 60 * 60 * 1000;
const site = 'atelier';
const secondSite = 'autre-atelier';
const page = 'index.html';
const date = (previousDays) => new Date(today - previousDays * day).toISOString().slice(0, 10);
const navigation = {
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Dest': 'document',
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/133.0.0.0 Safari/537.36',
};

function fixture(t) {
  const { DB, sqlite } = env();
  sqlite.exec(readFileSync(new URL('../migrations/0006_audience.sql', import.meta.url), 'utf8'));
  sqlite.prepare('INSERT INTO sites(id,name) VALUES (?,?)').run(site, 'Atelier');
  sqlite.prepare('INSERT INTO sites(id,name) VALUES (?,?)').run(secondSite, 'Autre atelier');
  t.after(() => sqlite.close());
  return { DB, sqlite };
}

function request(path = '/s/atelier/', headers = {}, method = 'GET') {
  return new Request('https://center.test' + path, { method, headers: { ...navigation, ...headers } });
}

function row(days, more = {}) {
  return { date: date(days), page, channel: 'direct', device: 'desktop', views: 10, ...more };
}

test('Collecte désactivée initialement, ciblée par site et reprenable après désactivation', async (t) => {
  const { DB } = fixture(t);
  const view = (when = at) => recordAudience(DB, request(), site, page, when);
  assert.equal(await view(), false);
  assert.deepEqual(await configureAudience(DB, { site, enabled: true }, today), { enabled: true, since: today });
  assert.equal(await view(), true);
  assert.equal(await recordAudience(DB, request('/s/' + secondSite + '/'), secondSite, page, at), false);
  assert.deepEqual(await configureAudience(DB, { site, enabled: true }, at), { enabled: true, since: today });
  assert.deepEqual(await configureAudience(DB, { site, enabled: false }, at), { enabled: false, since: today });
  assert.equal(await view(), false);
  const restartedAt = at + 1000;
  assert.deepEqual(await configureAudience(DB, { site, enabled: true }, restartedAt), { enabled: true, since: restartedAt });
  assert.equal(await view(at), false);
  assert.equal(await view(restartedAt), true);
  assert.equal((await audienceSnapshot(DB, site, { at })).todayViews, 2);
  assert.equal((await audienceSnapshot(DB, secondSite, { at })).todayViews, null);
  await assert.rejects(() => configureAudience(DB, { site: 'inconnu', enabled: true }), { status: 404 });
});

test('Navigation admissible uniquement et stockage limité à des catégories agrégées', async (t) => {
  const { DB, sqlite } = fixture(t);
  const when = at - day;
  await configureAudience(DB, { site, enabled: true }, today - 2 * day);
  const cases = [
    [request('/preview'), false],
    [request('/s/atelier/', {}, 'HEAD'), false],
    [request('/s/atelier/', { 'Sec-Fetch-Dest': 'iframe' }), false],
    [request('/s/atelier/', { 'Sec-Fetch-Mode': 'cors' }), false],
    [request('/s/atelier/', { 'Sec-Purpose': 'prefetch;prerender' }), false],
    [request('/s/atelier/', { 'User-Agent': 'Googlebot/2.1' }), false],
    [request('/s/atelier/', { 'DNT': '1' }), false],
    [request('/s/atelier/', { 'Sec-GPC': '1' }), false],
    [request('/s/atelier/?message=confidentiel', { Referer: 'https://www.google.fr/search?q=histoire-privee',
      'Sec-CH-UA-Mobile': '?1', Cookie: 'personal-identifier=secret', 'CF-Connecting-IP': '192.0.2.1' }), true],
    [request('/s/atelier/index.html', { Referer: 'https://center.test/s/atelier/presentation.html?code=secret' }), true],
    [request('/s/atelier/index.html', { Referer: 'https://exemple.net/route-privee',
      'User-Agent': 'Mozilla/5.0 (iPad; CPU OS 16_1 like Mac OS X)' }), true],
    [request('/s/atelier/index.html', { Referer: 'https://www.google.fr.exemple.net/route-privee' }), true],
  ];
  for (const [req, counted] of cases) assert.equal(await recordAudience(DB, req, site, page, when), counted);
  const stored = sqlite.prepare('SELECT * FROM audience_daily ORDER BY channel,device').all();
  assert.deepEqual(stored.map(({ channel, device, views }) => [channel, device, views]), [
    ['internal', 'desktop', 1], ['referral', 'desktop', 1], ['referral', 'tablet', 1], ['search', 'mobile', 1],
  ]);
  assert.deepEqual(Object.keys(stored[0]), ['site', 'source', 'day', 'page', 'channel', 'device', 'views']);
  assert.doesNotMatch(JSON.stringify(stored), /histoire-privee|personal-identifier|192\.0\.2\.1|route-privee|confidentiel/);
  const snapshot = await audienceSnapshot(DB, site, { at, days: 7 });
  assert.equal(snapshot.views, 4);
  assert.equal(snapshot.coverageDays, 1);
  assert.equal(snapshot.todayViews, null);
  assert.deepEqual(snapshot.series.at(-1), { date: date(1), views: 4 });
  assert.deepEqual(snapshot.series.at(-2), { date: date(2), views: null });
});

test('Plafond atomique et jours plafonnés isolés par site et par source', async (t) => {
  const { DB, sqlite } = fixture(t);
  await configureAudience(DB, { site, enabled: true }, today - 8 * day);
  sqlite.prepare('INSERT INTO audience_daily(site,source,day,page,channel,device,views) VALUES(?,?,?,?,?,?,?)')
    .run(site, 'native', today - day, page, 'direct', 'desktop', 1999);
  const results = await Promise.all([
    recordAudience(DB, request(), site, page, at - day),
    recordAudience(DB, request(), site, page, at - day),
  ]);
  assert.equal(results.filter(Boolean).length, 1);
  const snapshot = await audienceSnapshot(DB, site, { at, days: 7 });
  assert.equal(snapshot.views, 2000);
  assert.equal(snapshot.cappedDays, 1);
  assert.equal(snapshot.previousCappedDays, 0);
  assert.equal(snapshot.todayCapped, false);
  assert.equal((await audienceSnapshot(DB, site, { at, source: 'import' })).cappedDays, 0);
  assert.equal((await audienceSnapshot(DB, secondSite, { at })).cappedDays, 0);
  assert.equal(await recordAudience(DB, request(), site, page, at), true);
});

test('Import atomique, relance idempotente et séparation des périodes, sites et sources', async (t) => {
  const { DB } = fixture(t);
  const rows = [row(1, { views: 11 }), row(2, { views: 0 }), row(8, { views: 9 }), row(0, { views: 6 })];
  const add = (input) => importAudience(DB, { site, rows: input }, at);
  assert.deepEqual(await add(rows), { added: 4, submitted: 4 });
  assert.deepEqual(await add(rows), { added: 0, submitted: 4 });
  await assert.rejects(() => add([row(3), row(1, { views: 12 })]), { status: 409 });
  await assert.rejects(() => add([row(3), row(4, { page: '/mon-compte?email=test' })]), { status: 400 });
  await assert.rejects(() => add([row(3, { date: '2026-02-31' })]), { status: 400 });
  await assert.rejects(() => add([row(3, { date: date(-1) })]), { status: 400 });
  await assert.rejects(() => add([row(3, { date: date(181) })]), { status: 400 });
  await assert.rejects(() => add([row(3, { ip: '192.0.2.1' })]), { status: 400 });
  await assert.rejects(() => add([row(3), row(3)]), { status: 400 });
  await assert.rejects(() => audienceSnapshot(DB, site, { at, days: 1 }), { status: 400 });
  const snapshot = await audienceSnapshot(DB, site, { at, days: 7, source: 'import' });
  assert.equal(snapshot.views, 11);
  assert.equal(snapshot.previousViews, 9);
  assert.equal(snapshot.todayViews, 6);
  assert.equal(snapshot.coverageDays, 2);
  assert.equal(snapshot.previousCoverageDays, 1);
  assert.equal(snapshot.from, today - 7 * day);
  assert.equal(snapshot.to, today);
  assert.deepEqual(snapshot.series.slice(-3).map(({ views }) => views), [null, 0, 11]);
  assert.equal((await audienceSnapshot(DB, site, { at })).views, null);
  assert.equal((await audienceSnapshot(DB, secondSite, { at, source: 'import' })).views, null);
  const portfolio = await audiencePortfolio(DB, [site, secondSite], { at, days: 7, source: 'import' });
  assert.deepEqual(portfolio.get(site), { views: snapshot.views, todayViews: snapshot.todayViews });
  assert.deepEqual(portfolio.get(secondSite), { views: null, todayViews: null });
  assert.deepEqual(await audiencePortfolio(DB, [], { at }), new Map());
});

test('Rétention de 180 jours complets et conservation du seuil de comparaison', async (t) => {
  const { DB, sqlite } = fixture(t);
  const insert = sqlite.prepare('INSERT INTO audience_daily(site,source,day,page,channel,device,views) VALUES(?,?,?,?,?,?,?)');
  insert.run(site, 'native', today - 181 * day, page, 'direct', 'desktop', 5);
  insert.run(site, 'import', today - 182 * day, page, 'direct', 'desktop', 8);
  insert.run(site, 'native', today - 180 * day, page, 'direct', 'desktop', 2);
  assert.deepEqual(await pruneAudience(DB, at), { daily: 2, counters: 1 });
  const snapshot = await audienceSnapshot(DB, site, { at, days: 90 });
  assert.equal(snapshot.views, null);
  assert.equal(snapshot.previousViews, 2);
  assert.equal(snapshot.previousCoverageDays, 1);
  assert.deepEqual(await pruneAudience(DB, at), { daily: 0, counters: 0 });
});
