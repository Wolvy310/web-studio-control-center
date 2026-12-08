import { checkoutDestination, checkoutLinks } from './checkout.js';

const services = Object.freeze({
  form: ['Formulaire', 'Un formulaire fonctionnel nécessite un service de traitement sur un hébergement compatible.'],
  account: ['Comptes utilisateurs', 'La connexion des utilisateurs nécessite un service d’authentification sur un hébergement compatible.'],
  reservation: ['Réservations', 'La disponibilité et la confirmation nécessitent un service de réservation connecté.'],
  external: ['Service externe', 'Le raccordement à ce service attend une vérification de bout en bout.'],
});

export const allowedRequirements = Object.freeze(['stripe', ...Object.keys(services)]);
const otherPayments = { paypal: 'PayPal', mollie: 'Mollie' };
const blocked = (id, label, detail) => ({ id, label, status: 'blocked', detail });
const signatureConfig = `r.site=? AND r.checkout=? AND r.channel='stripe' AND r.sealed IS NOT NULL`;

function connectionPlan(files, requirements) {
  const checks = [];
  if (!Array.isArray(files) || !files.length || files.some((page) => typeof page?.html !== 'string')) {
    checks.push(blocked('pages', 'Pages à vérifier', 'La version des pages est indisponible.'));
  }
  if (!Array.isArray(requirements) || requirements.some((id) => !allowedRequirements.includes(id))) {
    checks.push(blocked('requirements', 'Fonctions requises', 'Une fonction déclarée ne peut pas être vérifiée.'));
  }
  if (checks.length) return { checks, stripe: null };

  for (const id of new Set(requirements)) {
    if (id !== 'stripe') checks.push(blocked(id, ...services[id]));
  }
  const destinations = [...new Set(files.flatMap((page) => checkoutLinks(page.html)))].map((link) => checkoutDestination(link));
  const stripe = destinations.filter(({ provider }) => provider === 'stripe');
  const otherProviders = new Set(destinations.filter(({ provider }) => provider !== 'stripe').map(({ provider }) => provider));
  for (const provider of otherProviders) {
    checks.push(blocked(provider, otherPayments[provider], 'La vérification de ce prestataire de paiement attend un raccordement pris en charge.'));
  }
  if ((stripe.length || requirements.includes('stripe')) && stripe.length !== 1) {
    checks.push(blocked('stripe', 'Stripe', 'La version doit contenir exactement un lien Stripe de production pour ce site.'));
  }
  return { checks, stripe: stripe.length === 1 ? stripe[0].url : null };
}

const stripeBlockers = {
  inactive: 'Stripe indique que ce lien de paiement a été désactivé.',
  mismatch: 'L’adresse annoncée par Stripe diffère du lien enregistré dans le hub.',
  unsupported: 'Le lien Stripe doit accepter un paiement ponctuel en euros sur le compte configuré.',
};

export async function getReadiness(db, site, files, requirements = []) {
  const { checks, stripe } = connectionPlan(files, requirements);
  if (stripe) {
    const proof = await db.prepare(`SELECT c.status,c.observed FROM revenue_settings r
      LEFT JOIN stripe_connection_checks c ON c.site=r.site WHERE ${signatureConfig}`).bind(site, stripe).first();
    if (!proof) {
      checks.push(blocked('stripe', 'Stripe', 'Enregistrez le lien de ce site, son identifiant Stripe et la clé de signature dans les réglages des revenus.'));
    } else if (proof.status !== 'active') {
      checks.push(blocked('stripe', 'Stripe', stripeBlockers[proof.status] ?? 'Le hub attend une notification signée de création ou de mise à jour de ce lien en mode production.'));
    } else {
      checks.push({ id: 'stripe', label: 'Stripe', status: 'verified', verifiedAt: proof.observed,
        detail: 'Dernière notification signée reçue pour ce lien de paiement actif en production.' });
    }
  }
  return { ready: checks.every(({ status }) => status === 'verified'), checks };
}

// Recheck the supported destination and its proof inside the caller’s atomic publication statement.
export async function readinessPublicationGuard(db, site, files, requirements = []) {
  const { checks, stripe } = connectionPlan(files, requirements);
  if (checks.length) return { sql: '0', bindings: [] };
  if (!stripe) return { sql: '1', bindings: [] };
  return {
    sql: `EXISTS(SELECT 1 FROM revenue_settings r JOIN stripe_connection_checks c ON c.site=r.site
      WHERE ${signatureConfig} AND c.status='active')`,
    bindings: [site, stripe],
  };
}

export async function recordStripeConnection(db, config, link, occurred, observed) {
  if (link?.object !== 'payment_link' || link.id !== config.stripe_link || link.livemode !== true ||
      typeof link.active !== 'boolean' || typeof link.url !== 'string') return;
  let status = 'active';
  if (!link.active) status = 'inactive';
  else if (link.url !== config.checkout) status = 'mismatch';
  else if (link.currency !== 'eur' || link.submit_type === 'subscribe' || link.subscription_data ||
           link.application || link.on_behalf_of || link.transfer_data) status = 'unsupported';

  await db.prepare(`INSERT INTO stripe_connection_checks(site,status,occurred,observed)
    SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM revenue_settings WHERE site=? AND channel='stripe'
      AND stripe_link=? AND checkout=? AND endpoint=? AND sealed=?)
    ON CONFLICT(site) DO UPDATE SET status=excluded.status,occurred=excluded.occurred,observed=excluded.observed
    WHERE excluded.occurred>stripe_connection_checks.occurred
      OR (excluded.occurred=stripe_connection_checks.occurred AND excluded.status<>'active'
        AND stripe_connection_checks.status='active')`)
    .bind(config.site, status, occurred, observed, config.site, config.stripe_link, config.checkout, config.endpoint, config.sealed).run();
}
