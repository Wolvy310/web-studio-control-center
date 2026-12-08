export const workspaceSidebar = `
<aside class="workspace-sidebar">
  <div class="workspace-brand"><span class="workspace-mark" aria-hidden="true">W</span><div><strong>Web Studio</strong><small>Control Center</small></div></div>
  <nav class="workspace-nav" aria-label="Gestion de l’espace">
    <button type="button" data-workspace-nav="sites" aria-current="page"><span class="workspace-icon icon-sites" aria-hidden="true"></span>Mes sites</button>
    <button type="button" data-workspace-nav="actions"><span class="workspace-icon icon-actions" aria-hidden="true"></span>À traiter <span id="workspace-action-count" class="workspace-nav-count" hidden></span></button>
    <button type="button" data-workspace-nav="trash"><span class="workspace-icon icon-trash" aria-hidden="true"></span>Corbeille</button>
    <button type="button" data-workspace-nav="maintenance"><span class="workspace-icon icon-maintenance" aria-hidden="true"></span>Maintenance</button>
    <button type="button" data-workspace-nav="settings"><span class="workspace-icon icon-settings" aria-hidden="true"></span>Paramètres</button>
  </nav>
  <div class="workspace-sidebar-end"><button type="button" id="logout" class="workspace-logout"><span class="workspace-icon icon-logout" aria-hidden="true"></span>Se déconnecter</button></div>
</aside>
`;

export const workspaceViews = `
<section data-workspace-panel="sites" class="workspace-view" aria-labelledby="portfolio-title">
  <div class="workspace-heading">
    <div><h1 id="portfolio-title" tabindex="-1">Mes sites</h1><p id="workspace-capacity" class="workspace-subtitle"></p></div>
    <button id="open-site-creation" class="primary" type="button"><span aria-hidden="true">+</span> Ajouter un site</button>
  </div>
  <dl id="workspace-totals" class="workspace-totals" aria-label="Indicateurs de mes sites"></dl>
  <div class="workspace-filter-bar">
    <div class="workspace-filters" role="group" aria-label="État des sites">
      <button type="button" data-site-filter="all" aria-pressed="true">Tous</button>
      <button type="button" data-site-filter="live" aria-pressed="false">En ligne</button>
      <button type="button" data-site-filter="draft" aria-pressed="false">Brouillons</button>
      <button type="button" data-site-filter="offline" aria-pressed="false">Hors ligne</button>
    </div>
    <div class="workspace-search"><label for="workspace-search" class="workspace-sr">Rechercher un site</label><input id="workspace-search" type="search" placeholder="Rechercher un site"></div>
  </div>
  <div class="workspace-indicator-bar">
    <p id="workspace-result-count" role="status"></p>
    <div class="workspace-measure-controls">
      <label for="hub-days">Période</label><select id="hub-days"><option value="7">7 jours</option><option value="30" selected>30 jours</option><option value="90">90 jours</option></select>
      <label for="hub-portfolio-audience">Source d’audience</label><select id="hub-portfolio-audience"><option value="native">Mesure directe</option><option value="import">Données importées</option></select>
    </div>
  </div>
  <p id="hub-portfolio-status" class="workspace-status" role="status"></p>
  <div id="sites" class="workspace-sites"></div>
</section>
<section data-workspace-panel="actions" class="workspace-view" aria-labelledby="workspace-actions-title" hidden>
  <div class="workspace-heading"><div><h1 id="workspace-actions-title" tabindex="-1">À traiter</h1><p>Propositions à examiner et constats d’audit encore ouverts.</p></div></div>
  <div id="workspace-actions-list" class="workspace-list"></div>
</section>
<section data-workspace-panel="trash" class="workspace-view" aria-labelledby="workspace-trash-title" hidden>
  <div class="workspace-heading"><div><h1 id="workspace-trash-title" tabindex="-1">Corbeille</h1><p>Restaure un dossier hors ligne, exporte ses pages ou supprime ses données.</p></div></div>
  <p id="workspace-trash-status" class="workspace-status" role="status"></p>
  <div id="workspace-trash-list" class="workspace-list"></div>
</section>
`;

export const workspaceDialogs = `
<dialog id="site-creation" class="workspace-dialog" aria-labelledby="site-creation-title">
  <form id="site-creation-form">
    <h2 id="site-creation-title">Ajouter un site</h2>
    <p>Le dossier accueillera tes versions, tes chiffres et tes audits.</p>
    <label for="name">Nom du site</label><input id="name" maxlength="80" placeholder="Nom du site" required>
    <div class="workspace-dialog-actions"><button type="button" id="cancel-site-creation">Annuler</button><button type="submit" id="create" class="primary">Créer le dossier</button></div>
  </form>
</dialog>
<dialog id="workspace-lifecycle" class="workspace-dialog" aria-labelledby="workspace-lifecycle-title" aria-describedby="workspace-lifecycle-context">
  <form id="workspace-lifecycle-form">
    <h2 id="workspace-lifecycle-title"></h2>
    <p id="workspace-lifecycle-context"></p>
    <div id="workspace-lifecycle-verification" hidden>
      <label for="workspace-lifecycle-name">Nom du site à recopier</label>
      <p class="workspace-exact-name" id="workspace-lifecycle-exact"></p>
      <input id="workspace-lifecycle-name" maxlength="80" autocomplete="off" aria-describedby="workspace-lifecycle-exact">
    </div>
    <p id="workspace-lifecycle-feedback" class="workspace-dialog-error" role="alert"></p>
    <div class="workspace-dialog-actions">
      <button type="button" id="workspace-lifecycle-cancel">Annuler</button><button type="submit" id="workspace-lifecycle-confirm"></button>
    </div>
  </form>
</dialog>
`;

export const workspaceStyles = `
:root{color-scheme:light;--ink:#17243a;--muted:#51627a;--green:#066e67;--line:#dce4ef;--surface:#fff;--canvas:#f3f6fb;--teal-bg:#e8f6f3;--nav:#121e33;--danger:#a42238}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:var(--canvas);color:var(--ink);font:15px/1.53 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
a{color:var(--green);font-weight:650}
button,input,textarea,select{font:inherit}
button{background:white;border:1px solid #c6d2e0;padding:9px 14px;min-height:40px;border-radius:9px;color:var(--ink);font-weight:650;cursor:pointer;margin:0}
button:hover,a.workspace-button:hover{background:#edf5fa;border-color:#96aabc}
button.primary{background:var(--green);color:white;border-color:var(--green)}
button.primary:hover{background:#055850;border-color:#055850}
button:disabled{opacity:.55;cursor:default}
button.workspace-danger{color:#fff;background:var(--danger);border-color:var(--danger)}
button.workspace-danger:hover{background:#85182b;border-color:#85182b}
button.workspace-quiet-danger{color:var(--danger);border-color:#e5c4cb;background:#fff}
button.workspace-quiet-danger:hover{background:#fff0f2;border-color:#bd6170}
input,textarea,select{width:100%;border:1px solid #aebfd2;border-radius:9px;padding:10px 11px;background:white;color:var(--ink);margin:5px 0 10px}
label{display:block;font-weight:650}
p{margin:7px 0;color:var(--muted)}
h1,h2,h3,h4{line-height:1.19;overflow-wrap:anywhere}
h1{font-size:clamp(1.9rem,4vw,2.7rem);font-weight:750;letter-spacing:-.043em;margin:0}
h2{font-size:1.35rem;margin:0 0 10px;letter-spacing:-.024em}
h3{margin:18px 0 9px}
.meta{font-size:.84rem;color:var(--muted);overflow-wrap:anywhere}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:clamp(16px,2.4vw,26px);margin:0}
.app-header{display:flex;justify-content:center;align-items:center;padding:clamp(25px,6vh,62px) 20px 10px}
.app-header .workspace-brand{color:var(--ink)}
.app-header .workspace-brand small{color:var(--muted)}
.login{max-width:440px;margin:6vh auto;padding:clamp(24px,6vw,36px);display:grid;gap:12px;box-shadow:0 12px 40px #182f4b0d}
.login h1{font-size:2rem}
.login p{margin:0}
.login>a{width:fit-content;margin-top:8px}
.workspace-shell{min-height:100vh;display:grid;grid-template-columns:232px minmax(0,1fr)}
.workspace-sidebar{position:sticky;top:0;align-self:start;display:flex;flex-direction:column;min-height:100vh;padding:26px 15px 20px;background:var(--nav);color:#e5edf8}
.workspace-brand{display:flex;align-items:center;gap:11px;color:#f7fbff}
.workspace-brand strong{display:block;letter-spacing:-.035em;font-size:1.09rem;line-height:1.1}
.workspace-brand small{display:block;margin-top:4px;color:#b9c9de;font-size:.78rem}
.workspace-sidebar .workspace-brand{padding:0 6px}
.workspace-mark{width:38px;height:38px;display:grid;place-items:center;flex:none;border-radius:11px;background:#67dec2;color:#132a37;font-weight:850;font-size:1.25rem}
.workspace-nav{display:grid;gap:5px;margin:34px 0 18px}
.workspace-nav button,.workspace-logout{display:flex;align-items:center;gap:11px;min-width:0;text-align:left;background:transparent;color:#dae6f6;border:1px solid transparent;padding:9px 10px;border-radius:10px}
.workspace-nav button:hover,.workspace-logout:hover{background:#22344f;border-color:#2b3c58;color:white}
.workspace-nav button[aria-current=page]{background:#263b57;border-color:#35506d;color:#fff;box-shadow:inset 3px 0 #62dabe}
.workspace-nav-count{background:#435a74;border-radius:7px;padding:1px 5px;font-size:.78rem;margin-left:auto}
.workspace-sidebar-end{border-top:1px solid #344360;margin-top:auto;padding-top:12px}
.workspace-icon{position:relative;width:15px;height:15px;flex:none;display:inline-block;color:#a6c5db}
.workspace-nav button[aria-current=page] .workspace-icon{color:#7ee4ca}
.icon-sites{border:1.55px solid currentColor;border-radius:3px}
.icon-sites::before{content:"";position:absolute;inset:3px 0 auto;border-top:1px solid currentColor}
.icon-sites::after{content:"";position:absolute;inset:4px auto 0 4px;border-left:1px solid currentColor}
.icon-actions{border:1.55px solid currentColor;border-radius:4px}
.icon-actions::before{content:"";position:absolute;left:3px;top:4px;width:6px;height:4px;border:solid currentColor;border-width:0 0 1.6px 1.6px;transform:rotate(-45deg)}
.icon-trash{inset-inline-start:2px;width:11px;margin-inline-end:4px;height:11px;border:solid currentColor;border-width:0 1.5px 1.5px;border-radius:0 0 3px 3px;margin-top:4px}
.icon-trash::before{content:"";position:absolute;inset:-3px -3px auto;border-top:1.6px solid currentColor}
.icon-maintenance{border:1.55px solid currentColor;border-radius:50%}
.icon-maintenance::before{content:"";position:absolute;left:6px;top:2px;width:3px;height:6px;border:solid currentColor;border-width:0 0 1.5px 1.5px}
.icon-settings::before{content:"";position:absolute;inset:2px 0 3px;background:repeating-linear-gradient(to bottom,currentColor 0 1.5px,transparent 1.5px 4px)}
.icon-logout{border:solid currentColor;border-width:1.55px 0 1.55px 1.55px;border-radius:3px}
.icon-logout::before{content:"";position:absolute;left:4px;right:0;top:5px;border-top:1.55px solid currentColor}
.icon-logout::after{content:"";position:absolute;right:0;top:3px;width:5px;height:5px;border:solid currentColor;border-width:1.55px 1.55px 0 0;transform:rotate(45deg)}
.workspace-main{min-width:0}
.workspace-toolbar{background:#fff;border-bottom:1px solid var(--line);display:flex;align-items:center;min-height:59px;padding:10px clamp(18px,4vw,54px);color:var(--muted);font-size:.85rem}
.workspace-toolbar nav{display:flex;align-items:center;gap:8px;min-width:0}
.workspace-toolbar button{min-height:30px;background:none;border-color:transparent;padding:3px 5px;color:var(--muted)}
.workspace-toolbar [aria-current=page]{color:var(--ink);font-weight:720;overflow-wrap:anywhere}
.workspace-view{margin:0 auto;width:100%;max-width:1440px;padding:clamp(22px,4vw,48px) clamp(18px,4vw,54px) 54px}
.workspace-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin-bottom:26px}
.workspace-heading p{margin-top:7px}
.workspace-heading .primary{white-space:nowrap;margin-top:3px}
.workspace-heading .primary span{font-size:1.16em;margin-right:3px}
.workspace-totals{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px;margin:0 0 25px}
.workspace-total{display:flex;flex-direction:column;min-width:0;padding:15px 16px;background:#fff;border:1px solid var(--line);border-radius:12px}
.workspace-total dt,.workspace-card-metric dt{font-size:.83rem;color:#425875;font-weight:660;overflow-wrap:anywhere}
.workspace-total dd,.workspace-card-metric dd{margin:0;overflow-wrap:anywhere}
.workspace-total .workspace-total-value{font-size:clamp(1.2rem,2.4vw,1.8rem);font-weight:750;letter-spacing:-.035em;line-height:1.25;margin:5px 0}
.workspace-total .workspace-total-note{font-size:.78rem;color:var(--muted);line-height:1.35;margin-top:auto}
.workspace-filter-bar,.workspace-indicator-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.workspace-filters{display:flex;gap:4px;flex-wrap:wrap}
.workspace-filters button{background:transparent;min-height:36px;border-color:transparent;padding:6px 10px;font-size:.87rem}
.workspace-filters button[aria-pressed=true]{background:var(--teal-bg);border-color:#bbddd5;color:#005a53}
.workspace-search{flex:0 1 270px;min-width:175px}
.workspace-search input{margin:0;background:#fff;font-size:.88rem}
.workspace-indicator-bar{margin:10px 0 12px}
.workspace-indicator-bar p{margin:0;font-size:.83rem}
.workspace-measure-controls{display:flex;align-items:center;gap:6px 9px;flex-wrap:wrap}
.workspace-measure-controls label{font-size:.78rem;color:var(--muted)}
.workspace-measure-controls select{width:auto;margin:0;padding:5px 6px;font-size:.8rem}
.workspace-sites{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.workspace-site-card{min-width:0;background:#fff;border:1px solid var(--line);border-radius:14px;padding:15px;box-shadow:0 3px 6px #16335106;display:flex;flex-direction:column;gap:13px}
.workspace-card-name{display:flex;align-items:center;gap:10px;min-height:43px;min-width:0}
.workspace-site-initials{display:grid;place-items:center;width:40px;height:40px;border-radius:10px;flex:none;background:#dceeed;color:#175451;font-weight:760;font-size:.86rem}
.workspace-card-name h2{margin:0;font-size:1.03rem;letter-spacing:-.01em;line-height:1.35;overflow-wrap:anywhere}
.workspace-card-name p{margin:2px 0 0;font-size:.77rem;line-height:1.35}
.workspace-site-state{display:inline-flex;align-items:center;gap:6px;color:#4f627d;font-weight:680}
.workspace-site-state::before{content:"";width:7px;height:7px;border-radius:50%;background:#73869e}
.workspace-site-state[data-state=live]{color:#075b50}
.workspace-site-state[data-state=live]::before{background:#09866c}
.workspace-site-state[data-state=draft]::before{background:#a67927}
.workspace-card-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0;padding:11px 0;border-block:1px solid var(--line)}
.workspace-card-metric dt{font-size:.74rem}
.workspace-card-metric dd{font-size:.93rem;font-weight:720;line-height:1.35;margin-top:3px}
.workspace-card-metric .metric-missing{font-size:.79rem;color:var(--muted);font-weight:550}
.workspace-card-attention{margin:0;font-size:.81rem;font-weight:680;color:#795013}
.workspace-card-actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-top:auto}
.workspace-card-actions button,.workspace-button,.workspace-card-menu summary{font-size:.79rem;padding:6px 9px;min-height:36px}
.workspace-button{display:inline-flex;align-items:center;justify-content:center;border:1px solid #c6d2e0;border-radius:9px;background:#fff;color:var(--ink);text-decoration:none;font-weight:650}
.workspace-card-menu{position:relative;margin-left:auto}
.workspace-card-menu summary{display:flex;align-items:center;justify-content:center;cursor:pointer;background:#f7f9fd;border:1px solid #d5deeb;border-radius:9px;color:#405572;font-weight:680}
.workspace-card-menu summary::-webkit-details-marker{display:none}
.workspace-card-menu[open] .workspace-menu-buttons{display:grid;z-index:6}
.workspace-menu-buttons{position:absolute;top:calc(100% + 6px);right:0;min-width:190px;padding:7px;background:#fff;border:1px solid var(--line);box-shadow:0 8px 26px #162b4626;border-radius:10px}
.workspace-menu-buttons button{text-align:left}
.workspace-status:empty{display:none}
.workspace-status{font-size:.85rem;color:var(--muted)}
.workspace-list{display:grid;gap:11px}
.workspace-list-row{background:#fff;border:1px solid var(--line);border-radius:13px;padding:15px 17px;display:flex;justify-content:space-between;gap:15px;align-items:center;flex-wrap:wrap}
.workspace-list-row h2{font-size:1.05rem;margin:0}
.workspace-list-row p{font-size:.84rem;margin:4px 0 0}
.workspace-list-actions{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.workspace-empty{border:1px dashed #b5c5d6;border-radius:14px;background:#f9fbfe;padding:22px;color:var(--muted);grid-column:1/-1}
.workspace-empty h2{color:var(--ink);font-size:1.06rem;margin-bottom:3px}
.workspace-empty p{margin:0}
.workspace-dialog{border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:17px;padding:26px;width:min(510px,calc(100vw - 28px));max-height:calc(100dvh - 26px);box-shadow:0 15px 55px #14244142}
.workspace-dialog::backdrop{background:#0d192d8f}
.workspace-dialog p{margin:0 0 15px}
.workspace-dialog-actions{display:flex;justify-content:flex-end;align-items:center;gap:8px;flex-wrap:wrap;margin-top:15px}
.workspace-dialog .workspace-exact-name{margin:3px 0;color:var(--ink);font-size:.89rem;font-weight:700;overflow-wrap:anywhere}
.workspace-dialog .workspace-dialog-error{color:#942238;margin:8px 0 0}
.workspace-dialog-error:empty{display:none}
.workspace-settings-grid{display:grid;gap:12px}
.workspace-settings-grid h2{font-size:1.12rem}
.workspace-settings-grid h3{margin-top:18px}
.workspace-maintenance-view #hub-maintenance>summary{display:none}
.workspace-settings-grid details{padding:14px;background:#f6f9fd;border-radius:10px;margin-top:12px}
.workspace-settings-grid summary{cursor:pointer;font-weight:670}
.workspace-site-header{display:flex;justify-content:space-between;align-items:flex-start;gap:12px 18px;flex-wrap:wrap;margin-bottom:20px}
.workspace-site-header h1{font-size:clamp(1.7rem,3.8vw,2.45rem)}
.workspace-site-controls{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.workspace-site-controls label{font-size:.79rem;color:var(--muted)}
.workspace-site-controls select{width:auto;margin:0}
.workspace-site-tools{margin:12px 0}
.workspace-site-tools summary{width:fit-content;color:var(--ink);cursor:pointer;font-weight:650}
.workspace-site-tools .workspace-site-controls{margin-top:8px}
.workspace-review{max-width:1040px;margin:24px auto}
.workspace-review iframe{width:100%;min-height:480px;border:1px solid var(--line);background:white}
.workspace-review .workspace-list-actions{margin-top:12px}
.version{padding:14px 0;border-top:1px solid var(--line)}
.version button,.workspace-review #decision button{margin:3px 7px 3px 0}
#login,#review{width:min(calc(100% - 32px),1040px)}
#login{max-width:440px}
#message{position:fixed;z-index:12;right:20px;bottom:18px;max-width:min(460px,calc(100vw - 40px));background:#182941;color:white;border:1px solid #506886;border-radius:11px;padding:11px 14px;white-space:pre-wrap;overflow-wrap:anywhere;box-shadow:0 6px 19px #12233830}
#message[data-kind=error]{background:#762331;border-color:#9c4a59}
#message:empty{display:none}
.workspace-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
:focus-visible{outline:3px solid #b46a14;outline-offset:3px}
@media(max-width:1220px){.workspace-sites{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:980px){.workspace-shell{grid-template-columns:180px minmax(0,1fr)}.workspace-totals{grid-template-columns:repeat(2,minmax(0,1fr))}.workspace-card-menu{margin-left:0}}
@media(max-width:700px){.workspace-shell{display:block}.workspace-sidebar{position:static;min-height:auto;padding:12px 15px 9px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:9px}.workspace-sidebar .workspace-brand{padding:0}.workspace-sidebar .workspace-mark{width:33px;height:33px}.workspace-nav{grid-row:2;grid-column:1/-1;display:flex;gap:4px;margin:0;overflow:auto;padding:2px 2px 5px}.workspace-nav button{white-space:nowrap;min-height:38px;font-size:.84rem;padding:6px 8px}.workspace-nav button[aria-current=page]{box-shadow:inset 0 -3px #62dabe}.workspace-sidebar-end{border:0;margin:0;padding:0}.workspace-logout{min-height:35px;font-size:.78rem;padding:5px;white-space:nowrap}.workspace-toolbar{min-height:44px;padding-block:6px}.workspace-heading{margin-bottom:17px}.workspace-view{padding-bottom:35px}.workspace-sites{gap:10px}}
@media(max-width:500px){.workspace-sites{grid-template-columns:minmax(0,1fr)}.workspace-heading{flex-wrap:wrap;gap:7px}.workspace-heading h1{font-size:1.9rem}.workspace-search{flex:1 1 100%;min-width:0}.workspace-filter-bar{gap:7px}.workspace-indicator-bar{align-items:flex-start}.workspace-measure-controls{display:grid;grid-template-columns:auto minmax(0,1fr);justify-items:start}.workspace-totals{gap:8px;margin-bottom:15px}.workspace-total{padding:11px}.workspace-total dt{font-size:.79rem}.workspace-card-menu{margin-left:auto}.workspace-dialog{padding:18px}}
@media(prefers-reduced-motion:no-preference){.workspace-nav button,.workspace-card-actions button,.workspace-button{transition:background .12s,border-color .12s,color .12s}}
`;

export const workspaceJs = String.raw`
const workspaceCount = new Intl.NumberFormat('fr-FR');
const workspaceMoney = new Intl.NumberFormat('fr-FR', {style:'currency', currency:'EUR'});
const workspaceDate = new Intl.DateTimeFormat('fr-FR', {dateStyle:'medium'});
const workspacePanels = new Map([...document.querySelectorAll('[data-workspace-panel]')].map(node => [node.dataset.workspacePanel,node]));
const workspaceNav = [...document.querySelectorAll('[data-workspace-nav]')];
const workspaceFilters = [...document.querySelectorAll('[data-site-filter]')];
const workspaceLabels = {sites:'Mes sites', actions:'À traiter', trash:'Corbeille', maintenance:'Maintenance', settings:'Paramètres'};
const workspaceSiteStates = {live:'En ligne', draft:'Brouillon', offline:'Hors ligne'};
let workspaceSites = [];
let workspaceMetrics = new Map();
let activeWorkspace = 'sites';
let activeSiteFilter = 'all';
let portfolioRead = 0;
let trashRead = 0;
let portfolioState = 'loading';
let portfolioQuery = '';
let workspaceTrashAvailable = false;
let selectedLifecycle = null;

function workspaceDateText(value) {
  return Number.isFinite(value) ? workspaceDate.format(value) : '';
}

function workspaceQuantity(count,singular,plural) {
  return workspaceCount.format(count) + ' ' + (count === 1 ? singular : plural);
}

function workspaceSiteState(site) {
  if (site.active) return 'live';
  return site.health === 'hors ligne' || site.health?.startsWith('retiré') ? 'offline' : 'draft';
}

function workspaceStatus(site) {
  const state = workspaceSiteState(site);
  const tag = el('span', workspaceSiteStates[state]);
  tag.className = 'workspace-site-state';
  tag.dataset.state = state;
  return tag;
}

function workspacePanel(name, {focus = true, updateUrl = true} = {}) {
  activeWorkspace = name;
  for (const [view, panel] of workspacePanels) panel.hidden = view !== name;
  for (const nav of workspaceNav) {
    if (nav.dataset.workspaceNav === (name === 'detail' ? 'sites' : name)) nav.setAttribute('aria-current','page');
    else nav.removeAttribute('aria-current');
  }
  $('workspace-toolbar').hidden = name === 'sites';
  $('workspace-breadcrumb').hidden = name === 'sites';
  $('workspace-context').textContent = name === 'detail' ? current?.name ?? '' : workspaceLabels[name];
  if (updateUrl) {
    const url = new URL(location.href);
    url.searchParams.delete('site');
    url.searchParams.delete('view');
    if (name === 'detail' && current) url.searchParams.set('site',current.id);
    else if (name !== 'sites') url.searchParams.set('view',name);
    if (url.href !== location.href) history.pushState(null,'',url);
  }
  if (focus) {
    window.scrollTo({top:0});
    workspacePanels.get(name).querySelector('h1').focus({preventScroll:true});
  }
}

async function openWorkspace(name, options) {
  if (!Object.hasOwn(workspaceLabels,name)) name = 'sites';
  if (current || !$('review').hidden) closeReview(false);
  current = null;
  detailRead++;
  workspacePanel(name,options);
  if (name === 'trash') await loadWorkspaceTrash();
  if (name === 'maintenance') {
    const section = $('hub-maintenance');
    if (section.open) await loadHubMaintenance();
    else section.open = true;
  }
  if (name === 'settings') await Promise.all([health(),growthStatus(),studioLink()]);
}

async function workspaceRoute({focus = true} = {}) {
  const query = new URLSearchParams(location.search);
  const id = query.get('site');
  if (id) return detail(id,{focus,updateUrl:false});
  await openWorkspace(query.get('view') ?? 'sites',{focus,updateUrl:false});
}

function markHubSelection() {
  $('detail-trash').hidden = !workspaceTrashAvailable || !current;
}

function workspaceTotal(label,value,note) {
  const box = el('div');
  box.className = 'workspace-total';
  const amount = el('dd',value);
  amount.className = 'workspace-total-value';
  const hint = el('dd',note);
  hint.className = 'workspace-total-note';
  box.append(el('dt',label),amount,hint);
  return box;
}

function workspaceAggregate(field) {
  const values = workspaceSites.map(site => workspaceMetrics.get(site.id)?.[field]).filter(Number.isFinite);
  return {count:values.length,total:values.reduce((sum,value) => sum + value,0)};
}

function showWorkspaceTotals() {
  const sites = workspaceSites.length;
  const live = workspaceSites.filter(site => site.active).length;
  const days = $('hub-days').value;
  const views = workspaceAggregate('views');
  const balance = workspaceAggregate('balance');
  const pending = workspaceAggregate('pendingChanges');
  const findings = workspaceAggregate('openActions');
  $('workspace-totals').replaceChildren(
    workspaceTotal('Sites en ligne',workspaceCount.format(live),workspaceQuantity(sites-live,'site à préparer ou hors ligne','sites à préparer ou hors ligne')),
    workspaceTotal('Pages vues · ' + days + ' j', views.count ? workspaceCount.format(views.total) : '—',
      views.count ? 'Relevés complets pour ' + workspaceQuantity(views.count,'site','sites') : 'En attente de relevés complets'),
    workspaceTotal('Solde enregistré · ' + days + ' j', balance.count ? workspaceMoney.format(balance.total/100) : '—',
      balance.count ? 'Après frais et coûts saisis · ' + workspaceQuantity(balance.count,'site','sites') : 'En attente d’opérations'),
    workspaceTotal('Propositions à examiner', pending.count ? workspaceCount.format(pending.total) : '—',
      findings.count ? workspaceQuantity(findings.total,'constat d’audit ouvert','constats d’audit ouverts') : 'Propositions et constats du Studio')
  );
  const active = workspaceSites.filter(site => {
    const data = workspaceMetrics.get(site.id);
    return data?.openActions > 0 || data?.pendingChanges > 0;
  }).length;
  $('workspace-action-count').hidden = active === 0;
  $('workspace-action-count').textContent = workspaceCount.format(active);
}

function workspaceEmpty(title, explanation) {
  const block = el('div');
  block.className = 'workspace-empty';
  block.append(el('h2', title),el('p',explanation));
  return block;
}

function workspaceCardMetric(label, value, missing) {
  const box = el('div');
  box.className = 'workspace-card-metric';
  const measure = el('dd',value ?? missing);
  if (value == null) measure.className = 'metric-missing';
  box.append(el('dt',label),measure);
  return box;
}

function workspaceSiteCard(site) {
  const data = workspaceMetrics.get(site.id);
  const pendingMeasure = portfolioState === 'loading' ? 'Chargement…' : !data ? 'Indisponible' : null;
  const card = el('article');
  card.className = 'workspace-site-card';
  const identity = el('div');
  identity.className = 'workspace-card-name';
  const initial = el('span',site.name.trim().split(/\s+/).slice(0,2).map(word => [...word][0] ?? '').join('').toLocaleUpperCase('fr-FR'));
  initial.className = 'workspace-site-initials';
  initial.setAttribute('aria-hidden','true');
  const caption = el('div');
  const state = el('p');
  state.append(workspaceStatus(site));
  caption.append(el('h2',site.name),state);
  identity.append(initial,caption);
  const metrics = el('dl');
  metrics.className = 'workspace-card-metrics';
  metrics.append(
    workspaceCardMetric('Pages vues',Number.isFinite(data?.views) ? workspaceCount.format(data.views) : null,
      pendingMeasure ?? 'Mesure en attente'),
    workspaceCardMetric('Solde enregistré',Number.isFinite(data?.balance) ? workspaceMoney.format(data.balance/100) : null,
      pendingMeasure ?? (data?.revenueConfigured ? 'Aucune opération' : 'Source à relier'))
  );
  const controls = el('div');
  controls.className = 'workspace-card-actions';
  const manage = button(controls,'Ouvrir',() => detail(site.id,{focus:true}),true);
  manage.setAttribute('aria-label','Ouvrir ' + site.name);
  if (site.active) {
    const visit = el('a','Voir le site');
    visit.className = 'workspace-button';
    visit.href = '/s/' + encodeURIComponent(site.id) + '/';
    visit.target = '_blank';
    visit.rel = 'noopener';
    visit.setAttribute('aria-label','Voir ' + site.name + ' dans un nouvel onglet');
    controls.append(visit);
  }
  if (workspaceTrashAvailable) {
    const menu = el('details');
    menu.className = 'workspace-card-menu';
    const summary = el('summary','Actions');
    summary.setAttribute('aria-label','Actions du site ' + site.name);
    const actions = el('div');
    actions.className = 'workspace-menu-buttons';
    button(actions,'Mettre à la corbeille',() => {
      menu.open = false;
      openLifecycle('trash',site);
    }).className = 'workspace-quiet-danger';
    menu.append(summary,actions);
    controls.append(menu);
  }
  card.append(identity,metrics);
  if (data?.pendingChanges > 0 || data?.openActions > 0) {
    const notes = [];
    if (data.pendingChanges > 0) notes.push(workspaceQuantity(data.pendingChanges,'proposition à examiner','propositions à examiner'));
    if (data.openActions > 0) notes.push(workspaceQuantity(data.openActions,'constat ouvert','constats ouverts'));
    const attention = el('p',notes.join(' · '));
    attention.className = 'workspace-card-attention';
    card.append(attention);
  }
  card.append(controls);
  return card;
}

function showWorkspaceSites() {
  const search = $('workspace-search').value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const visible = workspaceSites.filter(site => (activeSiteFilter === 'all' || workspaceSiteState(site) === activeSiteFilter) &&
    [site.name,site.id].some(value => value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(search)));
  $('workspace-result-count').textContent = workspaceCount.format(visible.length) + (visible.length === 1 ? ' site' : ' sites');
  const grid = $('sites');
  grid.replaceChildren(...visible.map(workspaceSiteCard));
  if (!visible.length) grid.append(workspaceEmpty(workspaceSites.length ? 'Aucun résultat' : 'Aucun site',
    workspaceSites.length ? 'Essaie un autre nom ou choisis Tous.' : 'Ajoute un site pour créer son dossier.'));
}

function showWorkspaceActions() {
  const list = $('workspace-actions-list');
  list.replaceChildren();
  const rows = workspaceSites.filter(site => {
    const data = workspaceMetrics.get(site.id);
    return data?.openActions > 0 || data?.pendingChanges > 0;
  }).sort((a,b) => (workspaceMetrics.get(b.id).pendingChanges ?? 0) - (workspaceMetrics.get(a.id).pendingChanges ?? 0));
  if (!rows.length) {
    const empty = portfolioState === 'loading' ? ['Chargement des dossiers','Les actions apparaîtront ici.']
      : portfolioState === 'error' ? ['Actions indisponibles','Reviens dans Mes sites pour actualiser les indicateurs.']
        : ['Tu es à jour','Les propositions et constats d’audit en attente apparaîtront ici.'];
    list.append(workspaceEmpty(...empty));
  }
  for (const site of rows) {
    const data = workspaceMetrics.get(site.id);
    const row = el('article');
    row.className = 'workspace-list-row';
    const body = el('div');
    body.append(el('h2',site.name),workspaceStatus(site));
    const actions = el('div');
    actions.className = 'workspace-list-actions';
    if (data.pendingChanges > 0) button(actions,'Mises en ligne (' + data.pendingChanges + ')',() => detail(site.id,{focus:true,tab:'changes'}),true);
    if (data.openActions > 0) button(actions,'Constats à relire (' + data.openActions + ')',() => detail(site.id,{focus:true,tab:'audits'}));
    row.append(body,actions);
    list.append(row);
  }
}

function renderHubPortfolio(sites, {limits,trashAvailable} = {}) {
  workspaceSites = sites;
  workspaceTrashAvailable = trashAvailable === true;
  const capacity = Number.isInteger(limits?.sites) ? ' sur ' + limits.sites : '';
  $('workspace-capacity').textContent = workspaceQuantity(sites.length,'dossier','dossiers') + capacity;
  markHubSelection();
  showWorkspaceTotals();
  showWorkspaceSites();
  showWorkspaceActions();
}

async function loadHubPortfolio() {
  const serial = ++portfolioRead;
  const query = new URLSearchParams({days:$('hub-days').value,audience:$('hub-portfolio-audience').value}).toString();
  if (query !== portfolioQuery) workspaceMetrics = new Map();
  portfolioQuery = query;
  portfolioState = 'loading';
  $('hub-portfolio-status').textContent = workspaceSites.length ? 'Chargement des indicateurs…' : '';
  showWorkspaceTotals();
  showWorkspaceSites();
  showWorkspaceActions();
  try {
    const data = await api('/api/hub?' + query);
    if (serial !== portfolioRead) return;
    workspaceMetrics = new Map((data.sites ?? []).map(site => [site.id,site]));
    portfolioState = 'ready';
    $('hub-portfolio-status').textContent = '';
  } catch (error) {
    if (serial !== portfolioRead) return;
    workspaceMetrics.clear();
    portfolioState = 'error';
    $('hub-portfolio-status').textContent = error.message;
  }
  showWorkspaceTotals();
  showWorkspaceSites();
  showWorkspaceActions();
}

async function loadWorkspaceTrash() {
  const serial = ++trashRead;
  const list = $('workspace-trash-list');
  list.replaceChildren();
  if (!workspaceTrashAvailable) {
    list.append(workspaceEmpty('Corbeille indisponible','La connexion au service de corbeille reste à vérifier.'));
    return;
  }
  $('workspace-trash-status').textContent = 'Chargement de la corbeille…';
  try {
    const data = await api('/api/sites/trash');
    if (serial !== trashRead) return;
    $('workspace-trash-status').textContent = '';
    if (!data.sites.length) list.append(workspaceEmpty('Corbeille vide','Les dossiers que tu y places apparaîtront ici.'));
    for (const site of data.sites) {
      const row = el('article');
      row.className = 'workspace-list-row';
      const heading = el('div');
      heading.append(el('h2',site.name),el('p','Retiré le ' + workspaceDateText(site.trashedAt) + ' · ' +
        site.revisionCount + (site.revisionCount === 1 ? ' version' : ' versions')));
      const actions = el('div');
      actions.className = 'workspace-list-actions';
      button(actions,'Restaurer',() => openLifecycle('restore',site),true);
      button(actions,'Exporter les pages',async() => download(await api('/api/backup?site=' + encodeURIComponent(site.id)),site.id + '-sauvegarde.json'));
      button(actions,'Supprimer définitivement',() => openLifecycle('delete',site)).className = 'workspace-quiet-danger';
      row.append(heading,actions);
      list.append(row);
    }
  } catch (error) {
    if (serial === trashRead) $('workspace-trash-status').textContent = error.message;
  }
}

const workspaceDecisions = {
  trash:{label:'Mettre à la corbeille',verb:'Mettre à la corbeille',done:'Site placé dans la corbeille.'},
  restore:{label:'Restaurer le dossier',verb:'Restaurer',done:'Dossier restauré, avec son contenu hors ligne.'},
  delete:{label:'Supprimer définitivement',verb:'Supprimer définitivement',done:'Dossier supprimé définitivement.'},
};

function openLifecycle(action,site) {
  const choice = workspaceDecisions[action];
  const context = {
    trash: site.active ? 'Le site sera retiré du Web. Ses versions et ses réglages seront conservés dans la corbeille.'
      : 'Ses versions et ses réglages seront conservés dans la corbeille.',
    restore:'Le dossier reviendra dans Mes sites avec ses versions et ses réglages. Il sera hors ligne.',
    delete:'Les pages, versions, audits et données du site seront effacés définitivement.',
  };
  selectedLifecycle = {action,id:site.id,name:site.name,generation:site.generation,instanceId:site.instanceId};
  $('workspace-lifecycle-title').textContent = choice.verb + ' « ' + site.name + ' »';
  $('workspace-lifecycle-context').textContent = context[action];
  $('workspace-lifecycle-verification').hidden = action !== 'delete';
  $('workspace-lifecycle-exact').textContent = site.name;
  $('workspace-lifecycle-name').value = '';
  $('workspace-lifecycle-name').required = action === 'delete';
  $('workspace-lifecycle-feedback').textContent = '';
  const confirm = $('workspace-lifecycle-confirm');
  confirm.textContent = choice.label;
  confirm.className = action === 'restore' ? 'primary' : 'workspace-danger';
  confirm.disabled = action === 'delete';
  $('workspace-lifecycle').showModal();
  $(action === 'delete' ? 'workspace-lifecycle-name' : 'workspace-lifecycle-cancel').focus();
}

async function submitLifecycle() {
  const choice = selectedLifecycle;
  if (!choice) return;
  const confirmName = $('workspace-lifecycle-name').value;
  if (choice.action === 'delete' && confirmName !== choice.name) return;
  const confirm = $('workspace-lifecycle-confirm');
  confirm.disabled = true;
  $('workspace-lifecycle-feedback').textContent = '';
  try {
    await api('/api/sites/' + choice.action,{site:choice.id,generation:choice.generation,instanceId:choice.instanceId,
      confirm:true,...(choice.action === 'delete' ? {confirmName} : {})});
  } catch (error) {
    $('workspace-lifecycle-feedback').textContent = error.message;
    confirm.disabled = false;
    return;
  }
  $('workspace-lifecycle').close();
  if (choice.action === 'trash') {
    await openWorkspace('sites');
    await list();
  } else if (choice.action === 'restore') {
    await list();
    await detail(choice.id,{focus:true});
  } else await loadWorkspaceTrash();
  msg(workspaceDecisions[choice.action].done);
}

workspaceNav.forEach(nav => { nav.onclick = () => task(() => openWorkspace(nav.dataset.workspaceNav)); });
workspaceFilters.forEach(filter => {
  filter.onclick = () => {
    activeSiteFilter = filter.dataset.siteFilter;
    workspaceFilters.forEach(item => item.setAttribute('aria-pressed',String(item === filter)));
    showWorkspaceSites();
  };
});
$('workspace-search').addEventListener('input',showWorkspaceSites);
$('hub-days').onchange = loadHubPortfolio;
$('hub-portfolio-audience').onchange = loadHubPortfolio;
$('hub-back').onclick = () => task(() => openWorkspace('sites'));
$('detail-trash').onclick = () => current && openLifecycle('trash',current);
$('open-site-creation').onclick = () => { $('site-creation').showModal(); $('name').focus(); };
$('cancel-site-creation').onclick = () => $('site-creation').close();
$('workspace-lifecycle-cancel').onclick = () => $('workspace-lifecycle').close();
$('workspace-lifecycle-name').addEventListener('input',() => {
  $('workspace-lifecycle-confirm').disabled = $('workspace-lifecycle-name').value !== selectedLifecycle?.name;
});
$('workspace-lifecycle-form').onsubmit = event => {
  event.preventDefault();
  task(submitLifecycle);
};
window.addEventListener('popstate',() => {
  if (auth && !guest) workspaceRoute().catch(error => msg(error.message,'error'));
});
`;
