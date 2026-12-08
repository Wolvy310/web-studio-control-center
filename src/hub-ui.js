import {approvalCss, approvalJs, siteApprovalHtml} from './approval-ui.js';

export const hubHtml = `
<nav class="hub-tabs" aria-label="Rubriques du site">
  <div id="hub-tablist" role="tablist" aria-label="Pilotage du site">
    <button id="hub-tab-overview" role="tab" type="button" aria-controls="hub-overview" aria-selected="true">Vue d’ensemble</button>
    <button id="hub-tab-audience" role="tab" type="button" aria-controls="hub-audience" aria-selected="false" tabindex="-1">Audience</button>
    <button id="hub-tab-content" role="tab" type="button" aria-controls="hub-content" aria-selected="false" tabindex="-1">Contenus</button>
    <button id="hub-tab-revenue" role="tab" type="button" aria-controls="hub-revenue" aria-selected="false" tabindex="-1">Revenus</button>
    <button id="hub-tab-audits" role="tab" type="button" aria-controls="hub-audits" aria-selected="false" tabindex="-1">Audits et actions</button>
    <button id="hub-tab-changes" role="tab" type="button" aria-controls="hub-changes" aria-selected="false" tabindex="-1">Mises en ligne</button>
    <button id="hub-tab-versions" role="tab" type="button" aria-controls="hub-versions" aria-selected="false" tabindex="-1">Versions</button>
  </div>
</nav>
<p id="hub-status" class="hub-feedback" role="status" aria-live="polite"></p>
<section id="hub-overview" class="hub-pane" role="tabpanel" aria-labelledby="hub-tab-overview" tabindex="0">
  <h3>Vue d’ensemble</h3>
  <p id="hub-period" class="hub-note"></p>
  <dl id="hub-kpis" class="hub-metrics"></dl>
  <div class="hub-overview-grid">
    <section class="hub-surface" aria-labelledby="hub-trend-title">
      <h4 id="hub-trend-title">Tendance d’audience</h4>
      <p id="hub-overview-trend"></p>
      <button class="hub-text-button" id="hub-view-audience" type="button">Ouvrir l’audience →</button>
    </section>
    <section class="hub-surface" aria-labelledby="hub-priority-title">
      <h4 id="hub-priority-title">Première action à examiner</h4>
      <div id="hub-overview-priority"></div>
      <button class="hub-text-button" id="hub-view-actions" type="button">Ouvrir les audits et actions →</button>
    </section>
  </div>
</section>
<section id="hub-audience" class="hub-pane" role="tabpanel" aria-labelledby="hub-tab-audience" tabindex="0" hidden>
  <div class="hub-pane-heading">
    <div><h3>Audience</h3><p id="hub-audience-context" class="hub-note"></p></div>
    <div class="hub-field"><label for="hub-audience-source">Source des vues</label>
      <select id="hub-audience-source"><option value="native">Mesure du Control Center</option><option value="import">Relevé importé</option></select>
    </div>
  </div>
  <dl id="hub-audience-metrics" class="hub-metrics"></dl>
  <section class="hub-surface hub-trend" aria-labelledby="hub-daily-title">
    <h4 id="hub-daily-title">Pages vues par jour</h4>
    <p id="hub-chart-note" class="hub-note"></p>
    <figure id="hub-chart" hidden>
      <canvas id="hub-plot" width="900" height="160" aria-hidden="true"></canvas>
      <figcaption class="hub-chart-axis" id="hub-chart-axis" aria-hidden="true"></figcaption>
    </figure>
    <details id="hub-chart-table" hidden>
      <summary>Consulter les chiffres par jour</summary>
      <div class="hub-table-wrap"><table class="hub-table"><thead><tr><th scope="col">Date (UTC)</th><th scope="col">Pages vues</th></tr></thead><tbody id="hub-series"></tbody></table></div>
    </details>
  </section>
  <div class="hub-breakdowns">
    <section class="hub-surface" aria-labelledby="hub-top-title"><h4 id="hub-top-title">Pages les plus vues</h4><div id="hub-pages"></div></section>
    <section class="hub-surface" aria-labelledby="hub-channel-title"><h4 id="hub-channel-title">Provenance</h4><div id="hub-channels"></div></section>
    <section class="hub-surface" aria-labelledby="hub-device-title"><h4 id="hub-device-title">Appareils</h4><div id="hub-devices"></div></section>
  </div>
  <details class="hub-disclosure">
    <summary>Mesure du site hébergé</summary>
    <p id="hub-audience-setting"></p>
    <p class="hub-note">La mesure agrège les chargements de pages publiées, sans cookies ni identifiants persistants. L’indicateur compte des vues de pages.</p>
    <button id="hub-audience-toggle" type="button" disabled>Activer la mesure</button>
  </details>
  <details class="hub-disclosure">
    <summary>Importer un relevé d’audience</summary>
    <p class="hub-note">Format CSV séparé par des points-virgules. Utilisez des totaux quotidiens par page HTML, canal et appareil. Les relevés importés s’affichent dans leur propre source.</p>
    <details class="hub-format"><summary>Valeurs du modèle</summary>
      <p class="hub-note">Date AAAA-MM-JJ · Page comme index.html · Canal direct, search, social, referral, internal ou unknown · Appareil mobile, tablet, desktop ou unknown · Vues entières.</p>
    </details>
    <button id="hub-audience-template" type="button">Télécharger le modèle CSV</button>
    <div class="hub-upload"><div><label for="hub-audience-file">Relevé CSV</label><input id="hub-audience-file" type="file" accept=".csv,text/csv"></div><button id="hub-audience-import" class="primary" type="button">Importer le relevé</button></div>
    <p id="hub-audience-import-status" class="hub-feedback" role="status"></p>
  </details>
</section>
<section id="hub-content" class="hub-pane" role="tabpanel" aria-labelledby="hub-tab-content" tabindex="0" hidden>
  <div class="hub-pane-heading"><div><h3>Contenus et pages</h3><p id="hub-content-context" class="hub-note"></p></div><div id="hub-content-controls" class="hub-actions"></div></div>
  <div id="hub-content-pages" class="hub-content-grid"></div>
</section>
<section id="hub-audits" class="hub-pane" role="tabpanel" aria-labelledby="hub-tab-audits" tabindex="0" hidden>
  <div class="hub-pane-heading"><div><h3>Audits et actions</h3><p id="hub-audits-context" class="hub-note"></p></div><button id="hub-audit-brief" type="button" disabled>Copier la demande d’audit et de correction</button></div>
  <p id="hub-audits-status" class="hub-feedback" role="status"></p>
  <label for="hub-audit-request" id="hub-audit-request-label" hidden>Demande à copier</label>
  <textarea id="hub-audit-request" rows="7" readonly hidden></textarea>
  <div id="hub-recommendations" class="hub-recommendations"></div>
  <div class="hub-audit-tools">
    <details class="hub-disclosure">
      <summary>Historique des audits</summary>
      <div id="hub-audit-history"></div>
    </details>
    <details class="hub-disclosure">
      <summary>Importer un rapport d’audit</summary>
      <p class="hub-note">Le rapport JSON indique le site, la révision examinée et son empreinte. Les actions importées restent des propositions jusqu’à votre décision.</p>
      <div class="hub-upload"><div><label for="hub-audit-file">Rapport JSON du Studio</label><input id="hub-audit-file" type="file" accept=".json,application/json"></div><button id="hub-audit-import" class="primary" type="button">Importer l’audit</button></div>
    </details>
  </div>
</section>
${siteApprovalHtml}
`;

export const hubCss = `
:root{--ink:#172a38;--muted:#486173;--green:#00675a;--line:#dce7e9;--hub-surface:#f5f8f8;--hub-teal:#00786a;--hub-navy:#122d3b;--hub-highlight:#e5f4ed}
body{background:#f1f5f6}
main{max-width:1320px;margin:26px auto;padding:0 clamp(16px,3vw,42px)}
header.app-header{padding:14px max(3%,18px);background:#112e3c;box-shadow:0 1px 3px #162d4030}
header .mark{display:grid;place-items:center;min-width:42px;width:42px;height:42px;padding:0;border-radius:12px;background:#d3f0e2;color:#12333e;font-weight:850;font-size:21px}
header button{background:#f8fbfb;border-color:#aec6ca;font-size:.88rem}
.app-brand{line-height:1.35;overflow-wrap:anywhere}
.app-brand b{font-size:.92rem;letter-spacing:.045em}
.app-brand small{color:#c7e3de;letter-spacing:.08em}
#dashboard>.hero{padding:clamp(22px,4vw,36px);border:1px solid #d5e5e6;border-radius:20px;background:linear-gradient(112deg,#ffffff 46%,#e0f0eb);margin-bottom:20px}
#dashboard>.hero h1{font-size:clamp(35px,5vw,51px);letter-spacing:-.04em;margin:0}
#dashboard>.hero p{margin-bottom:0;font-size:1rem}
.hub-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.hub-actions button,.hub-actions a{margin:0}
.hub-actions a{display:inline-flex;align-items:center;min-height:44px;padding:8px 13px;border:1px solid #adc1c5;background:#fff;border-radius:8px;text-decoration:none}
.hub-actions a:hover,.hub-actions button:hover,.hub-pane button:not(.primary):hover{background:#e8f4ef;border-color:#74aa9e}
.hub-actions button.primary:hover{background:#005146;border-color:#005146}
.hub-portfolio-bar,.hub-site-head,.hub-pane-heading{display:flex;align-items:start;justify-content:space-between;gap:16px;flex-wrap:wrap}
.hub-portfolio-bar{align-items:end;margin:18px 0 12px}
.hub-portfolio-bar h2,.hub-site-head h2,.hub-pane h3,.hub-pane h4,.hub-revenue-summary h3{margin:0}
.hub-portfolio-bar h2{scroll-margin:20px 0}
.hub-portfolio-bar p,.hub-note{color:var(--muted);font-size:.9rem;margin:5px 0 10px;overflow-wrap:anywhere}
.hub-field{min-width:min(100%,170px)}
.hub-field label{font-size:.8rem;margin-bottom:4px}
.hub-field select{margin:0;min-height:42px;padding:7px 10px}
#sites.grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,270px),1fr));gap:14px}
#sites .hub-site-card{min-width:0;margin:0;padding:19px;border-radius:16px;background:#fff;box-shadow:0 2px 6px #1c384208}
.hub-site-card h3{font-size:1.2rem;line-height:1.32;margin:0;overflow-wrap:anywhere;letter-spacing:-.015em}
.hub-site-card>.hub-actions{border-top:1px solid var(--line);margin-top:14px;padding-top:13px}
.hub-state-tag{display:inline-block;font-size:.76rem;font-weight:750;color:#14514a;padding:3px 8px;border-radius:99px;background:#e6f4ee;line-height:1.3}
.hub-state-tag.hub-muted-tag{color:#465c6c;background:#eef2f4}
.hub-card-meta{min-height:1em;font-size:.83rem;margin:8px 0}
.hub-card-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;margin:12px 0 0}
.hub-card-metrics dt{font-size:.72rem;color:var(--muted);line-height:1.25;overflow-wrap:anywhere}
.hub-card-metrics dd{margin:5px 0 0;font-size:1.12rem;font-weight:770;letter-spacing:-.02em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
#detail.hub-detail{margin:22px 0 12px;padding:clamp(16px,3vw,28px);min-width:0;border-radius:20px;scroll-margin:16px 0}
.hub-site-head{margin-bottom:14px;align-items:start}
.hub-site-head h2{font-size:clamp(23px,3vw,34px);line-height:1.14;letter-spacing:-.03em;overflow-wrap:anywhere}
.hub-site-head p{margin-bottom:0}
.hub-site-head .hub-actions{justify-content:end}
.hub-tabs{border-bottom:1px solid var(--line);margin-bottom:14px}
.hub-tabs [role=tablist]{display:flex;flex-wrap:wrap;gap:4px}
.hub-tabs button[role=tab]{border:1px solid transparent;border-radius:8px 8px 0 0;border-bottom:3px solid transparent;margin:0;padding:9px 12px;color:#395666;background:none;font-size:.9rem;white-space:normal;min-height:42px}
.hub-tabs button[aria-selected=true]{border-bottom-color:var(--hub-teal);color:#005d50;background:#eaf6f0}
.hub-tabs button:hover{background:#eef6f6}
.hub-pane,.hub-revenue-summary{padding:3px 0;min-width:0}
.hub-feedback{font-size:.88rem;color:#355769;overflow-wrap:anywhere}
.hub-feedback:empty{display:none}
.hub-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));gap:12px;margin:14px 0 18px}
.hub-metrics>div,.hub-surface,.hub-content-item,.hub-recommendation{padding:15px;border:1px solid var(--line);border-radius:13px;background:var(--hub-surface);min-width:0}
.hub-metrics dt{font-size:.82rem;font-weight:660;overflow-wrap:anywhere;color:#3d5a6c}
.hub-metrics dd{font-size:clamp(21px,3vw,29px);font-weight:780;letter-spacing:-.045em;line-height:1.1;margin:7px 0 0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.hub-metrics dd.hub-metric-note{font-size:.75rem;font-weight:450;letter-spacing:0;color:var(--muted);line-height:1.45}
.hub-metrics .hub-highlight{background:var(--hub-highlight);border-color:#b9ddcf}
.hub-overview-grid,.hub-breakdowns,.hub-content-grid,.hub-audit-tools{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,235px),1fr));gap:13px}
.hub-overview-grid .hub-surface{padding:17px}
.hub-pane h3,.hub-revenue-summary h3{font-size:1.24rem;line-height:1.35;letter-spacing:-.02em}
.hub-pane h4{font-size:.98rem;line-height:1.4}
.hub-text-button{color:var(--green);background:transparent;border-color:transparent;padding:7px 9px;margin:3px 0 0 -7px;min-height:40px}
.hub-trend{margin-bottom:13px}
.hub-trend figure{margin:12px 0 4px}
.hub-trend canvas{display:block;width:100%;height:auto;max-height:180px}
.hub-chart-axis{display:flex;justify-content:space-between;font-size:.75rem;color:#526b79;gap:10px}
.hub-table-wrap{overflow:auto;max-height:280px;margin-top:8px}
.hub-table{border-collapse:collapse;width:100%;font-size:.85rem}
.hub-table th,.hub-table td{text-align:left;padding:7px 6px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}
.hub-table td:last-child,.hub-table th:last-child{text-align:right;font-variant-numeric:tabular-nums}
.hub-count-list,.hub-recommendations{list-style:none;padding:0;margin:10px 0 0}
.hub-count-list li{display:flex;justify-content:space-between;gap:8px;align-items:start;padding:6px 0;border-bottom:1px solid var(--line);font-size:.87rem;overflow-wrap:anywhere}
.hub-count-list li:last-child{border-bottom:0}
.hub-count-list b{flex:none;font-variant-numeric:tabular-nums}
.hub-disclosure{background:#fff;border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:11px 0 0;min-width:0}
.hub-disclosure summary,.hub-trend summary,.hub-format summary{cursor:pointer;font-weight:680;min-height:34px;padding:4px 1px}
.hub-disclosure p{font-size:.9rem}
.hub-upload{display:grid;grid-template-columns:minmax(0,1fr) max-content;gap:10px;align-items:center}
.hub-upload input{width:100%;min-width:0;font-size:.9rem;margin-bottom:0}
.hub-upload button,.hub-disclosure>button{margin:6px 0 0}
.hub-content-item{padding:16px}
.hub-content-item h4,.hub-recommendation h4{font-size:1.05rem;overflow-wrap:anywhere}
.hub-content-item dl{margin:10px 0}
.hub-content-item dt{font-size:.75rem;color:var(--muted);font-weight:670;margin-top:8px}
.hub-content-item dd{margin:1px 0;font-size:.9rem;overflow-wrap:anywhere}
.hub-content-item ul{margin:3px 0 0;padding-left:22px;color:#374f63;font-size:.85rem;overflow-wrap:anywhere}
.hub-recommendations{display:grid;gap:11px}
.hub-recommendation{display:grid;gap:10px;grid-template-columns:minmax(0,1fr) minmax(124px,145px);background:#fff;border-left:4px solid #8db4a9}
.hub-recommendation[data-priority=high]{border-left-color:#b8583b}
.hub-recommendation[data-priority=medium]{border-left-color:#b98327}
.hub-recommendation p{line-height:1.45;font-size:.9rem;overflow-wrap:anywhere;margin:5px 0}
.hub-recommendation .hub-note{font-size:.81rem}
.hub-recommendation .hub-field{min-width:0;align-self:start}
.hub-recommendation .hub-field select{font-size:.84rem}
.hub-priority-label{display:inline-block;color:#214e49;background:#dcefe8;font-size:.73rem;font-weight:750;padding:3px 8px;border-radius:99px;margin-bottom:6px}
[data-priority=high] .hub-priority-label{color:#763221;background:#f8e4df}
[data-priority=medium] .hub-priority-label{color:#654609;background:#faf0d7}
.hub-audit-tools{margin-top:8px}
.hub-audit-history-entry{border-top:1px solid var(--line);padding:8px 0;margin-top:6px;overflow-wrap:anywhere}
.hub-audit-history-entry summary{font-size:.83rem}
.hub-audit-history-entry ul{padding-left:20px;font-size:.86rem}
.hub-versions-utilities{border:1px solid var(--line);padding:15px;border-radius:13px;background:var(--hub-surface);margin:12px 0}
.hub-settings{margin-top:18px;padding:0;border-radius:15px}
.hub-settings>summary{padding:15px 20px;font-weight:710;cursor:pointer}
.hub-settings-area{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:16px;padding:0 18px 18px}
.hub-settings-area section{min-width:0;border:1px solid var(--line);border-radius:12px;padding:13px;overflow-wrap:anywhere}
.hub-settings-area h3{margin:0;font-size:1rem}
.hub-empty{color:var(--muted);font-size:.92rem}
@media(max-width:700px){
  .hub-site-head .hub-actions{justify-content:start}
  .hub-tabs button[role=tab]{padding:7px 9px;font-size:.85rem}
  .hub-pane-heading{gap:9px}
  .hub-metrics{gap:8px}
  .hub-metrics>div{padding:11px}
}
@media(max-width:440px){
  .hub-portfolio-bar,.hub-site-head{gap:9px}
  .hub-recommendation{grid-template-columns:minmax(0,1fr)}
  .hub-recommendation .hub-field{max-width:175px}
  .hub-upload{grid-template-columns:minmax(0,1fr);justify-items:start}
  .hub-upload>div{width:100%}
  .hub-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
  .hub-metrics dt{font-size:.78rem}
  .hub-portfolio-bar h2{font-size:20px}
}
` + approvalCss;

export const hubJs = String.raw`
const hubNumber = new Intl.NumberFormat('fr-FR');
const hubMoney = new Intl.NumberFormat('fr-FR', {style:'currency', currency:'EUR'});
const hubDateFormat = new Intl.DateTimeFormat('fr-FR', {day:'2-digit', month:'short', year:'numeric', timeZone:'UTC'});
const hubShortDate = new Intl.DateTimeFormat('fr-FR', {day:'numeric', month:'short', timeZone:'UTC'});
const hubPriority = {high:'Priorité haute', medium:'Priorité moyenne', low:'Priorité basse'};
const hubOrigin = {system:'Diagnostic du hub', studio:'Audit du Studio', import:'Audit importé'};
const hubStatuses = {open:'À examiner', planned:'Planifiée', done:'Terminée', dismissed:'Écartée'};
const hubChannels = {direct:'Directe ou non renseignée', search:'Moteurs de recherche', social:'Réseaux sociaux', referral:'Autres sites', internal:'Autres pages du site', unknown:'Indéterminée'};
const hubDevices = {mobile:'Mobile', tablet:'Tablette', desktop:'Ordinateur', unknown:'Indéterminé'};
const hubCards = new Map();
const hubTabs = [...$('hub-tablist').querySelectorAll('[role="tab"]')];
let hubDays = 30;
let hubPortfolioRead = 0;
let hubRead = 0;
let hubState = null;
let hubLoadedQuery = null;

const hubCount = value => Number.isFinite(value) ? hubNumber.format(value) : '—';
const hubEuros = value => Number.isFinite(value) ? hubMoney.format(value / 100) : '—';
const hubWhen = value => value !== null && value !== undefined && Number.isFinite(new Date(value).valueOf()) ? hubDateFormat.format(new Date(value)) : '—';
const hubOpen = item => item.status === 'open' || item.status === 'planned';
const hubEmpty = label => {const node=el('p',label);node.className='hub-empty';return node;};

function hubMetric(label, value, note, highlighted = false) {
  const box = el('div');
  const measure = el('dd', value);
  box.append(el('dt', label), measure);
  if (highlighted) box.className = 'hub-highlight';
  if (note) {
    const context = el('dd', note);
    context.className = 'hub-metric-note';
    box.append(context);
  }
  return {box, measure};
}

function switchHubTab(name, focus = false) {
  for (const tab of hubTabs) {
    const selected = tab.id === 'hub-tab-' + name;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    $(tab.getAttribute('aria-controls')).hidden = !selected;
    if (selected && focus) tab.focus();
  }
  if (name === 'changes' && current) loadSiteChanges(current.id);
}
for (const tab of hubTabs) tab.onclick = () => switchHubTab(tab.id.slice(8));
$('hub-tablist').addEventListener('keydown', event => {
  const index = hubTabs.indexOf(event.target);
  if (index < 0) return;
  const right = {ArrowRight:(index + 1) % hubTabs.length, ArrowLeft:(index - 1 + hubTabs.length) % hubTabs.length, Home:0, End:hubTabs.length - 1};
  if (!Object.hasOwn(right, event.key)) return;
  event.preventDefault();
  switchHubTab(hubTabs[right[event.key]].id.slice(8), true);
});
$('hub-view-audience').onclick = () => switchHubTab('audience', true);
$('hub-view-actions').onclick = () => switchHubTab('audits', true);

function markHubSelection() {
  for (const [id, card] of hubCards) {
    if (id === current?.id) card.open.setAttribute('aria-current', 'true');
    else card.open.removeAttribute('aria-current');
  }
}

function renderHubPortfolio(sites) {
  $('sites').replaceChildren();
  hubCards.clear();
  if (!sites.length) $('sites').append(hubEmpty('Aucun site. Utilisez Ajouter un site pour créer votre premier dossier.'));
  for (const site of sites) {
    const card = el('article');
    card.className = 'panel hub-site-card';
    const name = el('h3', site.name);
    const state = el('span', site.active ? 'En ligne' : 'Non publié');
    state.className = site.active ? 'hub-state-tag' : 'hub-state-tag hub-muted-tag';
    const stateLine = el('p');
    stateLine.className = 'hub-card-meta';
    stateLine.append(state);
    const metrics = el('dl');
    metrics.className = 'hub-card-metrics';
    const views = hubMetric('Pages vues', '—');
    const balance = hubMetric('Solde suivi', '—');
    const actions = hubMetric('Actions ouvertes', '—');
    metrics.append(views.box, balance.box, actions.box);
    const controls = el('div');
    controls.className = 'hub-actions';
    const open = button(controls, 'Gérer ce site', () => detail(site.id, {focus:true}), true);
    open.setAttribute('aria-label', 'Gérer ce site : ' + site.name);
    card.append(name, stateLine, metrics, controls);
    $('sites').append(card);
    hubCards.set(site.id, {open, views:views.measure, balance:balance.measure, actions:actions.measure});
  }
  markHubSelection();
}

async function loadHubPortfolio() {
  const serial = ++hubPortfolioRead;
  if (!hubCards.size) {
    $('hub-portfolio-status').textContent = '';
    return;
  }
  for (const card of hubCards.values()) {
    for (const metric of [card.views, card.balance, card.actions]) metric.textContent = '—';
  }
  $('hub-portfolio-status').textContent = 'Chargement des indicateurs…';
  try {
    const query = new URLSearchParams({days:String(hubDays), audience:$('hub-portfolio-audience').value});
    const data = await api('/api/hub?' + query);
    if (serial !== hubPortfolioRead) return;
    for (const site of data.sites ?? []) {
      const card = hubCards.get(site.id);
      if (!card) continue;
      card.views.textContent = hubCount(site.views);
      card.balance.textContent = site.entries > 0 ? hubEuros(site.balance) : '—';
      card.actions.textContent = hubCount(site.openActions);
    }
    $('hub-portfolio-status').textContent = '';
  } catch (error) {
    if (serial !== hubPortfolioRead) return;
    $('hub-portfolio-status').textContent = 'Indicateurs indisponibles. ' + error.message;
  }
}

function prepareHubSite() {
  hubState = null;
  hubLoadedQuery = null;
  hubRead++;
  resetSiteChanges();
  $('hub-audience-source').value = $('hub-portfolio-audience').value;
  $('hub-audience-file').value = '';
  $('hub-audit-file').value = '';
  $('hub-audit-request').value = '';
  $('hub-audit-request').hidden = true;
  $('hub-audit-request-label').hidden = true;
  $('hub-audience-import-status').textContent = '';
  $('hub-audits-status').textContent = '';
  clearHubData();
  switchHubTab('overview');
  $('hub-status').textContent = 'Chargement de la fiche du site…';
}

function clearHubData() {
  $('hub-audience-toggle').disabled = true;
  $('hub-audit-brief').disabled = true;
  $('hub-chart').hidden = true;
  $('hub-chart-table').hidden = true;
  for (const id of ['hub-period','hub-kpis','hub-overview-trend','hub-overview-priority','hub-audience-context','hub-audience-metrics',
    'hub-chart-note','hub-pages','hub-channels','hub-devices','hub-audience-setting','hub-content-context','hub-content-controls',
    'hub-content-pages','hub-audits-context','hub-recommendations','hub-audit-history','hub-revenue-context','hub-revenue-metrics','hub-revenue-compare']) {
    $(id).replaceChildren();
  }
}

function hubPageRange(period) {
  if (!Number.isFinite(period?.from) || !Number.isFinite(period?.to)) return '';
  return 'Du ' + hubWhen(period.from) + ' au ' + hubWhen(period.to - 1) + ' · journées complètes (UTC)';
}

function hubAudienceTrend(audience, days) {
  if (audience.views === null || audience.views === undefined) return 'Les premières données d’audience apparaîtront ici.';
  if (!Number.isFinite(audience.previousViews) || audience.coverageDays !== days || audience.previousCoverageDays !== days || audience.cappedDays > 0) {
    return 'Comparaison disponible avec deux périodes complètes de même couverture.';
  }
  if (audience.previousViews === 0) return 'Période précédente : 0 page vue, variation en pourcentage indisponible.';
  const delta = Math.round((audience.views - audience.previousViews) * 100 / audience.previousViews);
  return (delta > 0 ? '+' : '') + hubNumber.format(delta) + ' % par rapport à la période précédente.';
}

function showHubOverview(data) {
  const audience = data.audience;
  const revenue = data.revenue;
  const pending = data.recommendations.filter(hubOpen);
  $('hub-period').textContent = hubPageRange(data.period);
  $('hub-kpis').replaceChildren(...[
    hubMetric('Pages vues', hubCount(audience.views), audience.source === 'import' ? 'Relevé importé' : 'Mesure du Control Center', true),
    hubMetric('Revenu après remboursements', revenue.entries ? hubEuros(revenue.net) : '—', revenue.source === 'stripe' ? 'Paiements Stripe' : 'Relevés importés'),
    hubMetric('Solde suivi', revenue.entries ? hubEuros(revenue.balance) : '—', 'Revenu moins frais et coûts saisis'),
    hubMetric('Actions ouvertes', hubCount(pending.length), 'À examiner et planifiées')
  ].map(item => item.box));
  $('hub-overview-trend').textContent = hubAudienceTrend(audience, data.period.days);
  const target = $('hub-overview-priority');
  target.replaceChildren();
  const first = pending[0];
  if (first) target.append(el('p', first.title), el('p', first.action));
  else target.append(hubEmpty('Aucune action ouverte pour la version examinée.'));
}

function drawHubAudience(series) {
  const canvas = $('hub-plot');
  const court = canvas.getContext('2d');
  const distinct = series.filter(point => Number.isFinite(point.views));
  const visible = distinct.length > 0;
  $('hub-chart').hidden = !visible;
  $('hub-chart-table').hidden = !visible;
  $('hub-chart-note').textContent = visible
    ? 'Les jours sans relevé sont laissés vides. Les vues sont comptées sur les journées complètes.'
    : 'Aucune journée renseignée sur cette période.';
  $('hub-series').replaceChildren(...series.map(point => {
    const row = el('tr');
    const day = el('th', hubWhen(point.date));
    day.scope = 'row';
    row.append(day, el('td', hubCount(point.views)));
    return row;
  }));
  if (!visible || !court) {
    $('hub-chart').hidden = true;
    return;
  }
  $('hub-chart-axis').replaceChildren(
    el('span', hubShortDate.format(new Date(series[0].date))),
    el('span', hubShortDate.format(new Date(series.at(-1).date)))
  );
  const width = canvas.width;
  const height = canvas.height;
  court.clearRect(0, 0, width, height);
  const ceiling = Math.max(1, ...distinct.map(point => point.views));
  const step = width / series.length;
  const barWidth = Math.max(2, Math.floor(step * 0.72));
  court.strokeStyle = '#d7e6e5';
  for (let quarter = 1; quarter <= 4; quarter++) {
    const line = Math.floor((height - 2) * quarter / 4) + 0.5;
    court.beginPath();
    court.moveTo(0, line);
    court.lineTo(width, line);
    court.stroke();
  }
  court.fillStyle = '#08786c';
  for (const [index, point] of series.entries()) {
    if (!Number.isFinite(point.views)) continue;
    const magnitude = Math.max(2, Math.round(point.views / ceiling * (height - 8)));
    court.fillRect(Math.floor(index * step + (step - barWidth) / 2), height - 2 - magnitude, barWidth, magnitude);
  }
}

function showHubBreakdown(id, rows, key, labels = {}) {
  const target = $(id);
  if (!rows.length) {
    target.replaceChildren(hubEmpty('Aucune donnée sur cette période.'));
    return;
  }
  const list = el('ul');
  list.className = 'hub-count-list';
  for (const row of rows.slice(0, 8)) {
    const item = el('li');
    item.append(el('span', labels[row[key]] ?? row[key]), el('b', hubCount(row.views)));
    list.append(item);
  }
  target.replaceChildren(list);
}

function showHubAudience(audience, days) {
  const coverage = hubCount(audience.coverageDays) + ' jour(s) renseigné(s) sur ' + days;
  const notes = [audience.source === 'native' ? 'Pages vues retenues sur les pages hébergées' : 'Pages vues issues de votre relevé', coverage];
  if (audience.cappedDays > 0) notes.push(hubCount(audience.cappedDays) + ' jour(s) au plafond de collecte');
  $('hub-audience-context').textContent = notes.join(' · ');
  $('hub-audience-toggle').disabled = false;
  $('hub-audience-toggle').textContent = audience.enabled ? 'Désactiver la mesure' : 'Activer la mesure';
  $('hub-audience-setting').textContent = audience.enabled
    ? 'Mesure activée sur ce site depuis le ' + hubWhen(audience.since) + '.'
    : 'Mesure du site désactivée. Les relevés déjà disponibles restent consultables pendant leur durée de conservation.';
  $('hub-audience-metrics').replaceChildren(...[
    hubMetric('Pages vues', hubCount(audience.views), hubAudienceTrend(audience, days), true),
    hubMetric('Aujourd’hui (UTC)', hubCount(audience.todayViews), audience.todayCapped ? 'Plafond de collecte atteint' : 'Journée en cours, hors période comparée'),
    hubMetric('Période précédente', hubCount(audience.previousViews), hubCount(audience.previousCoverageDays) + ' jour(s) renseigné(s)')
  ].map(item => item.box));
  drawHubAudience(audience.series ?? []);
  showHubBreakdown('hub-pages', audience.pages ?? [], 'page');
  showHubBreakdown('hub-channels', audience.channels ?? [], 'channel', hubChannels);
  showHubBreakdown('hub-devices', audience.devices ?? [], 'device', hubDevices);
}

function focusHubRevision(revision, selectedPage) {
  return async () => {
    const source = await api('/api/revision?id=' + encodeURIComponent(revision.id));
    if (source.site !== current?.id) return;
    showReview(source, false);
    if (selectedPage && source.files.some(file => file.name === selectedPage)) {
      $('page').value = selectedPage;
      page();
    }
  };
}

function showHubContents(content) {
  const context = $('hub-content-context');
  const controls = $('hub-content-controls');
  const target = $('hub-content-pages');
  controls.replaceChildren();
  target.replaceChildren();
  if (!content.revision) {
    context.textContent = 'Aucune version de ce site.';
    const link = el('button', 'Ouvrir les versions');
    link.type = 'button';
    link.onclick = () => switchHubTab('versions', true);
    controls.append(link);
    return;
  }
  const revision = content.revision;
  context.textContent = (revision.public ? 'Version publiée' : 'Dernier brouillon') + ' · ' + revision.id.slice(0, 10) + ' · ' + content.pages.length + ' page(s)';
  button(controls, 'Voir la version auditée', focusHubRevision(revision));
  if (content.latestDraft && content.latestDraft.id !== revision.id) {
    button(controls, 'Voir le dernier brouillon', focusHubRevision(content.latestDraft));
  }
  for (const pageData of content.pages) {
    const item = el('article');
    item.className = 'hub-content-item';
    const tag = el('span', pageData.name + ' · ' + hubCount(pageData.bytes) + ' octets');
    tag.className = 'hub-state-tag hub-muted-tag';
    const facts = el('dl');
    for (const [label, value] of [['Titre', pageData.title], ['Description', pageData.description], ['En-tête principal (H1)', pageData.h1]]) {
      facts.append(el('dt', label), el('dd', value || 'Absent'));
    }
    item.append(tag, facts);
    const findings = [...new Set([...(pageData.issues ?? []), ...(pageData.warnings ?? [])])];
    if (findings.length) {
      const checks = el('details');
      const list = el('ul');
      for (const finding of findings) list.append(el('li', finding));
      checks.append(el('summary', findings.length + ' constat(s) sur cette page'), list);
      item.append(checks);
    }
    const preview = button(item, 'Examiner la page', focusHubRevision(revision, pageData.name));
    preview.setAttribute('aria-label', 'Examiner la page ' + pageData.name);
    target.append(item);
  }
}

function showHubRevenue(revenue, period) {
  const source = revenue.source === 'stripe' ? 'Flux Stripe attribué' : 'Relevés importés';
  const context = hubPageRange(period) + ' · ' + source;
  $('hub-revenue-context').textContent = revenue.entries ? context : context + ' · aucune opération enregistrée';
  const amount = value => revenue.entries ? hubEuros(value) : '—';
  const metrics = [
    hubMetric('Ventes', amount(revenue.gross)),
    hubMetric('Remboursements', amount(revenue.refunds)),
    hubMetric('Revenu après remboursements', amount(revenue.net)),
    hubMetric('Frais et coûts saisis', amount(revenue.fees + revenue.costs)),
    hubMetric('Solde suivi', amount(revenue.balance), 'D’après les opérations enregistrées', true)
  ];
  if (Number.isFinite(revenue.balancePerHundredViews)) {
    metrics.push(hubMetric('Solde pour 100 vues', hubEuros(revenue.balancePerHundredViews), 'Même période et même site'));
  }
  $('hub-revenue-metrics').replaceChildren(...metrics.map(item => item.box));
  const previous = revenue.previous;
  $('hub-revenue-compare').textContent = previous?.entries
    ? 'Solde de la période précédente : ' + hubEuros(previous.balance) + '.'
    : 'Le solde de la période précédente apparaîtra avec les premières opérations de cette période.';
}

function hubActionSelect(recommendation) {
  const field = el('div');
  field.className = 'hub-field';
  const label = el('label', 'Suivi');
  const control = el('select');
  control.setAttribute('aria-label', 'Suivi · ' + recommendation.title);
  for (const [value, name] of Object.entries(hubStatuses)) {
    const option = el('option', name);
    option.value = value;
    control.append(option);
  }
  label.append(control);
  field.append(label);
  control.value = recommendation.status;
  control.dataset.actionId = recommendation.id;
  control.onchange = () => {
    const status = control.value;
    control.value = recommendation.status;
    if (!current || busy) return;
    task(async () => {
      const site = current.id;
      control.disabled = true;
      try {
        await api('/api/hub/action', {site, id:recommendation.id, status, days:hubDays, audience:$('hub-audience-source').value, revenue:$('revenue-source').value});
        if (current?.id !== site) return;
        await Promise.all([loadHub(site), loadHubPortfolio()]);
        $('hub-audits-status').textContent = 'Suivi enregistré.';
      } finally {
        const next = [...$('hub-recommendations').querySelectorAll('select')].find(input => input.dataset.actionId === recommendation.id);
        if (next && !$('hub-audits').hidden) {
          next.disabled = false;
          next.focus();
        }
      }
    });
  };
  return field;
}

function showHubAudits(data) {
  const list = data.recommendations;
  const revision = data.content.revision;
  $('hub-audit-brief').disabled = !revision;
  $('hub-audits-context').textContent = revision
    ? (revision.public ? 'Version publiée' : 'Dernier brouillon') + ' · ' + revision.id.slice(0, 10) + ' · ' + list.filter(hubOpen).length + ' action(s) ouverte(s)'
    : 'Importez une version pour lancer sa revue.';
  const parallel = $('hub-recommendations');
  parallel.replaceChildren();
  if (!list.length) parallel.append(hubEmpty('Aucune recommandation enregistrée pour cette version.'));
  for (const recommendation of list) {
    const card = el('article');
    card.className = 'hub-recommendation';
    card.dataset.priority = recommendation.priority;
    const info = el('div');
    const priority = el('span', hubPriority[recommendation.priority] ?? 'Priorité à préciser');
    priority.className = 'hub-priority-label';
    const source = el('p', (hubOrigin[recommendation.origin] ?? 'Source à préciser') + ' · ' + recommendation.area);
    source.className = 'hub-note';
    if (recommendation.revision) source.textContent += ' · version ' + recommendation.revision.slice(0, 10);
    const action = el('p');
    action.append(el('b','Action proposée · '), el('span',recommendation.action));
    info.append(priority, el('h4', recommendation.title), source, el('p', recommendation.evidence), action);
    card.append(info, hubActionSelect(recommendation));
    parallel.append(card);
  }
  const history = $('hub-audit-history');
  history.replaceChildren();
  const correctionBase = data.content.latestDraft ?? revision;
  if (!data.audits.length) history.append(hubEmpty('Aucun audit du Studio enregistré pour ce site.'));
  for (const audit of data.audits) {
    const node = el('details');
    node.className = 'hub-audit-history-entry';
    const name = (hubOrigin[audit.origin] ?? 'Audit') + ' · ' + hubWhen(audit.created) + ' · ' + audit.revision.slice(0, 10);
    node.append(el('summary', name + (audit.stale ? ' · Version antérieure' : '')), el('p', audit.summary));
    if (audit.findings?.length) {
      const items = el('ul');
      for (const finding of audit.findings) items.append(el('li', finding.title + ' · ' + finding.action));
      node.append(items);
      const indices = audit.findings.flatMap((finding, index) => hubOpen(finding) ? [index] : []);
      if (audit.revision === correctionBase?.id && indices.length) {
        button(node, 'Copier la demande de correction de cet audit', () => copyHubAuditRequest([
          'Utilise Web Studio Evolution pour traiter un audit déjà enregistré dans le Control Center.',
          'Site ' + data.site.id + ' · audit ' + audit.id + ' · version de départ ' + audit.revision + '.',
          'Lis les constats réels avec studio_hub et la version de départ avec studio_revision. Examine les recommandations aux indices ' + indices.join(', ') + ' (à partir de zéro).',
          hubCorrectionWorkflow
        ].join('\n\n')));
      }
    }
    history.append(node);
  }
}

async function loadHub(id) {
  if (current?.id !== id) return;
  const serial = ++hubRead;
  $('hub-status').textContent = 'Chargement de la fiche du site…';
  const query = new URLSearchParams({site:id, days:String(hubDays), audience:$('hub-audience-source').value});
  const revenue = $('revenue-source').value;
  if (revenue) query.set('revenue', revenue);
  if (hubState && hubLoadedQuery !== query.toString()) {
    hubState = null;
    clearHubData();
  }
  try {
    const data = await api('/api/hub?' + query);
    if (serial !== hubRead || current?.id !== id) return;
    hubState = data;
    hubLoadedQuery = query.toString();
    showHubOverview(data);
    showHubAudience(data.audience, data.period.days);
    showHubContents(data.content);
    showHubRevenue(data.revenue, data.period);
    showHubAudits(data);
    $('hub-status').textContent = '';
  } catch (error) {
    if (serial !== hubRead || current?.id !== id) return;
    hubState = null;
    hubLoadedQuery = null;
    clearHubData();
    $('hub-status').textContent = 'Fiche indisponible. ' + error.message;
  }
}

function setHubDays(value) {
  hubDays = Number(value);
  $('hub-days').value = String(hubDays);
  $('hub-site-days').value = String(hubDays);
  const site = current?.id;
  return Promise.all([loadHubPortfolio(), site ? loadHub(site) : Promise.resolve()]);
}
$('hub-days').onchange = event => setHubDays(event.target.value);
$('hub-portfolio-audience').onchange = () => loadHubPortfolio();
$('hub-site-days').onchange = event => setHubDays(event.target.value);
$('hub-audience-source').onchange = () => current && loadHub(current.id);
$('revenue-source').addEventListener('change', () => current && loadHub(current.id));
$('hub-site-refresh').onclick = () => current && task(async () => {
  await detail(current.id);
  await loadHubPortfolio();
});
$('hub-back').onclick = () => {
  const chosen = hubCards.get(current?.id)?.open;
  current = null;
  hubState = null;
  hubRead++;
  resetSiteChanges();
  $('detail').hidden = true;
  closeReview(false);
  markHubSelection();
  const url = new URL(location.href);
  url.searchParams.delete('site');
  history.replaceState(null, '', url);
  (chosen ?? $('portfolio-title')).focus();
};
$('open-site-creation').onclick = () => {
  $('site-creation').open = true;
  $('name').focus();
};

$('hub-audience-toggle').onclick = () => current && hubState && task(async () => {
  const site = current.id;
  const enabled = !hubState.audience.enabled;
  const choice = enabled ? 'Activer la mesure agrégée pour les pages publiques de ce site ?' : 'Arrêter le comptage des nouvelles vues de ce site ?';
  if (!confirm(choice)) return;
  await api('/api/audience/config', {site, enabled});
  if (current?.id !== site) return;
  $('hub-audience-source').value = 'native';
  await Promise.all([loadHub(site), loadHubPortfolio()]);
  msg(enabled ? 'Mesure activée pour ce site.' : 'Mesure désactivée pour ce site.');
});

function hubParseAudience(text) {
  const lines = text.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const cells = line => line.split(';').map(value => value.trim().replace(/^"([^"]*)"$/, '$1'));
  if (cells(lines.shift()).join(';').toLowerCase() !== 'date;page;canal;appareil;vues') {
    throw Error('En-tête attendu : date;page;canal;appareil;vues');
  }
  if (!lines.length || lines.length > 1000) throw Error('Choisissez un relevé de 1 à 1 000 lignes.');
  return lines.map((line, index) => {
    const values = cells(line);
    const [date, page, channel, device, views] = values;
    if (values.length !== 5 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^[a-z0-9][a-z0-9_-]*\.html$/.test(page) ||
      !Object.hasOwn(hubChannels, channel) || !Object.hasOwn(hubDevices, device) || !/^\d{1,7}$/.test(views) || Number(views) > 1000000) {
      throw Error('Ligne ' + (index + 2) + ' invalide. Vérifiez le format dans le modèle.');
    }
    return {date,page,channel,device,views:Number(views)};
  });
}
$('hub-audience-template').onclick = () => {
  const url = URL.createObjectURL(new Blob(['date;page;canal;appareil;vues\n'], {type:'text/csv;charset=utf-8'}));
  const link = el('a');
  link.href = url;
  link.download = 'modele-audience.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$('hub-audience-import').onclick = () => current && task(async () => {
  const field = $('hub-audience-file');
  const file = field.files[0];
  if (!file || file.size > 120000) throw Error('Choisissez un relevé CSV de moins de 120 Ko.');
  const site = current.id;
  const rows = hubParseAudience(await file.text());
  let added = 0;
  let offset = 0;
  for (; offset < rows.length; offset += 40) {
    try {
      const result = await api('/api/audience/import', {site, rows:rows.slice(offset, offset + 40)});
      added += result.added;
    } catch (error) {
      $('hub-audience-source').value = 'import';
      await Promise.all([loadHub(site), loadHubPortfolio()]);
      throw Error('Import arrêté au lot commençant ligne ' + (offset + 2) + '. ' + added + ' ligne(s) ajoutée(s). ' + error.message);
    }
  }
  field.value = '';
  $('hub-audience-source').value = 'import';
  await Promise.all([loadHub(site), loadHubPortfolio()]);
  $('hub-audience-import-status').textContent = hubCount(added) + ' nouvelle(s) ligne(s) sur ' + hubCount(rows.length) + ' ligne(s) lue(s).';
});
$('hub-audit-import').onclick = () => current && task(async () => {
  const field = $('hub-audit-file');
  const file = field.files[0];
  if (!file || file.size > 36000) throw Error('Choisissez un rapport JSON de moins de 36 Ko.');
  let report;
  try { report = JSON.parse(await file.text()); }
  catch { throw Error('Le rapport ne contient pas de JSON lisible.'); }
  const site = current.id;
  if (report?.site !== site) throw Error('Le rapport désigne un autre site. Choisissez le dossier correspondant.');
  const result = await api('/api/hub/audit', report);
  field.value = '';
  await Promise.all([loadHub(site), loadHubPortfolio()]);
  $('hub-audits-status').textContent = result.reused ? 'Ce rapport figure déjà dans l’historique.' : 'Rapport enregistré dans l’historique.';
});
const hubCorrectionWorkflow = [
  'Prépare une version privée couvrant les recommandations réalisables, vérifie-la et joins le dossier de livraison du service à la revue.',
  'Dépose la version avec studio_deposit_draft, puis présente-la avec studio_stage_site_change. Indique l’identifiant d’audit, la révision proposée, son empreinte, les indices des constats couverts et les connexions nécessaires. Vérifie le résultat avec studio_site_changes.',
  'Indique tout élément qui requiert un compte, une connexion, une donnée ou un contrôle supplémentaire. La décision de publication se prend dans Mises en ligne, depuis le hub.'
].join('\n\n');

async function copyHubAuditRequest(instructions) {
  const field = $('hub-audit-request');
  const label = $('hub-audit-request-label');
  field.value = instructions;
  try {
    await navigator.clipboard.writeText(instructions);
    $('hub-audits-status').textContent = 'Demande copiée. Collez-la dans une conversation avec Web Studio Evolution.';
  } catch {
    label.hidden = false;
    field.hidden = false;
    field.select();
    $('hub-audits-status').textContent = 'La demande est prête à être copiée ci-dessous.';
  }
}

$('hub-audit-brief').onclick = () => hubState && task(async () => {
  const {site, content, audience, revenue, period} = hubState;
  const revision = content.latestDraft ?? content.revision;
  if (!revision) return;
  const input = {site:site.id, revision:revision.id, sha256:revision.sha256, summary:'', findings:[{priority:'high',area:'',title:'',evidence:'',action:''}]};
  await copyHubAuditRequest([
    'Utilise Web Studio Evolution pour auditer la version de ce site dans le Control Center.',
    'Relis la révision exacte indiquée ci-dessous. Compare la qualité des contenus, le parcours, la performance, l’accessibilité et la rentabilité d’après les données réellement disponibles. Associe chaque observation à la version à laquelle elle s’applique.',
    hubPageRange(period) + '. Source d’audience ' + audience.source + ' · source de revenus ' + revenue.source + '.',
    'Propose les actions par priorité (high, medium ou low). Pour chacune, indique le constat vérifiable et l’action à mener. Garde les éléments manquants explicites.',
    'Enregistre le rapport avec studio_record_audit selon le modèle qui suit et conserve son identifiant.',
    JSON.stringify(input, null, 2),
    hubCorrectionWorkflow
  ].join('\n\n'));
});
` + approvalJs;
