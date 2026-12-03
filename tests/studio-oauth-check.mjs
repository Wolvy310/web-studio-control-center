import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Miniflare } from 'miniflare';
import { MockAgent } from 'undici';

const client = 'https://chatgpt.com/oauth/client.json';
const callback = 'https://chatgpt.com/connector_platform_oauth_redirect';
const scope = 'studio:workspace';
const pairKey = '1'.repeat(64);
const digest = value => createHash('sha256').update(value);
const mocks = new MockAgent();
mocks.disableNetConnect();
mocks.get('https://chatgpt.com').intercept({ method: 'GET', path: '/oauth/client.json' })
  .reply(200, {
    client_id: client, client_name: 'ChatGPT local fixture', redirect_uris: [callback],
    grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'],
    token_endpoint_auth_method: 'none',
  }, { headers: { 'Content-Type': 'application/json' } }).persist();

const artifact = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../dist/index.js', import.meta.url));
const worker = new Miniflare({
  modules: true, script: readFileSync(artifact, 'utf8'),
  compatibilityDate: '2026-12-03', compatibilityFlags: ['global_fetch_strictly_public'],
  kvNamespaces: ['OAUTH_KV'], d1Databases: ['DB'], fetchMock: mocks,
});

try {
  const db = await worker.getD1Database('DB');
  await db.prepare('CREATE TABLE studio_connection (slot INTEGER PRIMARY KEY, secret_hash TEXT, updated INTEGER)').run();
  await db.prepare('INSERT INTO studio_connection VALUES (1, ?, 1)').bind(digest(pairKey).digest('hex')).run();
  const origin = (await worker.ready).origin;
  const resource = origin + '/studio-mcp';
  const rpc = (token, method, params) => worker.dispatchFetch(resource, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const denied = await rpc(null,'tools/list');
  assert.equal(denied.status, 401);
  assert.match(denied.headers.get('WWW-Authenticate'), /resource_metadata/);
  const metadata = await (await worker.dispatchFetch(origin + '/.well-known/oauth-authorization-server')).json();
  assert.equal(metadata.client_id_metadata_document_supported, true);
  const verifier = 'x'.repeat(48);
  const query = new URLSearchParams({
    client_id: client, redirect_uri: callback, resource, response_type: 'code', scope, state: 'local-test',
    code_challenge_method: 'S256', code_challenge: digest(verifier).digest('base64url'),
  });
  const consent = await worker.dispatchFetch(metadata.authorization_endpoint + '?' + query);
  const html = await consent.text();
  assert.equal(consent.status, 200, html.slice(0, 360));
  assert.equal(consent.headers.get('Referrer-Policy'), 'same-origin');
  const cookies = consent.headers.getSetCookie().map(value => value.split(';')[0]).join('; ');
  const handle = html.match(/name="handle" value="([^"]+)"/)?.[1];
  assert.ok(cookies && handle);
  const submitConsent = requestOrigin => worker.dispatchFetch(metadata.authorization_endpoint, {
    method: 'POST', redirect: 'manual',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: requestOrigin, Cookie: cookies },
    body: new URLSearchParams({ choice: 'allow', key: pairKey, handle }),
  });
  assert.equal((await submitConsent('null')).status, 403);
  assert.equal((await submitConsent('https://other.invalid')).status, 403);
  const approve = await submitConsent(origin);
  assert.equal(approve.status, 302, (await approve.clone().text()).slice(0, 360));
  assert.equal(approve.headers.get('Referrer-Policy'), 'no-referrer');
  const redirect = new URL(approve.headers.get('Location'));
  assert.equal(redirect.origin + redirect.pathname, callback);
  assert.equal(redirect.searchParams.get('state'), 'local-test');
  const code = redirect.searchParams.get('code');
  assert.ok(code);
  const exchange = await worker.dispatchFetch(metadata.token_endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', client_id: client, redirect_uri: callback,
      resource, code, code_verifier: verifier }),
  });
  const tokens = await exchange.json();
  assert.equal(exchange.status, 200, tokens.error_description ?? tokens.error);
  assert.ok(tokens.access_token && tokens.refresh_token);
  const activated = await rpc(tokens.access_token, 'tools/call', { name: 'studio_status' });
  assert.equal(activated.status, 200);
  assert.equal(JSON.parse((await activated.json()).result.content[0].text).connected, true);
  await db.prepare('DELETE FROM studio_connection WHERE slot = 1').run();
  const revoked = await rpc(tokens.access_token, 'tools/call', { name: 'studio_status' });
  assert.equal(revoked.status, 401);
  console.log('OAuth Worker : métadonnées, PKCE, consentement, accès et révocation vérifiés.');
} finally {
  await worker.dispose();
  await mocks.close();
}
