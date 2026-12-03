import { AuthorizationError, CimdFetchError, OAuthProvider } from '@cloudflare/workers-oauth-provider';
import { equal, sha } from './core.js';
import { activeStudioGrant, ownerStudioGrant, studioMcp } from './studio-mcp.js';
import { isDigest } from './studio-quality.js';

const resourcePath = '/studio-mcp';
const authorizePath = '/studio/oauth/authorize';
const tokenPath = '/studio/oauth/token';
const scope = 'studio:workspace';
const safeHeaders = {
  'Cache-Control': 'no-store',
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': "default-src 'none'; form-action 'self' https://chatgpt.com/connector_platform_oauth_redirect https://chatgpt.com/connector/oauth/; base-uri 'none'; frame-ancestors 'none'",
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
};

function isChatGpt(value, type) {
  const client = /^https:\/\/chatgpt\.com\/oauth\/(?:[A-Za-z0-9_-]+\/)?client\.json$/;
  const redirect = /^https:\/\/chatgpt\.com\/(?:connector_platform_oauth_redirect|connector\/oauth\/[A-Za-z0-9_-]+)$/;
  return (type === 'client' ? client : redirect).test(value ?? '');
}

function page(title, content, status = 200, cookies) {
  const headers = cookies ? new Headers(cookies) : new Headers();
  for (const [name,value] of Object.entries(safeHeaders)) headers.set(name,value);
  return new Response(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport"
    content="width=device-width, initial-scale=1"><title>${title}</title></head>
    <body><main><h1>${title}</h1>${content}</main></body></html>`, { status, headers });
}

function consentForm(handle, headers) {
  return page('Relier ChatGPT au Control Center', `
    <p>Cette autorisation permet à ChatGPT de lire les projets, de déposer des brouillons
      et de conserver les fiches de recherche. Les avis et la mise en ligne restent accessibles
      dans le tableau de bord propriétaire.</p>
    <form method="post" action="${authorizePath}">
      <input type="hidden" name="handle" value="${handle}">
      <input type="hidden" name="choice" value="allow">
      <p><label for="key">Clé d’accès au Control Center</label>
        <input id="key" name="key" type="password" maxlength="64" autocomplete="current-password"></p>
      <p>Utilise la clé avec laquelle tu ouvres ton tableau de bord.</p>
      <button type="submit">Autoriser ChatGPT</button>
    </form>
    <form method="post" action="${authorizePath}">
      <input type="hidden" name="handle" value="${handle}">
      <input type="hidden" name="choice" value="deny">
      <button type="submit">Refuser</button>
    </form>`, 200, headers);
}

function consentRedirect(location, headers) {
  headers.set('Location', location);
  headers.set('Referrer-Policy', 'no-referrer');
  return new Response(null, { status: 303, headers });
}

async function smallForm(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded')) return null;
  const reader = request.body?.getReader();
  if (!reader) return null;
  let text = '';
  let count = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return new URLSearchParams(text + decoder.decode());
      count += value.length;
      if (count > 4096) return null;
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

async function consent(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== authorizePath) return new Response(null, { status: 404 });
  const oauth = env.OAUTH_PROVIDER;
  let step = 'ouvrir';
  try {
    if (request.method === 'GET') {
      if (!isChatGpt(url.searchParams.get('client_id'), 'client') ||
          !isChatGpt(url.searchParams.get('redirect_uri'), 'redirect')) {
        return page('Client non reconnu', '<p>Ouvre la connexion depuis ChatGPT.</p>', 400);
      }
      const auth = await oauth.parseAuthRequest(request);
      const challenge = await oauth.beginConsent(auth);
      if (!/^[a-zA-Z0-9_-]+$/.test(challenge.handle)) throw new Error('Invalid consent handle');
      return consentForm(challenge.handle, challenge.headers);
    }
    if (request.method !== 'POST' || request.headers.get('Origin') !== url.origin) {
      return page('Demande non autorisée', '<p>Rouvre l’écran de connexion.</p>', 403);
    }
    const form = await smallForm(request);
    const handle = form?.get('handle');
    const choice = form?.get('choice');
    if (!handle || !/^[a-zA-Z0-9_-]+$/.test(handle) || (choice !== 'deny' && choice !== 'allow')) {
      return page('Demande incomplète', '<p>Rouvre l’écran de connexion.</p>', 400);
    }
    if (choice === 'deny') {
      step = 'consentir';
      const denied = await oauth.denyConsent(request, handle);
      return consentRedirect(denied.redirectTo, denied.headers);
    }
    step = 'identifier';
    const key = (form.get('key') ?? '').trim();
    const owner = isDigest(key) && isDigest(env.ADMIN_TOKEN) && await equal(key, env.ADMIN_TOKEN);
    const linkCredential = !owner && isDigest(key) ? await sha(key) : null;
    if (!owner && (!linkCredential || !await activeStudioGrant(env.DB, linkCredential))) {
      return page('Clé d’accès non reconnue',
        '<p>Vérifie la clé avec laquelle tu ouvres le tableau de bord, puis relance la connexion depuis ChatGPT.</p>', 401);
    }
    step = 'consentir';
    const approval = await oauth.approveConsent(request, handle, { scope: [scope] });
    step = 'délivrer';
    const credential = owner ? await ownerStudioGrant(env.DB) : linkCredential;
    if (!credential) throw new Error('Missing Studio grant');
    const { redirectTo } = await oauth.completeAuthorization({
      request: approval.request,
      userId: 'control-center-owner',
      metadata: {},
      scope: [scope],
      props: { credential },
    });
    return consentRedirect(redirectTo, approval.headers);
  } catch (error) {
    if (error instanceof AuthorizationError && step === 'consentir') {
      return page('Session d’autorisation expirée ou introuvable',
        '<p>Repars du bouton de connexion dans ChatGPT et valide dans le même onglet.</p>', 409);
    }
    if (error instanceof CimdFetchError) {
      return page('Vérification de ChatGPT indisponible', '<p>Relance la connexion depuis ChatGPT.</p>', 502);
    }
    return page('Connexion indisponible',
      step === 'délivrer' ? '<p>Le Control Center n’a pas pu délivrer l’autorisation. Relance la connexion depuis ChatGPT.</p>'
        : '<p>Le Control Center n’a pas pu traiter la demande. Relance la connexion depuis ChatGPT.</p>',
      503);
  }
}

let server;
let configuredOrigin;

export function studioOAuth(request, env, ctx) {
  const origin = new URL(request.url).origin;
  if (!env.OAUTH_KV) return new Response('Stockage OAuth indisponible.', { status: 503 });
  if (origin !== configuredOrigin) {
    server = new OAuthProvider({
      apiRoute: resourcePath,
      apiHandler: { fetch: (req, state, auth) => {
        if (!auth.auth?.scope?.includes(scope) || !auth.props?.credential) {
          return new Response('Autorisation Studio requise.', { status: 403 });
        }
        return studioMcp(req, state, auth.props.credential);
      } },
      defaultHandler: { fetch: consent },
      authorizeEndpoint: authorizePath,
      tokenEndpoint: tokenPath,
      clientIdMetadataDocumentEnabled: true,
      scopesSupported: [scope],
      requiredScopes: [scope],
      resourceMetadata: { resource: origin + resourcePath, authorization_servers: [origin] },
      accessTokenTTL: 3600,
      refreshTokenIdleTTL: 2592000,
    });
    configuredOrigin = origin;
  }
  return server.fetch(request, env, ctx);
}
