// Published revisions may contain an old payment link. New work requires a supported site-specific destination.
const historicalLink = /^https:\/\/www\.helloasso\.com\/associations\/[a-z0-9][a-z0-9-]{0,119}\/(?:adhesions|evenements|collectes|formulaires|boutiques)\/[a-z0-9][a-z0-9-]{0,119}\/?$/;
const destinations = [
  ['stripe', /^https:\/\/buy\.stripe\.com\/[a-zA-Z0-9]{6,120}$/],
  ['paypal', /^https:\/\/www\.paypal\.com\/ncp\/payment\/[a-zA-Z0-9]{6,80}\/?$/],
  ['mollie', /^https:\/\/paymentlink\.mollie\.com\/[a-zA-Z0-9]{4,80}\/?$/],
];

export function checkoutDestination(value, historical = false) {
  if (typeof value !== 'string' || value.length > 300) return null;
  const provider = destinations.find(([, pattern]) => pattern.test(value))?.[0];
  if (!provider && !(historical && historicalLink.test(value))) return null;
  return { provider: provider ?? 'retired', url: value.replace(/\/$/, '') };
}

export function checkoutLinks(html) {
  const visible = html.replace(/<!--[\s\S]*?-->|<(style|template)\b[^<>]*>[\s\S]*?<\/\1\s*>/gi, '');
  return [...visible.matchAll(/<a(?=[\s/>])[^<>]*?\shref\s*=\s*(["'])([^"'<>]*)\1[^<>]*>/gi)]
    .map(match => checkoutDestination(match[2])?.url).filter(Boolean);
}
