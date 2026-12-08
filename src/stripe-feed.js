import { enc } from './core.js';
import { recordStripeConnection } from './readiness.js';
import { incoming, stripeSecret, writeEntry } from './revenue.js';
import { workspaceSite } from './site-lifecycle.js';

const problem = (message, status = 400) => Object.assign(new Error(message), { status });
const saleEvents = new Set(['checkout.session.completed', 'checkout.session.async_payment_succeeded']);
const refundEvents = new Set(['refund.created', 'refund.updated']);
const linkEvents = new Set(['payment_link.created', 'payment_link.updated']);
const id = (value, prefix) => typeof value === 'string' && value.startsWith(prefix) && /^[a-zA-Z0-9_]{8,140}$/.test(value);

async function webhookBody(request) {
  const reader = request.body?.getReader();
  if (!reader) throw problem('Notification vide.');
  const buffer = new Uint8Array(128000);
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return buffer.subarray(0, length);
      if (length + value.byteLength > buffer.byteLength) throw problem('Notification trop volumineuse.', 413);
      buffer.set(value, length);
      length += value.byteLength;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

async function signedEvent(request, env, config, at) {
  const header = request.headers.get('stripe-signature') ?? '';
  const parts = header.length <= 2048 ? header.split(',') : [];
  const timestamps = parts.filter((part) => /^t=\d{10}$/.test(part));
  const sent = timestamps[0]?.slice(2);
  if (timestamps.length !== 1 || Math.abs(at - Number(sent) * 1000) > 300000) throw problem('Signature Stripe invalide.', 401);
  const signatures = parts.filter((part) => /^v1=[a-f0-9]{64}$/i.test(part)).slice(0, 8);
  if (!signatures.length) throw problem('Signature Stripe invalide.', 401);
  const raw = await webhookBody(request);
  const prefix = enc.encode(sent + '.');
  const message = new Uint8Array(prefix.length + raw.length);
  message.set(prefix);
  message.set(raw, prefix.length);
  const key = await crypto.subtle.importKey('raw', await stripeSecret(env, config), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const verified = await Promise.all(signatures.map((part) => {
    const bytes = Uint8Array.from(part.slice(3).match(/../g), (hex) => parseInt(hex, 16));
    return crypto.subtle.verify('HMAC', key, bytes, message);
  }));
  if (!verified.some(Boolean)) throw problem('Signature Stripe invalide.', 401);
  try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw)); }
  catch { throw problem('Notification illisible.'); }
}

export async function receiveStripe(request, env, endpoint, at = Date.now()) {
  if (request.method !== 'POST') throw problem('Méthode interdite.', 405);
  const config = await env.DB.prepare("SELECT * FROM revenue_settings WHERE endpoint=? AND channel='stripe'").bind(endpoint).first();
  if (!config?.sealed || !await workspaceSite(env.DB, config.site)) throw problem('Canal Stripe indisponible.', 404);
  const event = await signedEvent(request, env, config, at);
  const item = event?.data?.object;
  const occurred = event?.created * 1000;
  if (event?.livemode !== true || event.account || event.context ||
      !Number.isSafeInteger(occurred) || occurred < Date.UTC(2000, 0, 1) || occurred > at + 300000) return { ok: true };
  if (linkEvents.has(event.type)) {
    await recordStripeConnection(env.DB, config, item, occurred, at);
    return { ok: true };
  }
  if (item?.currency !== 'eur') return { ok: true };

  let entry;
  if (saleEvents.has(event.type) && item.object === 'checkout.session' && item.payment_link === config.stripe_link &&
      item.mode === 'payment' && item.payment_status === 'paid' && id(item.payment_intent, 'pi_') && incoming(item.amount_total)) {
    entry = { reference: 'payment:' + item.payment_intent, occurred, kind: 'payment', amount: item.amount_total, recurring: 0 };
  } else if (refundEvents.has(event.type) && item.object === 'refund' && item.status === 'succeeded' &&
      id(item.id, 're_') && id(item.payment_intent, 'pi_') && incoming(item.amount)) {
    // An account can serve several sites. Count refunds only for a payment previously attributed to this site.
    const sale = await env.DB.prepare("SELECT amount FROM revenue_entries WHERE site=? AND channel='stripe' AND reference=? AND kind='payment'")
      .bind(config.site, 'payment:' + item.payment_intent).first();
    if (sale && item.amount <= sale.amount) entry = { reference: 'refund:' + item.id, occurred, kind: 'refund', amount: item.amount, recurring: null };
  }
  if (entry) await writeEntry(env.DB, config, 'stripe', entry, at).run();
  return { ok: true };
}
