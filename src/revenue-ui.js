export const revenueHtml = `
<section class="revenue" aria-labelledby="revenue-title">
  <div class="revenue-title">
    <div><h3 id="revenue-title">Revenus du site</h3><p id="revenue-received"></p></div>
    <button id="revenue-refresh">Actualiser les revenus</button>
  </div>
  <label for="revenue-source">Données affichées</label>
  <select id="revenue-source"><option value="csv">Import CSV en euros</option><option value="helloasso">Notifications HelloAsso</option></select>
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
    <summary>Configurer les revenus et les brouillons automatiques</summary>
    <label for="revenue-checkout">Lien public de paiement du site</label>
    <input id="revenue-checkout" type="url" maxlength="300" placeholder="https://www.helloasso.com/associations/…">
    <label for="revenue-channel">Source principale des revenus</label>
    <select id="revenue-channel"><option value="csv">Import CSV</option><option value="helloasso">HelloAsso en direct</option></select>
    <div id="revenue-helloasso" hidden>
      <label for="revenue-signature">Clé de signature HelloAsso, pour les partenaires</label>
      <input id="revenue-signature" type="password" autocomplete="off" maxlength="512">
      <p class="meta" id="revenue-hook-status"></p>
      <label for="revenue-hook">Adresse de notification à enregistrer dans HelloAsso</label>
      <input id="revenue-hook" type="url" readonly>
    </div>
    <label class="revenue-checkbox"><input type="checkbox" id="revenue-auto"> Préparer automatiquement un brouillon si le lien de paiement manque</label>
    <p class="meta">Les brouillons restent privés jusqu’à l’avis et à la publication par le propriétaire.</p>
    <button id="revenue-save" class="primary">Enregistrer les réglages</button>
  </details>
  <details>
    <summary>Importer des opérations depuis un CSV</summary>
    <p>Téléchargez le modèle. Utilisez des références d’opération uniques sans nom ni adresse e-mail. Jusqu’à 40 lignes par import.</p>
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
const euro = new Intl.NumberFormat('fr-FR', {style:'currency',currency:'EUR'});
const formatDate = new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short'});
const dayUtc = new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeZone:'UTC'});

function showRevenueConfig(data) {
  $('revenue-checkout').value = data.checkout;
  $('revenue-channel').value = data.source;
  $('revenue-auto').checked = data.autoDrafts;
  $('revenue-signature').value = '';
  $('revenue-helloasso').hidden = data.source !== 'helloasso';
  $('revenue-hook').value = data.endpoint ? location.origin + data.endpoint : '';
  $('revenue-hook-status').textContent = data.signatureStored
    ? 'Clé de signature enregistrée. Laissez vide pour la conserver.'
    : 'Mode association : laissez la clé vide. Enregistrez pour obtenir l’adresse utilisée dans HelloAsso, rubrique Intégrations et API.';
  $('revenue-check').textContent = data.lastCheck ? 'Dernier contrôle du site le ' + formatDate.format(data.lastCheck) + '. ' + data.lastResult : '';
}

async function loadRevenue(id, reset = false) {
  const serial = ++revenueRead;
  if (reset) {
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
    if (reset) showRevenueConfig(data.configured);
    $('revenue-source').value = data.source;
    $('revenue-check').textContent = data.configured.lastCheck
      ? 'Dernier contrôle du site le ' + formatDate.format(data.configured.lastCheck) + '. ' + data.configured.lastResult : '';
    $('revenue-received').textContent = data.lastReceipt ? 'Dernière opération reçue le ' + formatDate.format(data.lastReceipt) : '';
    $('revenue-state').textContent = data.live.entries ? '30 derniers jours glissants' : 'Aucune opération enregistrée sur les 30 derniers jours pour cette source.';
    if (data.source === 'helloasso' && !data.lastReceipt) {
      $('revenue-state').textContent += ' En attente d’une première notification HelloAsso vérifiée.';
    }
    const metrics = [['Ventes', data.live.gross], ['Remboursements', data.live.refunds], ['Revenu après remboursements', data.live.net]];
    if (data.source === 'csv') metrics.push(['Frais et coûts saisis', data.live.fees + data.live.costs], ['Solde sur données saisies', data.live.balance]);
    metrics.push(['Ventes récurrentes identifiées', data.live.unknownRecurring ? null : data.live.recurringGross]);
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
  if (!rows.length || rows.length > 40) throw Error('Importez 1 à 40 opérations par lot.');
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
$('revenue-channel').onchange = () => { $('revenue-helloasso').hidden = $('revenue-channel').value !== 'helloasso'; };
$('revenue-save').onclick = () => current && task(async () => {
  const id = current.id;
  const result = await api('/api/revenue/config', {site:id, checkout:$('revenue-checkout').value.trim(),
    channel:$('revenue-channel').value, autoDrafts:$('revenue-auto').checked, signature:$('revenue-signature').value.trim()});
  showRevenueConfig(result.configured);
  $('revenue-source').value = result.configured.source;
  await loadRevenue(id);
  msg('Réglages de revenus enregistrés.');
});
$('revenue-template').onclick = () => {
  const href = URL.createObjectURL(new Blob(['reference;date;type;montant;recurrence\n'], {type:'text/csv;charset=utf-8'}));
  const link = el('a'); link.href = href; link.download = 'modele-revenus.csv'; link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};
$('revenue-import').onclick = () => current && task(async () => {
  const file = $('revenue-file').files[0];
  if (!file || file.size > 20000) throw Error('Choisissez un CSV de moins de 20 Ko.');
  const id = current.id;
  const result = await api('/api/revenue/import', {site:id, entries:parseRevenueCsv(await file.text())});
  $('revenue-file').value = '';
  $('revenue-source').value = 'csv';
  await loadRevenue(id);
  msg(result.added + ' opération(s) ajoutée(s) sur ' + result.submitted + '.');
});
$('revenue-draft').onclick = () => current && task(async () => {
  const id = current.id;
  const result = await api('/api/revenue/draft', {site:id, base:revenueBase});
  await detail(id);
  msg(result.reason);
  if (result.state === 'draft') $('versions').scrollIntoView();
});
setInterval(() => {
  if (!busy && current?.id === revenueSite && document.visibilityState === 'visible' && !$('detail').hidden) loadRevenue(revenueSite);
}, 30000);
`;
