// Only public, user-clicked pages on established payment providers.
const helloassoForms = {
  adhesions: 'membership',
  evenements: 'event',
  collectes: 'crowdfunding',
  formulaires: 'donation',
  boutiques: 'shop',
};

export function checkoutDestination(value) {
  if (typeof value !== 'string' || value.length > 300) return null;
  const hello = /^https:\/\/www\.helloasso\.com\/associations\/([a-z0-9][a-z0-9-]{0,119})\/(adhesions|evenements|collectes|formulaires|boutiques)\/([a-z0-9][a-z0-9-]{0,119})\/?$/.exec(value);
  if (hello) return {
    provider: 'helloasso', url: value.replace(/\/$/, ''),
    organization: hello[1], form: hello[3], type: helloassoForms[hello[2]],
  };
  if (/^https:\/\/buy\.stripe\.com\/[a-zA-Z0-9]{6,120}$/.test(value)) return { provider: 'stripe', url: value };
  return null;
}

export function checkoutLinks(html) {
  const visible = html.replace(/<!--[\s\S]*?-->|<(style|template|noscript)\b[^<>]*>[\s\S]*?<\/\1\s*>/gi, '');
  return [...visible.matchAll(/<a\b[^<>]*?\shref\s*=\s*(["'])([^"'<>]*)\1[^<>]*>/gi)]
    .map(match => checkoutDestination(match[2])?.url).filter(Boolean);
}
