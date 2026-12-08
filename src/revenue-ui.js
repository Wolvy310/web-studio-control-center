export const revenueHtml = `
<section class="revenue" aria-labelledby="revenue-title">
  <div class="revenue-title">
    <div><h3 id="revenue-title">Revenus du site</h3><p id="revenue-received"></p></div>
    <button id="revenue-refresh">Actualiser les revenus</button>
  </div>
  <label for="revenue-source">Données affichées</label>
  <select id="revenue-source"><option value="csv">Relevés importés en euros</option><option value="stripe">Paiements Stripe reliés à ce site</option></select>
  <p class="meta" id="revenue-context"></p>
  <p id="revenue-state" aria-live="polite"></p>
  <dl class="revenue-metrics" id="revenue-metrics"></dl>
  <p id="revenue-compare"></p>
  <p class="meta" id="revenue-scope"></p>
  <h4>Améliorations proposées</h4>
  <p id="revenue-proposal"></p>
  <ul id="revenue-signals" hidden></ul>
  <button class="primary" id="revenue-draft" hidden>Créer le brouillon avec le bouton de paiement</button>
  <p class="meta" id="revenue-check"></p>
  <details>
    <summary>Exploitant, paiement et brouillons automatiques</summary>
    <label for="revenue-project-scope">Contexte du site</label>
    <select id="revenue-project-scope"><option value="">Sélectionner</option><option value="personal">Projet personnel</option><option value="business">Activité professionnelle</option><option value="association">Association</option><option value="client">Projet client</option></select>
    <label for="revenue-operator">Nom de l’exploitant qui reçoit les paiements</label>
    <input id="revenue-operator" type="text" maxlength="100" autocomplete="off">
    <label for="revenue-checkout">Lien public de l’offre, si un prestataire a été choisi</label>
    <input id="revenue-checkout" type="url" maxlength="300" autocomplete="off">
    <p class="meta">Formats pris en charge pour les pages hébergées : Stripe Payment Links, liens PayPal et Mollie. Choisissez le lien de l’exploitant de ce site.</p>
    <label for="revenue-channel">Source principale des revenus</label>
    <select id="revenue-channel"><option value="csv">Import CSV, tout prestataire</option><option value="stripe">Notifications Stripe pour les paiements ponctuels</option></select>
    <div id="revenue-stripe" hidden>
      <label for="revenue-stripe-link">Identifiant Stripe du lien ci-dessus (plink_…)</label>
      <input id="revenue-stripe-link" type="text" maxlength="126" autocomplete="off">
      <label for="revenue-signature">Clé de signature de cette adresse Stripe</label>
      <input id="revenue-signature" type="password" autocomplete="off" maxlength="512">
      <p class="meta" id="revenue-hook-status"></p>
      <label for="revenue-hook">Adresse à enregistrer dans Stripe</label>
      <input id="revenue-hook" type="url" readonly>
      <p class="meta">Dans Stripe, ajoutez cette adresse comme destination d’événements en production pour le compte de l’exploitant.</p>
      <ul class="meta">
        <li>Vérification du lien avec <code>payment_link.created</code> et <code>payment_link.updated</code></li>
        <li>Paiements avec <code>checkout.session.completed</code> et <code>checkout.session.async_payment_succeeded</code></li>
        <li>Remboursements avec <code>refund.created</code> et <code>refund.updated</code></li>
      </ul>
      <p class="meta">Après l’enregistrement de la clé de signature de cette destination, la vérification s’effectue à la réception d’une notification du lien actif. Cette étape ne déclenche aucun paiement.</p>
    </div>
    <label class="revenue-checkbox"><input type="checkbox" id="revenue-auto"> Autoriser les brouillons automatiques pour ce site</label>
    <p class="meta">Les brouillons restent privés jusqu’à l’avis et à la publication par le propriétaire.</p>
    <button id="revenue-save" class="primary">Enregistrer les réglages</button>
  </details>
  <details>
    <summary>Importer des opérations depuis un CSV</summary>
    <p>Adaptez au modèle le relevé de cet exploitant et de ce site. Utilisez des références uniques sans nom ni adresse e-mail. Jusqu’à 1 000 opérations par fichier.</p>
    <p class="meta">Types prévus : vente, remboursement, frais, coût. Indiquez oui, non ou inconnu pour la récurrence des ventes. Saisissez des montants positifs en euros.</p>
    <button id="revenue-template">Télécharger le modèle CSV</button>
    <label for="revenue-file">Fichier CSV d’opérations</label>
    <input id="revenue-file" type="file" accept=".csv,text/csv">
    <button id="revenue-import">Importer les opérations</button>
  </details>
</section>`;

export const revenueCss = `
.revenue{margin:24px 0;padding:20px;border:1px solid var(--line);border-radius:12px;background:#f7faf9}
.revenue-title{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.revenue-title h3{margin:0}
.revenue-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0}
.revenue-metrics>div{padding:10px 12px;border:1px solid var(--line);border-radius:8px;background:#fff}
.revenue-metrics dt{font-size:.875rem;line-height:1.3;color:var(--muted)}
.revenue-metrics dd{margin:4px 0 0;font-weight:750;font-size:1.25rem;font-variant-numeric:tabular-nums}
.revenue h4{margin:18px 0 6px}
.revenue details{border-top:1px solid var(--line);padding:10px 0}
.revenue summary{cursor:pointer;font-weight:650}
.revenue details label:first-of-type{margin-top:12px}
.revenue-checkbox{display:flex;align-items:center;gap:8px;margin:12px 0 0}
.revenue-checkbox input{flex:0 0 auto;width:auto;margin:0}
@media(max-width:600px){.revenue{padding:12px}.revenue-title{flex-direction:column}.revenue-title button{margin-left:0}}
`;

export const revenueJs = String.raw`
let revenueSite = null;
let revenueBase = null;
let revenueRead = 0;
let revenuePolling = false;
const euro = new Intl.NumberFormat('fr-FR', {style:'currency',currency:'EUR'});
const formatDate = new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short'});
const dayUtc = new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeZone:'UTC'});

function showRevenueConfig(data) {
  $('revenue-project-scope').value = data.scope ?? '';
  $('revenue-operator').value = data.operator ?? '';
  $('revenue-checkout').value = data.checkout;
  $('revenue-channel').value = data.source;
  $('revenue-auto').checked = data.autoDrafts;
  $('revenue-signature').value = '';
  $('revenue-stripe').hidden = data.source !== 'stripe';
  $('revenue-stripe-link').value = data.stripeLink ?? '';
  $('revenue-hook').value = data.endpoint ? location.origin + data.endpoint : '';
  $('revenue-hook-status').textContent = data.signatureStored
    ? 'Clé de signature enregistrée. Laissez vide pour la conserver.'
    : 'Comparez le lien et l’identifiant dans le même compte Stripe. Enregistrez pour obtenir l’adresse de notification, puis ajoutez sa clé de signature.';
  $('revenue-check').textContent = data.lastCheck ? 'Dernier contrôle du site le ' + formatDate.format(data.lastCheck) + '. ' + data.lastResult : '';
}

async function loadRevenue(id, reset = false) {
  const serial = ++revenueRead;
  if (reset) {
    revenuePolling = false;
    $('revenue-context').textContent = '';
    $('revenue-state').textContent = 'Chargement des revenus…';
    $('revenue-received').textContent = '';
    $('revenue-metrics').replaceChildren();
    $('revenue-compare').textContent = '';
    $('revenue-proposal').textContent = '';
    $('revenue-signals').hidden = true;
    $('revenue-draft').hidden = true;
    $('revenue-file').value = '';
    showRevenueConfig({ checkout:'', source:'csv', autoDrafts:false });
  }
  const source = reset ? '' : '&source=' + encodeURIComponent($('revenue-source').value);
  try {
    const data = await api('/api/revenue?site=' + encodeURIComponent(id) + source);
    if (current?.id !== id || serial !== revenueRead) return;
    revenueSite = id;
    revenuePolling = data.source === 'stripe' && data.configured.signatureStored;
    if (reset) showRevenueConfig(data.configured);
    $('revenue-source').value = data.source;
    $('revenue-context').textContent = data.context ? 'Exploitant déclaré : ' + data.context.operator : 'Exploitant à renseigner dans les réglages de ce site.';
    $('revenue-check').textContent = data.configured.lastCheck
      ? 'Dernier contrôle du site le ' + formatDate.format(data.configured.lastCheck) + '. ' + data.configured.lastResult : '';
    $('revenue-received').textContent = data.lastReceipt ? 'Dernière opération reçue le ' + formatDate.format(data.lastReceipt) : '';
    $('revenue-state').textContent = data.live.entries ? '30 derniers jours glissants' : 'Aucune opération enregistrée sur les 30 derniers jours pour cette source.';
    if (data.source === 'stripe' && !data.lastReceipt) {
      $('revenue-state').textContent += data.configured.signatureStored ? ' En attente d’une première opération Stripe attribuée.' : ' Flux Stripe à configurer pour ce site.';
    }
    const metrics = [['Ventes', data.live.gross], ['Remboursements', data.live.refunds], ['Revenu après remboursements', data.live.net]];
    if (data.source === 'csv') metrics.push(['Frais et coûts saisis', data.live.fees + data.live.costs], ['Solde sur données saisies', data.live.balance],
      ['Ventes récurrentes identifiées', data.live.unknownRecurring ? null : data.live.recurringGross]);
    $('revenue-metrics').replaceChildren(...(data.live.entries ? metrics.map(([label, amount]) => {
      const box = el('div');
      box.append(el('dt', label), el('dd', amount === null ? 'Indéterminé' : euro.format(amount / 100)));
      return box;
    }) : []));
    const comparePeriod = (period) => dayUtc.format(period.from) + ' au ' + dayUtc.format(period.to - 1) + ' : ' + euro.format(period.net / 100);
    $('revenue-compare').textContent = data.recent.entries && data.previous.entries
      ? 'Revenu après remboursements sur deux périodes complètes (UTC). ' + comparePeriod(data.recent) + ' · ' + comparePeriod(data.previous)
      : 'La comparaison s’affichera quand les deux périodes complètes de 30 jours auront des opérations.';
    $('revenue-scope').textContent = data.coverage;
    $('revenue-proposal').textContent = data.proposal.reason;
    $('revenue-signals').replaceChildren(...data.signals.map(signal => el('li', signal.action)));
    $('revenue-signals').hidden = !data.signals.length;
    $('revenue-draft').hidden = data.proposal.state !== 'ready';
    revenueBase = data.proposal.base ?? null;
  } catch (error) {
    if (current?.id !== id || serial !== revenueRead) return;
    $('revenue-state').textContent = 'Revenus indisponibles. ' + error.message;
    $('revenue-draft').hidden = true;
  }
}

function parseRevenueCsv(text) {
  const rows = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const cells = (line) => line.split(';').map(value => value.trim().replace(/^"([^"]*)"$/, '$1'));
  if (cells(rows.shift()).join(';').toLowerCase() !== 'reference;date;type;montant;recurrence') {
    throw Error('En-tête CSV attendu : reference;date;type;montant;recurrence');
  }
  if (!rows.length || rows.length > 1000) throw Error('Importez 1 à 1 000 opérations par fichier.');
  const kinds = new Map([['vente','payment'],['remboursement','refund'],['frais','fee'],['coût','cost'],['cout','cost']]);
  const recurrence = new Map([['',null],['inconnu',null],['oui',true],['non',false]]);
  return rows.map((line, i) => {
    const row = cells(line);
    const [reference,date,kind,amount,recurring] = row;
    const match = /^(\d{1,8})(?:[,.](\d{1,2}))?$/.exec(amount ?? '');
    const recurrenceKey = recurring?.toLowerCase();
    if (row.length !== 5 || !match || !kinds.has(kind.toLowerCase()) || !recurrence.has(recurrenceKey)) {
      throw Error('Ligne ' + (i + 2) + ' invalide. Vérifiez le format indiqué dans le modèle.');
    }
    return {reference,date,kind:kinds.get(kind.toLowerCase()),amount:Number(match[1])*100 + Number((match[2] ?? '').padEnd(2,'0')),recurring:recurrence.get(recurrenceKey)};
  });
}

$('revenue-source').onchange = () => current && loadRevenue(current.id);
$('revenue-refresh').onclick = () => current && task(() => loadRevenue(current.id));
$('revenue-channel').onchange = () => {
  $('revenue-stripe').hidden = $('revenue-channel').value !== 'stripe';
  $('revenue-signature').value = '';
};
$('revenue-save').onclick = () => current && task(async () => {
  const id = current.id;
  const result = await api('/api/revenue/config', {site:id, checkout:$('revenue-checkout').value.trim(),
    channel:$('revenue-channel').value, scope:$('revenue-project-scope').value, operator:$('revenue-operator').value.trim(),
    stripeLink:$('revenue-stripe-link').value.trim(), autoDrafts:$('revenue-auto').checked, signature:$('revenue-signature').value.trim()});
  showRevenueConfig(result.configured);
  $('revenue-source').value = result.configured.source;
  await loadRevenue(id);
  if (current?.id === id) await Promise.all([loadHub(id), loadHubPortfolio()]);
  msg('Réglages de revenus enregistrés.');
});
$('revenue-template').onclick = () => {
  const href = URL.createObjectURL(new Blob(['reference;date;type;montant;recurrence\n'], {type:'text/csv;charset=utf-8'}));
  const link = el('a'); link.href = href; link.download = 'modele-revenus.csv'; link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};
$('revenue-import').onclick = () => current && task(async () => {
  const file = $('revenue-file').files[0];
  if (!file || file.size > 200000) throw Error('Choisissez un CSV de moins de 200 Ko.');
  const id = current.id;
  const entries = parseRevenueCsv(await file.text());
  let added = 0;
  let offset = 0;
  try {
    for (; offset < entries.length; offset += 40) {
      const result = await api('/api/revenue/import', {site:id, entries:entries.slice(offset, offset + 40)});
      added += result.added;
    }
  } catch (error) {
    $('revenue-source').value = 'csv';
    await loadRevenue(id);
    if (current?.id === id) await Promise.all([loadHub(id), loadHubPortfolio()]);
    throw Error('Import arrêté au lot commençant à la ligne ' + (offset + 2) + '. ' + added + ' opération(s) ajoutée(s). ' + error.message);
  }
  $('revenue-file').value = '';
  $('revenue-source').value = 'csv';
  await loadRevenue(id);
  if (current?.id === id) await Promise.all([loadHub(id), loadHubPortfolio()]);
  msg(added + ' opération(s) ajoutée(s) sur ' + entries.length + '.');
});
$('revenue-draft').onclick = () => current && task(async () => {
  const id = current.id;
  const result = await api('/api/revenue/draft', {site:id, base:revenueBase});
  await detail(id);
  msg(result.reason);
  if (result.state === 'draft') $('versions').scrollIntoView();
});
setInterval(() => {
  if (revenuePolling && !busy && current?.id === revenueSite && document.visibilityState === 'visible' && !$('detail').hidden) loadRevenue(revenueSite);
}, 30000);
`;
