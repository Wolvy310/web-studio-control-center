import {approvalCss, approvalJs, siteApprovalHtml} from './approval-ui.js';

export const hubHtml = `
<nav class="hub-tabs" aria-label="Rubriques du site">
  <div id="hub-tablist" role="tablist" aria-label="Pilotage du site">
    <button id="hub-tab-overview" role="tab" type="button" aria-controls="hub-overview" aria-selected="true">Vue d’ensemble</button>
    <button id="hub-tab-audience" role="tab" type="button" aria-controls="hub-audience" aria-selected="false" tabindex="-1">Audience</button>
    <button id="hub-tab-content" role="tab" type="button" aria-controls="hub-content" aria-selected="false" tabindex="-1">Contenus</button>
    <button id="hub-tab-revenue" role="tab" type="button" aria-controls="hub-revenue" aria-selected="false" tabindex="-1">Revenus</button>
    <button id="hub-tab-audits" role="tab" type="button" aria-controls="hub-audits" aria-selected="false" tabindex="-1">Audits</button>
    <button id="hub-tab-changes" role="tab" type="button" aria-controls="hub-changes" aria-selected="false" tabindex="-1">Mises en ligne</button>
    <button id="hub-tab-versions" role="tab" type="button" aria-controls="hub-versions" aria-selected="false" tabindex="-1">Versions</button>
  </div>
</nav>
<div class="hub-load-status">
  <p id="hub-status" class="hub-feedback" role="status" aria-live="polite"></p>
  <button id="hub-retry" type="button" hidden>Réessayer</button>
</div>
<section id="hub-overview" class="hub-pane" role="tabpanel" aria-labelledby="hub-tab-overview" tabindex="0">
  <div id="hub-overview-lead" class="hub-overview-grid" hidden>
    <section class="hub-surface hub-publication-state" aria-labelledby="hub-overview-state-title">
      <div class="hub-overview-heading">
        <h3 id="hub-overview-state-title">État du site</h3>
        <span id="hub-overview-state" class="hub-state-tag"></span>
      </div>
      <p id="hub-overview-publication"></p>
      <div class="hub-actions">
        <a id="hub-live-site" target="_blank" rel="noopener" hidden>Voir le site</a>
        <button id="hub-view-content" type="button" hidden>Voir les pages</button>
      </div>
    </section>
    <section class="hub-surface hub-next-step" aria-labelledby="hub-priority-title">
      <h3 id="hub-priority-title">À faire en priorité</h3>
      <div id="hub-overview-priority"></div>
      <button class="hub-text-button" id="hub-priority-action" type="button" hidden></button>
    </section>
  </div>
  <section id="hub-overview-results" class="hub-overview-results" aria-labelledby="hub-overview-results-title" hidden>
    <div class="hub-pane-heading">
      <h3 id="hub-overview-results-title">Résultats sur la période</h3>
      <p id="hub-period" class="hub-note"></p>
    </div>
    <dl id="hub-kpis" class="hub-metrics hub-overview-metrics"></dl>
    <div class="hub-overview-foot">
      <p id="hub-overview-trend" class="hub-note"></p>
      <button class="hub-text-button" id="hub-view-audience" type="button">Voir l’audience</button>
      <button class="hub-text-button" id="hub-view-revenue" type="button">Voir les revenus</button>
    </div>
  </section>
</section>
<section id="hub-audience" class="hub-pane" role="tabpanel" aria-labelledby="hub-tab-audience" tabindex="0" hidden>
  <div class="hub-pane-heading">
    <div><h3>Audience</h3><p id="hub-audience-context" class="hub-note"></p></div>
    <div class="hub-field"><label for="hub-audience-source">Source</label>
      <select id="hub-audience-source"><option value="native">Mesure du site</option><option value="import">Relevés importés</option></select>
    </div>
  </div>
  <aside id="hub-audience-empty" class="hub-pane-callout" hidden>
    <p id="hub-audience-empty-copy"></p>
    <button id="hub-audience-empty-action" type="button" hidden></button>
  </aside>
  <dl id="hub-audience-metrics" class="hub-metrics"></dl>
  <section id="hub-audience-series" class="hub-surface hub-trend" aria-labelledby="hub-daily-title" hidden>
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
  <div id="hub-audience-breakdowns" class="hub-breakdowns" hidden>
    <section class="hub-surface" aria-labelledby="hub-top-title"><h4 id="hub-top-title">Pages les plus vues</h4><div id="hub-pages"></div></section>
    <section class="hub-surface" aria-labelledby="hub-channel-title"><h4 id="hub-channel-title">Provenance</h4><div id="hub-channels"></div></section>
    <section class="hub-surface" aria-labelledby="hub-device-title"><h4 id="hub-device-title">Appareils</h4><div id="hub-devices"></div></section>
  </div>
  <details class="hub-disclosure" id="hub-audience-config">
    <summary>Régler la mesure d’audience</summary>
    <p id="hub-audience-setting"></p>
    <p class="hub-note">Le hub compte les chargements des pages hébergées. Il mesure les vues sans cookie de suivi.</p>
    <button id="hub-audience-toggle" type="button" disabled>Activer la mesure</button>
  </details>
  <details class="hub-disclosure" id="hub-audience-upload">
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
  <div class="hub-pane-heading">
    <div><h3>Audits et recommandations</h3><p id="hub-audits-context" class="hub-note"></p></div>
    <button id="hub-audit-brief" type="button" disabled>Copier la demande pour le Studio</button>
  </div>
  <p id="hub-audits-status" class="hub-feedback" role="status"></p>
  <label for="hub-audit-request" id="hub-audit-request-label" hidden>Demande à copier</label>
  <textarea id="hub-audit-request" rows="7" readonly hidden></textarea>
  <section aria-labelledby="hub-recommendations-title" id="hub-recommendations-section" hidden>
    <div class="hub-recommendations-heading">
      <h4 id="hub-recommendations-title"></h4>
      <div class="hub-field">
        <label for="hub-audit-view">Afficher</label>
        <select id="hub-audit-view"><option value="open">À traiter</option><option value="all">Toutes</option></select>
      </div>
    </div>
    <div id="hub-recommendations" class="hub-recommendations"></div>
  </section>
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
:root{--hub-surface:#f6f9fc;--hub-teal:#00786a;--hub-navy:#122d3b;--hub-highlight:#e5f4ed}
.hub-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-width:0}
.hub-actions button,.hub-actions a{margin:0}
.hub-actions a{display:inline-flex;align-items:center;min-height:44px;padding:8px 13px;border:1px solid #adc1c5;background:#fff;border-radius:8px;text-decoration:none}
.hub-actions a:hover,.hub-actions button:hover,.hub-pane button:not(.primary):hover{background:#e8f4ef;border-color:#74aa9e}
.hub-actions button.primary:hover{background:#005146;border-color:#005146}
.hub-site-head,.hub-pane-heading{display:flex;align-items:start;justify-content:space-between;gap:16px;flex-wrap:wrap}
.hub-site-head h2,.hub-pane h3,.hub-pane h4,.hub-revenue-summary h3{margin:0}
.hub-note{color:var(--muted);font-size:.9rem;margin:5px 0 10px;overflow-wrap:anywhere}
.hub-field{min-width:min(100%,170px)}
.hub-field label{font-size:.8rem;margin-bottom:4px}
.hub-field select{margin:0;min-height:42px;padding:7px 10px}
.hub-state-tag{display:inline-block;font-size:.76rem;font-weight:750;color:#14514a;padding:4px 9px;border-radius:99px;background:#e6f4ee;line-height:1.3}
.hub-state-tag.hub-muted-tag{color:#465c6c;background:#eef2f4}
.hub-state-tag.hub-warning-tag{color:#75451a;background:#fff0d9}
.hub-site-head{margin-bottom:14px;align-items:start}
.hub-site-head h2{font-size:clamp(23px,3vw,34px);line-height:1.14;letter-spacing:-.03em;overflow-wrap:anywhere}
.hub-site-head p{margin-bottom:0}
.hub-site-head .hub-actions{justify-content:end}
.hub-tabs{padding:5px;border:1px solid var(--line);border-radius:13px;background:#f5f8fa;margin-bottom:20px}
.hub-tabs [role=tablist]{display:flex;flex-wrap:wrap;gap:4px}
.hub-tabs button[role=tab]{flex:1 0 auto;border:1px solid transparent;border-radius:8px;margin:0;padding:8px 11px;color:#395666;background:none;font-size:.9rem;white-space:normal;min-height:42px;text-align:center}
.hub-tabs button[aria-selected=true]{border-color:#b6dfcf;color:#005548;background:#e5f5ee}
.hub-tabs button:hover{background:#e8eff1}
.hub-load-status{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.hub-load-status button{margin:0}
.hub-pane,.hub-revenue-summary{padding:3px 0;min-width:0}
.hub-feedback{font-size:.88rem;color:#355769;overflow-wrap:anywhere}
.hub-feedback:empty{display:none}
.hub-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));gap:12px;margin:14px 0 18px}
.hub-metrics>div,.hub-surface,.hub-content-item,.hub-recommendation{padding:15px;border:1px solid var(--line);border-radius:13px;background:var(--hub-surface);min-width:0}
.hub-metrics dt{font-size:.82rem;font-weight:660;overflow-wrap:anywhere;color:#3d5a6c}
.hub-metrics dd{font-size:clamp(21px,3vw,29px);font-weight:780;letter-spacing:-.045em;line-height:1.1;margin:7px 0 0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.hub-metrics dd.hub-metric-note{font-size:.75rem;font-weight:450;letter-spacing:0;color:var(--muted);line-height:1.45}
.hub-metrics dd.hub-metric-unavailable{font-size:1.05rem;font-weight:650;letter-spacing:0;color:var(--muted);line-height:1.25}
.hub-metrics .hub-highlight{background:var(--hub-highlight);border-color:#b9ddcf}
.hub-breakdowns,.hub-content-grid,.hub-audit-tools{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,235px),1fr));gap:13px}
.hub-overview-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}
.hub-overview-grid .hub-surface{padding:clamp(15px,2.1vw,22px)}
.hub-overview-heading{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}
.hub-publication-state{background:#fff}
.hub-publication-state p{margin:13px 0}
.hub-next-step{background:#e8f5f0;border-color:#c3e1d6}
.hub-next-step h3{font-size:1rem}
.hub-next-step h4{margin-top:11px;font-size:1.13rem}
.hub-next-step p{margin:7px 0;font-size:.9rem}
.hub-overview-results{margin-top:24px}
.hub-overview-results .hub-pane-heading{align-items:baseline;gap:6px}
.hub-overview-results .hub-pane-heading p{margin:0}
.hub-overview-metrics{grid-template-columns:repeat(3,minmax(0,1fr));margin:12px 0}
.hub-overview-metrics>div{background:white}
.hub-overview-foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.hub-overview-foot p{flex:1 1 270px;margin:0}
.hub-overview-foot button{margin:0}
.hub-pane h3,.hub-revenue-summary h3{font-size:1.24rem;line-height:1.35;letter-spacing:-.02em}
.hub-pane h4{font-size:.98rem;line-height:1.4}
.hub-text-button{color:var(--green);background:transparent;border-color:transparent;padding:7px 9px;margin:3px 0 0 -7px;min-height:40px}
.hub-pane-callout{display:flex;justify-content:space-between;align-items:center;gap:8px 15px;flex-wrap:wrap;margin:12px 0;padding:10px 13px;border:1px solid #cbe0dc;border-radius:11px;background:#f1f8f6}
.hub-pane-callout p,.hub-pane-callout button{margin:0;font-size:.88rem}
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
.hub-content-item .hub-content-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;flex-wrap:wrap}
.hub-content-item .hub-content-description{font-size:.9rem;min-height:1.5em}
.hub-content-item details summary,.hub-recommendation details summary{font-size:.84rem;cursor:pointer;font-weight:650;min-height:24px}
.hub-content-item .hub-content-actions{margin-top:12px;display:flex;flex-wrap:wrap;gap:6px}
.hub-content-item .hub-content-actions button{margin:0;min-height:40px}
.hub-recommendations-heading{display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap;margin-top:17px}
.hub-recommendations-heading .hub-field{min-width:min(100%,145px)}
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
  .hub-overview-grid{grid-template-columns:minmax(0,1fr);gap:9px}
}
@media(max-width:440px){
  .hub-site-head{gap:9px}
  .hub-tabs [role=tablist]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
  .hub-recommendation{grid-template-columns:minmax(0,1fr)}
  .hub-recommendation .hub-field{max-width:175px}
  .hub-upload{grid-template-columns:minmax(0,1fr);justify-items:start}
  .hub-upload>div{width:100%}
  .hub-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
  .hub-metrics dt{font-size:.78rem}
  .hub-overview-results .hub-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
  .hub-overview-results .hub-metrics>div:first-child{grid-column:span 2}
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
const hubTabs = [...$('hub-tablist').querySelectorAll('[role="tab"]')];
let hubDays = 30;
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
  const missing = value === '—' || value == null;
  const measure = el('dd', missing ? 'Données absentes' : value);
  if (missing) measure.className = 'hub-metric-unavailable';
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
$('hub-view-content').onclick = () => switchHubTab('content', true);
$('hub-view-revenue').onclick = () => switchHubTab('revenue', true);

function prepareHubSite() {
  hubState = null;
  hubLoadedQuery = null;
  hubRead++;
  resetSiteChanges();
  $('hub-audience-source').value = $('hub-portfolio-audience')?.value || 'native';
  $('hub-audit-view').value = 'open';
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
  for (const id of ['hub-overview-lead','hub-overview-results','hub-audience-empty','hub-audience-series','hub-audience-breakdowns','hub-recommendations-section']) {
    $(id).hidden = true;
  }
  $('hub-priority-action').onclick = null;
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
  if (!Number.isFinite(audience.views)) return '';
  if (!Number.isFinite(audience.previousViews) || audience.coverageDays !== days || audience.previousCoverageDays !== days || audience.cappedDays > 0 || audience.previousCappedDays > 0) {
    return 'Deux périodes complètes sont nécessaires pour comparer les vues.';
  }
  if (audience.previousViews === 0) return 'La période précédente comptait 0 page vue.';
  const delta = Math.round((audience.views - audience.previousViews) * 100 / audience.previousViews);
  return 'Audience ' + (delta > 0 ? '+' : '') + hubNumber.format(delta) + ' % par rapport à la période précédente.';
}

function hubPlural(count, singular, plural) {
  return hubCount(count) + ' ' + (count === 1 ? singular : plural);
}

function showHubPriority(data, changes = []) {
  const target = $('hub-overview-priority');
  target.replaceChildren();
  const action = $('hub-priority-action');
  action.hidden = true;
  action.onclick = null;
  function offer(title, explanation, label, open) {
    target.append(el('h4', title), el('p', explanation));
    if (!open) return;
    action.textContent = label;
    action.onclick = open;
    action.hidden = false;
  }
  const {content, recommendations} = data;
  if (content.integrity === 'invalid') {
    offer('Vérifier la version', 'Le hub a détecté un problème d’intégrité.', 'Voir les versions', () => switchHubTab('versions', true));
    return;
  }
  if (!content.revision) {
    offer('Importer les premières pages', 'Ajoutez le ZIP de votre site pour l’examiner.', 'Importer des pages', () => {
      switchHubTab('versions', true);
      $('zip').focus();
    });
    return;
  }
  const waiting = changes.find(change => change.status === 'pending');
  if (waiting) {
    const ready = waiting.readiness?.ready === true;
    offer(ready ? 'Décider d’une mise en ligne' : 'Examiner les contrôles de publication',
      waiting.summary, 'Voir la proposition', () => switchHubTab('changes', true));
    return;
  }
  if (!content.revision.public) {
    offer('Examiner le brouillon', 'Relisez les pages et leur état avant une première publication.', 'Voir les versions', () => switchHubTab('versions', true));
    return;
  }
  const first = recommendations.find(hubOpen);
  if (first) {
    offer(first.title, first.action, 'Voir la recommandation', () => {
      switchHubTab('audits', true);
      const card = [...$('hub-recommendations').querySelectorAll('[data-hub-action]')].find(item => item.dataset.hubAction === first.id);
      card?.querySelector('h4')?.focus();
    });
  } else {
    offer('Aucun point à traiter', 'Toutes les recommandations visibles ont une décision.');
  }
}

function showHubOverview(data) {
  const {audience, revenue, content} = data;
  const pending = data.recommendations.filter(hubOpen);
  const healthy = content.integrity !== 'invalid';
  const online = healthy && content.revision?.public === true;
  const pages = hubPlural(content.pages.length, 'page', 'pages');
  const state = $('hub-overview-state');
  state.textContent = !healthy ? 'À vérifier' : online ? 'En ligne' : workspaceSiteState(current) === 'offline' ? 'Hors ligne'
    : content.revision ? 'Brouillon' : 'À préparer';
  state.className = 'hub-state-tag' + (!healthy ? ' hub-warning-tag' : online ? '' : ' hub-muted-tag');
  $('hub-overview-publication').textContent = !healthy ? 'L’état de la version doit être vérifié.'
    : online ? pages + ' accessibles au public.' + (content.latestDraft ? ' Un brouillon plus récent est prêt à être examiné.' : '')
    : content.revision ? pages + ' disponibles en aperçu privé.'
    : 'Ce dossier attend ses premières pages.';
  $('hub-live-site').hidden = !online;
  $('hub-live-site').href = '/s/' + encodeURIComponent(data.site.id) + '/';
  $('hub-view-content').hidden = !healthy || !content.revision;
  $('hub-period').textContent = hubPageRange(data.period);
  const audienceNote = audience.source === 'import' ? 'Relevés importés' : audience.enabled ? 'Mesure du site active' : 'Mesure du site désactivée';
  const summary = revenue.entries ? hubEuros(revenue.net) + ' de ventes après remboursements'
    : revenue.configured ? 'Aucune opération enregistrée sur cette période' : 'Source de revenus à configurer';
  $('hub-kpis').replaceChildren(...[
    hubMetric('Pages vues', hubCount(audience.views), audienceNote),
    hubMetric('Solde enregistré', revenue.entries ? hubEuros(revenue.balance) : '—', summary),
    hubMetric('Recommandations à traiter', hubCount(pending.length), 'Actions à examiner ou planifiées')
  ].map(item => item.box));
  $('hub-overview-trend').textContent = hubAudienceTrend(audience, data.period.days);
  $('hub-overview-trend').hidden = !$('hub-overview-trend').textContent;
  showHubPriority(data);
  $('hub-overview-lead').hidden = false;
  $('hub-overview-results').hidden = false;
}

function drawHubAudience(series) {
  const canvas = $('hub-plot');
  const court = canvas.getContext('2d');
  const distinct = series.filter(point => Number.isFinite(point.views));
  const visible = distinct.length > 0;
  $('hub-audience-series').hidden = !visible;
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
  const left = 64;
  const plotHeight = height - 20;
  const step = (width - left - 12) / series.length;
  const barWidth = Math.max(2, Math.floor(step * 0.72));
  const intervals = Math.min(4, ceiling);
  court.strokeStyle = '#d7e6e5';
  court.font = '17px system-ui, sans-serif';
  court.fillStyle = '#486173';
  court.textBaseline = 'middle';
  for (let section = 0; section <= intervals; section++) {
    const line = Math.floor(10 + plotHeight * section / intervals) + 0.5;
    court.fillText(hubCount(Math.round(ceiling * (1 - section / intervals))), 0, line, left - 8);
    court.beginPath();
    court.moveTo(left, line);
    court.lineTo(width - 12, line);
    court.stroke();
  }
  court.fillStyle = '#08786c';
  for (const [index, point] of series.entries()) {
    if (!Number.isFinite(point.views)) continue;
    const magnitude = Math.round(point.views / ceiling * plotHeight);
    const x = Math.floor(left + index * step + (step - barWidth) / 2);
    if (magnitude > 0) court.fillRect(x, height - 10 - magnitude, barWidth, magnitude);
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
  const coverage = hubPlural(audience.coverageDays, 'jour renseigné', 'jours renseignés') + ' sur ' + days;
  const notes = [audience.source === 'native' ? 'Mesure du site' : 'Relevés importés', coverage];
  if (audience.cappedDays > 0) notes.push(hubPlural(audience.cappedDays, 'jour au plafond de collecte', 'jours au plafond de collecte'));
  $('hub-audience-context').textContent = notes.join(' · ');
  $('hub-audience-toggle').disabled = false;
  $('hub-audience-toggle').textContent = audience.enabled ? 'Désactiver la mesure' : 'Activer la mesure';
  $('hub-audience-setting').textContent = audience.enabled
    ? 'Mesure activée sur ce site depuis le ' + hubWhen(audience.since) + '.'
    : 'Mesure du site désactivée.';
  const empty = !Number.isFinite(audience.views);
  const imported = audience.source === 'import';
  const emptyCopy = imported ? 'Aucun relevé importé sur cette période.'
    : audience.enabled ? 'Les premières journées mesurées apparaîtront ici.' : 'La mesure de ce site est désactivée.';
  $('hub-audience-empty').hidden = !empty;
  $('hub-audience-empty-copy').textContent = emptyCopy;
  const emptyAction = $('hub-audience-empty-action');
  emptyAction.hidden = !empty || (!imported && audience.enabled);
  emptyAction.textContent = imported ? 'Ouvrir l’import CSV' : 'Régler la mesure';
  emptyAction.onclick = () => {
    const settings = $(imported ? 'hub-audience-upload' : 'hub-audience-config');
    settings.open = true;
    settings.querySelector('summary').focus();
  };
  $('hub-audience-metrics').replaceChildren(...[
    hubMetric('Pages vues', hubCount(audience.views), hubAudienceTrend(audience, days), true),
    hubMetric('Aujourd’hui (UTC)', hubCount(audience.todayViews), audience.todayCapped ? 'Plafond de collecte atteint' : 'Journée en cours'),
    hubMetric('Période précédente', hubCount(audience.previousViews), hubPlural(audience.previousCoverageDays, 'jour renseigné', 'jours renseignés'))
  ].map(item => item.box));
  drawHubAudience(audience.series ?? []);
  $('hub-audience-breakdowns').hidden = ![audience.pages, audience.channels, audience.devices].some(rows => rows?.length);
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
  if (!content.revision || content.integrity === 'invalid') {
    context.textContent = content.integrity === 'invalid' ? 'La version de ce site doit être vérifiée.' : 'Aucune page importée.';
    const link = el('button', 'Ouvrir les versions');
    link.type = 'button';
    link.onclick = () => switchHubTab('versions', true);
    controls.append(link);
    return;
  }
  const revision = content.revision;
  context.textContent = (revision.public ? 'Pages publiées' : 'Pages du brouillon') + ' · ' + hubPlural(content.pages.length, 'page', 'pages');
  button(controls, 'Ouvrir l’aperçu', focusHubRevision(revision));
  if (content.latestDraft && content.latestDraft.id !== revision.id) {
    button(controls, 'Voir le dernier brouillon', focusHubRevision(content.latestDraft));
  }
  for (const pageData of content.pages) {
    const item = el('article');
    item.className = 'hub-content-item';
    const heading = el('div');
    heading.className = 'hub-content-heading';
    const title = pageData.title || (pageData.name === 'index.html' ? 'Accueil' : pageData.name);
    heading.append(el('h4', title));
    const findings = [...new Set([...(pageData.issues ?? []), ...(pageData.warnings ?? [])])];
    if (findings.length) {
      const tag = el('span', hubPlural(findings.length, 'point à examiner', 'points à examiner'));
      tag.className = 'hub-state-tag hub-warning-tag';
      heading.append(tag);
    }
    const description = el('p', pageData.description || 'Description à renseigner.');
    description.className = 'hub-content-description';
    const details = el('details');
    const facts = el('dl');
    for (const [label, value] of [['Fichier', pageData.name], ['Titre de page', pageData.title], ['Titre principal', pageData.h1], ['Taille', hubCount(pageData.bytes) + ' octets']]) {
      facts.append(el('dt', label), el('dd', value || 'Absent'));
    }
    details.append(el('summary', 'Détails de la page'), facts);
    if (findings.length) {
      const list = el('ul');
      for (const finding of findings) list.append(el('li', finding));
      details.append(list);
    }
    const actions = el('div');
    actions.className = 'hub-content-actions';
    const preview = button(actions, 'Prévisualiser', focusHubRevision(revision, pageData.name));
    preview.setAttribute('aria-label', 'Prévisualiser ' + title);
    item.append(heading, description, details, actions);
    target.append(item);
  }
}

function showHubRevenue(revenue, period) {
  const source = revenue.configured ? (revenue.source === 'stripe' ? 'Opérations Stripe' : 'Relevés importés') : 'Source à configurer';
  const context = hubPageRange(period) + ' · ' + source;
  $('hub-revenue-context').textContent = revenue.configured && !revenue.entries ? context + ' · aucune opération enregistrée' : context;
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
        if (current?.id === site && !$('hub-audits').hidden) {
          if (next) next.disabled = false;
          (next ?? $('hub-audit-view')).focus();
        }
      }
    });
  };
  return field;
}

function showHubAudits(data) {
  const list = data.recommendations;
  const revision = data.content.revision;
  $('hub-audit-brief').disabled = data.content.integrity === 'invalid' || !revision;
  $('hub-audits-context').textContent = revision
    ? 'Recommandations pour ' + (revision.public ? 'la version en ligne' : 'le brouillon') + (data.content.latestDraft ? ' et le brouillon' : '') + '.'
    : 'Importez des pages pour démarrer un audit.';
  showHubAuditActions(list);
  const history = $('hub-audit-history');
  history.replaceChildren();
  const correctionBase = data.content.latestDraft ?? revision;
  if (!data.audits.length) history.append(hubEmpty('Aucun audit enregistré pour ce site.'));
  for (const audit of data.audits) {
    const node = el('details');
    node.className = 'hub-audit-history-entry';
    const name = (hubOrigin[audit.origin] ?? 'Audit') + ' · ' + hubWhen(audit.created);
    const reference = el('p', 'Version examinée ' + audit.revision.slice(0, 10));
    reference.className = 'hub-note';
    node.append(el('summary', name + (audit.stale ? ' · Version antérieure' : '')), el('p', audit.summary), reference);
    if (audit.findings?.length) {
      const items = el('ul');
      for (const finding of audit.findings) items.append(el('li', finding.title + ' · ' + finding.action));
      node.append(items);
      const indices = audit.findings.flatMap((finding, index) => hubOpen(finding) ? [index] : []);
      if (audit.revision === correctionBase?.id && indices.length) {
        button(node, 'Copier la demande de correction', () => copyHubAuditRequest([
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

function showHubAuditActions(list) {
  const showAll = $('hub-audit-view').value === 'all';
  const pending = list.filter(hubOpen);
  const visible = showAll ? list : pending;
  $('hub-recommendations-title').textContent = hubPlural(pending.length, 'recommandation à traiter', 'recommandations à traiter');
  const target = $('hub-recommendations');
  target.replaceChildren();
  if (!visible.length) target.append(hubEmpty(list.length ? 'Les recommandations ont toutes une décision.' : 'Aucune recommandation pour les pages actuelles.'));
  for (const recommendation of visible) {
    const card = el('article');
    card.className = 'hub-recommendation';
    card.dataset.priority = recommendation.priority;
    card.dataset.hubAction = recommendation.id;
    const info = el('div');
    const priority = el('span', hubPriority[recommendation.priority] ?? 'Priorité à préciser');
    priority.className = 'hub-priority-label';
    const source = el('p', (hubOrigin[recommendation.origin] ?? 'Source à préciser') + ' · ' + recommendation.area);
    source.className = 'hub-note';
    if (recommendation.revision) source.textContent += ' · version ' + recommendation.revision.slice(0, 10);
    const title = el('h4', recommendation.title);
    title.tabIndex = -1;
    const evidence = el('details');
    evidence.append(el('summary', 'Voir le constat'), el('p', recommendation.evidence), source);
    info.append(priority, title, el('p', recommendation.action), evidence);
    card.append(info, hubActionSelect(recommendation));
    target.append(card);
  }
  $('hub-recommendations-section').hidden = false;
}

$('hub-audit-view').onchange = () => {
  if (hubState) showHubAuditActions(hubState.recommendations);
};

async function loadHubPriority(id, serial, data) {
  if (!data.content.revision || (data.content.revision.public && !data.content.latestDraft)) return;
  try {
    const proposals = await api('/api/hub/changes?site=' + encodeURIComponent(id));
    if (serial === hubRead && current?.id === id && Array.isArray(proposals.changes)) showHubPriority(data, proposals.changes);
  } catch {
    // The audited recommendations stay visible when proposals are unavailable.
  }
}

async function loadHub(id) {
  if (current?.id !== id) return;
  const serial = ++hubRead;
  $('hub-status').textContent = 'Chargement de la fiche du site…';
  $('hub-retry').hidden = true;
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
    loadHubPriority(id, serial, data);
  } catch (error) {
    if (serial !== hubRead || current?.id !== id) return;
    hubState = null;
    hubLoadedQuery = null;
    clearHubData();
    $('hub-status').textContent = 'Fiche indisponible. ' + error.message;
    $('hub-retry').hidden = false;
  }
}

function setHubDays(value) {
  hubDays = Number(value);
  if (current) return loadHub(current.id);
}
$('hub-retry').onclick = () => current && loadHub(current.id);
$('hub-site-days').onchange = event => setHubDays(event.target.value);
$('hub-audience-source').onchange = () => current && loadHub(current.id);
$('revenue-source').addEventListener('change', () => current && loadHub(current.id));
$('hub-site-refresh').onclick = () => current && task(async () => {
  await detail(current.id);
  await loadHubPortfolio();
});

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
