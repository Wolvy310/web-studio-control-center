import {maintenanceHtml} from './approval-ui.js';
import {workspaceDialogs,workspaceJs,workspaceSidebar,workspaceStyles,workspaceViews} from './workspace-ui.js';

export const HTML = `
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Web Studio Control Center</title>
  <link rel="stylesheet" href="/app.css">
</head>
<body>
  <header id="entry-header" class="app-header">
    <div class="workspace-brand"><span class="workspace-mark" aria-hidden="true">W</span><div><strong>Web Studio</strong><small>Control Center</small></div></div>
  </header>
  <main>
    <section id="login" class="panel login">
      <h1>Ouvrir mon espace</h1>
      <p id="login-info">Saisis la clé privée de ton Control Center pour retrouver tes sites.</p>
      <label for="secret">Clé d’accès</label>
      <input id="secret" type="password" autocomplete="off" placeholder="Clé de 64 caractères">
      <button id="connect" class="primary">Ouvrir mon espace</button>
      <a href="/review">Je suis invité à donner un avis</a>
    </section>
    <section id="dashboard" class="workspace-shell" aria-label="Web Studio Control Center" hidden>
      ${workspaceSidebar}
      <div class="workspace-main">
        <div id="workspace-toolbar" class="workspace-toolbar" hidden>
          <nav aria-label="Fil d’Ariane">
            <span id="workspace-breadcrumb" hidden><button id="hub-back" type="button">Mes sites</button> <span aria-hidden="true">/</span></span>
            <span id="workspace-context" aria-current="page">Mes sites</span>
          </nav>
        </div>
        ${workspaceViews}
        <section id="detail" hidden class="workspace-view hub-detail" data-workspace-panel="detail" aria-labelledby="site-title">
          <div class="workspace-site-header">
            <div><h1 id="site-title" tabindex="-1"></h1><p id="site-info" class="workspace-subtitle"></p></div>
            <div class="workspace-site-controls">
              <a id="public-link" class="workspace-button" target="_blank" rel="noopener" hidden>Voir le site public</a>
              <button id="detail-trash" class="workspace-quiet-danger" type="button" hidden>Mettre à la corbeille</button>
            </div>
          </div>
          <div class="workspace-site-controls workspace-site-tools">
            <label for="hub-site-days">Période</label>
            <select id="hub-site-days"><option value="7">7 jours</option><option value="30" selected>30 jours</option><option value="90">90 jours</option></select>
            <button id="hub-site-refresh" type="button">Actualiser</button>
          </div>
        <!-- hub-panel -->
        <section id="hub-revenue" class="hub-pane" role="tabpanel" aria-labelledby="hub-tab-revenue" tabindex="0" hidden>
          <div class="hub-revenue-summary">
            <h3>Revenus sur la période</h3>
            <p id="hub-revenue-context" class="hub-note"></p>
            <dl id="hub-revenue-metrics" class="hub-metrics"></dl>
            <p id="hub-revenue-compare" class="hub-note"></p>
          </div>
          <!-- revenue-panel -->
        </section>
        <section id="hub-versions" class="hub-pane" role="tabpanel" aria-labelledby="hub-tab-versions" tabindex="0" hidden>
          <div class="hub-pane-heading"><div><h3>Versions et historique</h3><p class="hub-note">Contrôlez une archive HTML, examinez ses pages et gérez sa publication.</p></div><button id="unpublish" type="button" hidden>Retirer du Web</button></div>
          <div class="hub-versions-utilities">
            <label for="zip">Archive ZIP HTML créée par Web Studio Evolution</label>
            <input id="zip" type="file" accept=".zip">
            <p class="hub-note">1 à 8 pages HTML statiques et un fichier index.html dans chaque archive.</p>
            <button id="import" class="primary">Importer et contrôler</button>
          </div>
          <div id="versions"></div>
          <details class="hub-disclosure"><summary>Historique récent</summary><div id="events"></div></details>
          <details class="hub-disclosure">
            <summary>Retour arrière automatique</summary>
            <p id="rollback-policy"></p>
            <button id="auto-rollback">Autoriser le retour arrière automatique</button>
          </details>
        </section>
        </section>
        <section class="workspace-view workspace-maintenance-view" data-workspace-panel="maintenance" aria-labelledby="workspace-maintenance-title" hidden>
          <div class="workspace-heading"><div><h1 id="workspace-maintenance-title" tabindex="-1">Maintenance</h1><p>Audits et mises à jour du Control Center.</p></div></div>
          ${maintenanceHtml}
        </section>
        <section class="workspace-view" data-workspace-panel="settings" aria-labelledby="workspace-settings-title" hidden>
          <div class="workspace-heading"><div><h1 id="workspace-settings-title" tabindex="-1">Paramètres</h1><p>Connexion au Studio, sauvegardes et suivi technique.</p></div></div>
          <div class="workspace-settings-grid">
          <section class="panel" aria-labelledby="studio-link-title">
            <h2 id="studio-link-title">Connexion à Web Studio Evolution</h2>
            <p id="studio-link-status"></p>
            <button id="studio-link-create">Créer une clé de liaison</button>
            <button id="studio-link-revoke" hidden>Révoquer la liaison</button>
            <div id="studio-link-credential" hidden>
              <label for="studio-link-key">Clé à saisir dans ChatGPT</label>
              <input id="studio-link-key" type="password" readonly autocomplete="off">
              <button id="studio-link-copy">Copier la clé</button>
              <button id="studio-link-hide">Masquer la clé</button>
            </div>
          </section>
          <section class="panel" aria-labelledby="restore-title">
            <h2 id="restore-title">Sauvegardes</h2>
            <button id="backup" type="button">Exporter les sites actifs</button>
            <details>
              <summary>Récupérer un site depuis une sauvegarde</summary>
              <p>Les pages seront importées dans un nouveau dossier privé.</p>
              <label for="restore-file">Sauvegarde JSON</label><input id="restore-file" type="file" accept=".json,application/json">
              <label for="restore-choice">Site à récupérer</label><select id="restore-choice"></select>
              <button id="restore">Récupérer le site</button>
            </details>
          </section>
          <section class="panel" aria-labelledby="installation-title">
            <h2 id="installation-title">État du service</h2>
            <p id="installation-status">Vérification en cours…</p>
            <p id="cron-status"></p><p id="cost-status"></p><p id="growth-status"></p>
            <button id="refresh-health">Actualiser les contrôles</button>
          </section>
          </div>
        </section>
      </div>
    </section>
    <section id="review" class="panel workspace-review" aria-labelledby="review-title" hidden>
      <h2 id="review-title" tabindex="-1">Examiner une version</h2>
      <p id="review-info"></p>
      <label for="page">Page à examiner</label><select id="page"></select>
      <iframe id="preview" title="Aperçu isolé de la page" sandbox=""></iframe>
      <div id="audit"></div>
      <div id="studio-evidence" hidden></div>
      <div id="review-note">
        <label for="note">Avis motivé : rédaction, design, ergonomie, droits et réserves</label>
        <textarea id="note" maxlength="1000" rows="4"></textarea>
      </div>
      <div id="decision"></div>
      <button id="close-review">Fermer l’aperçu</button>
    </section>
    <div id="message" role="status" aria-live="polite"></div>
  </main>
  ${workspaceDialogs}
  <script type="module" src="/app.js"></script>
</body>
</html>
`;
export const CSS = workspaceStyles;
export const JS = String.raw`import {readZip} from '/zip.js';
const $=id=>document.getElementById(id);let auth='',current=null,autoRollback=false,reviewData=null,blobUrl=null,busy=false,detailRead=0;const guest=location.pathname==='/review';
function msg(text,kind='info') {
  const output = $('message');
  output.dataset.kind = kind;
  output.textContent = text;
}const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};
function button(parent,label,fn,primary=false){const b=el('button',label);if(primary)b.className='primary';b.onclick=()=>task(fn);parent.append(b);return b;}
async function api(path,data){const r=await fetch(path,{method:data===undefined?'GET':'POST',headers:{Authorization:'Bearer '+auth,...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data),cache:'no-store'});const x=await r.json();if(!r.ok)throw Error(x.error||'Opération impossible.');return x;}
async function task(fn){if(busy)return;busy=true;msg('');try{await fn();}catch(e){msg(e.message,'error');}finally{busy=false;}}
function download(o,name){const u=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
async function health(){const h=await api('/api/health');$('installation-status').textContent=h.ready?'Base et protections structurelles présentes.':'Installation incomplète : '+h.reason;$('cron-status').textContent='Surveillance programmée : '+h.cron.state+(h.cron.lastAt?' · '+new Date(h.cron.lastAt).toLocaleString('fr-FR')+' · '+h.cron.result:'');$('cost-status').textContent='Offre gratuite et déploiement public : non vérifiés automatiquement. Vérifiez votre compte Cloudflare.';}
async function growthStatus(){try{const x=await api('/api/revenue/maintenance');$('growth-status').textContent=x.last?'Moteur d’amélioration '+x.last.version+' · '+x.last.outcome+' · '+new Date(x.last.checked).toLocaleString('fr-FR'):'Moteur d’amélioration : premier contrôle programmé.';}catch{$('growth-status').textContent='Statut du moteur d’amélioration indisponible.';}}
$('refresh-health').onclick=()=>task(async()=>{await health();await growthStatus();});
async function list(){
  const result=await api('/api/sites');
  renderHubPortfolio(result.sites,result);
  await loadHubPortfolio();
}
function showVersions(info) {
  const target = $('versions');
  target.replaceChildren();
  if (!info.revisions.length) target.append(el('p','Importe une archive pour ajouter la première version.'));
  for (const version of info.revisions) {
    const row = el('article');
    row.className = 'version';
    const date = new Date(version.created).toLocaleString('fr-FR',{dateStyle:'medium',timeStyle:'short'});
    row.append(el('b',date + (version.id === current.active ? ' · En ligne' : '')),
      el('p',version.verdict === 'approve' ? 'Avis favorable' : version.verdict === 'reject' ? 'Avis défavorable' : 'En attente d’un avis'));
    if (version.note) row.append(el('p',version.note));
    button(row,'Aperçu et audit',async() => showReview(await api('/api/revision?id='+version.id),false));
    button(row,'Exporter les pages',async() => download(await api('/api/revision?id='+version.id),'site-'+version.id+'.json'));
    if (version.approvalManaged) button(row,'Examiner la mise en ligne',() => switchHubTab('changes',true));
    else if (!version.verdict) button(row,'Inviter un auditeur',async() => {
      const invite = await api('/api/invite',{id:version.id});
      msg('Invitation à transmettre en privé\n'+location.origin+'/review\nClé valable sept jours : '+invite.token);
    });
    if (!version.approvalManaged && version.verdict === 'approve' && version.id !== current.active) {
      button(row,'Publier cette version',async() => {
        if (!confirm('Rendre ces pages accessibles publiquement ?')) return;
        const id = current.id;
        await api('/api/publish',{id:version.id,generation:current.generation,confirm:true});
        await Promise.all([detail(id),list()]);
        msg('Version en ligne.');
      },true);
    }
    target.append(row);
  }
}

async function detail(id,{focus=false,tab,updateUrl=focus}={}) {
  const read = ++detailRead;
  const info = await api('/api/site?id='+encodeURIComponent(id));
  if (read !== detailRead) return;
  if (!info.site) throw Error('Site introuvable.');
  const switched = current?.id !== id;
  if (switched) closeReview(false);
  current = info.site;
  if (switched) prepareHubSite();
  autoRollback = info.autoRollback === true;
  $('site-title').textContent = current.name;
  const identity = $('site-info');
  identity.replaceChildren(workspaceStatus(current),document.createTextNode(' · '+info.revisions.length+(info.revisions.length === 1 ? ' version' : ' versions')));
  $('rollback-policy').textContent = autoRollback ? 'Le hub peut rétablir la dernière version publique et approuvée en cas de corruption.' : 'Un site dont les pages sont corrompues sera retiré du Web.';
  $('auto-rollback').textContent = autoRollback ? 'Désactiver le retour arrière automatique' : 'Autoriser le retour arrière automatique';
  $('public-link').hidden = !current.active;
  $('public-link').href = '/s/'+encodeURIComponent(current.id)+'/';
  $('unpublish').hidden = !current.active;
  $('events').replaceChildren(...info.events.map(event => el('p',new Date(event.created).toLocaleString('fr-FR')+' · '+event.kind+' · '+event.detail)));
  showVersions(info);
  markHubSelection();
  workspacePanel('detail',{focus,updateUrl});
  if (tab) switchHubTab(tab,true);
  const jobs = [loadRevenue(id,revenueSite!==id),loadHub(id)];
  if (tab !== 'changes' && !$('hub-changes').hidden) jobs.push(loadSiteChanges(id));
  await Promise.all(jobs);
}
function page(){if(blobUrl)URL.revokeObjectURL(blobUrl);const f=reviewData.files.find(f=>f.name===$('page').value);if(!f)return;if(!reviewData.audit.ok){$('preview').removeAttribute('src');return;}const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:; form-action \'none\'; base-uri \'none\'">';blobUrl=URL.createObjectURL(new Blob([csp+f.html],{type:'text/html'}));$('preview').src=blobUrl;}
function showStudioEvidence(report,external){const target=$('studio-evidence');target.replaceChildren();target.hidden=external;if(external)return;target.append(el('h3','Revue du Studio'));if(!report){target.append(el('p','Contrôle structurel disponible. La revue métier complète n’est pas jointe à cette version.'));return;}const labels={brief:'Brief',strategy:'Stratégie',design:'Design',writing:'Rédaction',experience:'Parcours',accessibility:'Accessibilité',engineering:'Développement',discoverability:'Référencement et performance',security:'Sécurité défensive',rights_cost:'Droits et coûts',operation:'Exploitation'};const checks=el('ul');for(const [id,label] of Object.entries(labels)){const result=report.checks?.[id];if(!result)continue;const item=el('li');const details=el('details');details.append(el('summary',label+' · '+(result.evidence?.length||0)+' preuve(s)'),el('p',result.finding));for(const evidence of result.evidence||[])details.append(el('p',evidence.ref+' · '+evidence.observation));item.append(details);checks.append(item);}target.append(checks);}
let reviewOrigin=null;
function showReview(x,external,{readonly=false}={}){readonly=readonly||(!external&&x.approvalManaged===true);reviewOrigin=document.activeElement;reviewData=x;showStudioEvidence(x.studioReview,external);$('review').hidden=false;if(!external)$('dashboard').hidden=true;$('review-info').textContent='Version '+(x.id||x.revision)+(x.audit.ok?' · Les liens ne sont pas navigables dans cet aperçu isolé.':' · Aperçu bloqué : corrigez les anomalies détectées.');$('page').replaceChildren(...x.files.map(f=>{const o=el('option',f.name);o.value=f.name;return o;}));$('audit').replaceChildren(el('h3',x.audit.ok?'Contrôle structurel réussi':'Anomalies bloquantes'),...x.audit.errors.map(e=>el('p',e)),...x.audit.warnings.map(e=>el('p',e)),el('p',x.audit.scope||'Contrôle d’intégrité limité.'));$('note').value='';$('review-note').hidden=readonly;$('decision').replaceChildren();if(!readonly&&external){if(x.audit.ok)button($('decision'),'Approuver',()=>submit('approve'),true);button($('decision'),'Demander une correction',()=>submit('reject'));}else if(!readonly&&x.audit.ok){button($('decision'),'Approuver en tant que propriétaire',async()=>{if(!confirm('Confirmez avoir examiné les pages et les droits de publication.'))return;await api('/api/owner-review',{id:x.id,note:$('note').value,confirm:true});closeReview(false);await detail(current.id);msg('Avis propriétaire enregistré.');},true);}page();$('review-title').focus();$('review').scrollIntoView({block:'start'});}
async function submit(verdict){await api('/api/review',{verdict,note:$('note').value});$('decision').replaceChildren();msg('Votre avis a été enregistré.');}
$('connect').onclick = () => task(async() => {
  auth = $('secret').value.trim();
  $('secret').value = '';
  if (!/^[a-f0-9]{64}$/.test(auth)) throw Error('Saisis une clé de 64 caractères hexadécimaux.');
  if (guest) {
    const review = await api('/api/review');
    $('login').hidden = true;
    showReview(review,true);
    return;
  }
  await api('/api/setup',{confirm:true});
  $('login').hidden = true;
  $('entry-header').hidden = true;
  $('dashboard').hidden = false;
  await list();
  try { await workspaceRoute(); }
  catch (error) {
    await openWorkspace('sites');
    msg(error.message,'error');
  }
});
$('secret').addEventListener('keydown',event => {
  if (event.key === 'Enter') $('connect').click();
});
$('site-creation-form').onsubmit = event => {
  event.preventDefault();
  task(async() => {
    const name = $('name').value.trim();
    if (!name) throw Error('Saisis un nom.');
    const prefix = name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30) || 'site';
    const id = prefix + '-' + crypto.randomUUID().slice(0,6);
    await api('/api/sites',{name,id});
    $('name').value = '';
    $('site-creation').close();
    await Promise.all([list(),detail(id,{focus:true,tab:'versions'})]);
  });
};
$('import').onclick=()=>task(async()=>{if(!current)throw Error('Sélectionnez un site.');const file=$('zip').files[0];if(!file||file.size>250000)throw Error('Choisissez un ZIP inférieur à 250 Ko.');const files=await readZip(await file.arrayBuffer());const x=await api('/api/import',{site:current.id,files});$('zip').value='';await Promise.all([detail(current.id),list()]);msg(x.audit.ok?'Version importée. Examinez-la avant publication.':'Version importée avec anomalies bloquantes.');});
let backupData=null;
$('restore-file').onchange=()=>task(async()=>{backupData=null;$('restore-choice').replaceChildren();const f=$('restore-file').files[0];if(!f||f.size>12000000)throw Error('Sauvegarde absente ou trop volumineuse.');const b=JSON.parse(await f.text());if(b.format!=='wsc-backup-1'||!Array.isArray(b.sites)||!Array.isArray(b.revisions))throw Error('Sauvegarde non reconnue.');backupData=b;for(const s of b.sites){const o=el('option',s.name);o.value=s.id;$('restore-choice').append(o);}});
$('restore').onclick=()=>task(async()=>{if(!backupData)throw Error('Choisissez une sauvegarde.');const s=backupData.sites.find(s=>s.id===$('restore-choice').value);if(!s)throw Error('Choisissez un site.');if(!confirm('Récupérer ce site dans un nouveau dossier privé, sans réutiliser les anciens avis ?'))return;const id=s.id.slice(0,30)+'-'+crypto.randomUUID().slice(0,6);await api('/api/restore',{format:'wsc-restore-site-1',site:{id,name:s.name},revisions:backupData.revisions.filter(r=>r.site===s.id).map(r=>({body:r.body,hash:r.hash}))});await list();await detail(id,{focus:true});msg('Site restauré en brouillon.');});
$('backup').onclick=()=>task(async()=>download(await api('/api/backup'),'web-studio-sauvegarde.json'));
$('auto-rollback').onclick=()=>task(async()=>{if(!current)return;if(!confirm(autoRollback?'Désactiver le retour arrière automatique ?':'Autoriser la restauration automatique de la version immédiatement précédente et approuvée en cas de corruption ?'))return;await api('/api/policy',{site:current.id,autoRollback:!autoRollback,confirm:true});await detail(current.id);msg('Préférence enregistrée.');});
$('unpublish').onclick=()=>task(async()=>{if(confirm('Retirer les pages publiques ?')){await api('/api/unpublish',{site:current.id,generation:current.generation,confirm:true});await detail(current.id);await list();msg('Site retiré.');}});
function closeReview(returnFocus=true){
  const wasOpen = !$('review').hidden;
  $('review').hidden=true;
  if (wasOpen && !guest) $('dashboard').hidden=false;
  $('preview').removeAttribute('src');
  if(blobUrl)URL.revokeObjectURL(blobUrl);
  blobUrl=null;
  reviewData=null;
  if(!returnFocus)return;
  if(guest){$('login').hidden=false;$('secret').focus();}
  else if(reviewOrigin?.isConnected)reviewOrigin.focus();
  else $('site-title').focus();
}
$('page').onchange=page;$('close-review').onclick=()=>closeReview();$('logout').onclick=()=>location.reload();if(guest){$('login-info').textContent='Saisissez la clé temporaire transmise par le propriétaire.';$('connect').textContent='Examiner le site';}

function clearStudioKey() {
  $('studio-link-key').value = '';
  $('studio-link-credential').hidden = true;
}
async function studioLink() {
  try {
    const status = await api('/api/studio-link');
    $('studio-link-status').textContent = status.connectedKey ? 'Clé de liaison active.' : 'Aucune clé de liaison active.';
    $('studio-link-create').textContent = status.connectedKey ? 'Renouveler la clé de liaison' : 'Créer une clé de liaison';
    $('studio-link-revoke').hidden = !status.connectedKey;
  } catch (error) {
    $('studio-link-status').textContent = error.message;
  }
}
$('studio-link-create').onclick = () => task(async () => {
  if (!$('studio-link-revoke').hidden && !confirm('Remplacer la clé de liaison actuelle ?')) return;
  clearStudioKey();
  const result = await api('/api/studio-link', {action:'rotate', confirm:true});
  $('studio-link-key').value = result.key;
  $('studio-link-credential').hidden = false;
  await studioLink();
});
$('studio-link-revoke').onclick = () => task(async () => {
  if (!confirm('Révoquer la clé et déconnecter le plugin ?')) return;
  await api('/api/studio-link', {action:'revoke', confirm:true});
  clearStudioKey();
  await studioLink();
});
$('studio-link-copy').onclick = () => task(async () => {
  const key = $('studio-link-key').value;
  if (!key) return;
  await navigator.clipboard.writeText(key);
  msg('Clé copiée. Colle-la dans la page d’autorisation ouverte par ChatGPT.');
});
$('studio-link-hide').onclick = clearStudioKey;
` + workspaceJs;
export const ZIP="// Restricted ZIP reader: central directory, CRC32, bounded streaming inflation.\nexport async function readZip(buf){\n const a=new Uint8Array(buf),v=new DataView(buf); if(a.length<22||a.length>250000)throw Error('ZIP trop volumineux ou invalide.');\n const u=(p)=>v.getUint16(p,true),d=(p)=>v.getUint32(p,true);let e=-1;for(let p=a.length-22;p>=Math.max(0,a.length-65557);p--)if(d(p)===0x06054b50&&p+22+u(p+20)===a.length){e=p;break;}if(e<0||u(e+4)||u(e+6)||u(e+8)!==u(e+10))throw Error('ZIP non pris en charge.');\n const n=u(e+10),off=d(e+16),size=d(e+12);if(n<1||n>8||off+size!==e)throw Error('1 à 8 fichiers HTML attendus.');\n let p=off,total=0;const files=[],seen=new Set();const decoder=new TextDecoder('utf-8',{fatal:true});\n const crc=(b)=>{let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};\n for(let k=0;k<n;k++){\n if(p+46>e||d(p)!==0x02014b50)throw Error('Répertoire ZIP invalide.');const flag=u(p+8),method=u(p+10),check=d(p+16),compressed=d(p+20),plain=d(p+24),nl=u(p+28),xl=u(p+30),cl=u(p+32),pos=d(p+42),end=p+46+nl+xl+cl;\n if(end>e||u(p+34)||flag&~(0x800|0x8|0x6)||![0,8].includes(method)||((d(p+38)>>>16)&0xf000)===0xa000)throw Error('ZIP non pris en charge.');\n const name=decoder.decode(a.slice(p+46,p+46+nl));if(!/^[a-z0-9][a-z0-9_-]{0,60}\\.html$/.test(name)||seen.has(name))throw Error('Seules les pages HTML à la racine sont acceptées.');seen.add(name);total+=plain;if(total>180000)throw Error('Décompression limitée à 180 Ko.');\n if(pos+30>off||d(pos)!==0x04034b50||u(pos+6)!==flag||u(pos+8)!==method)throw Error('En-tête ZIP invalide.');const start=pos+30+u(pos+26)+u(pos+28);if(start+compressed>off||decoder.decode(a.slice(pos+30,pos+30+u(pos+26)))!==name)throw Error('Fichier ZIP incohérent.');\n let bytes=a.slice(start,start+compressed);if(method===8){const r=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],len=0;while(true){const {done,value}=await r.read();if(done)break;len+=value.length;if(len>plain){await r.cancel();throw Error('Décompression incohérente.');}parts.push(value);}bytes=new Uint8Array(len);let j=0;for(const part of parts){bytes.set(part,j);j+=part.length;}}\n if(bytes.length!==plain||crc(bytes)!==check)throw Error('Fichier ZIP corrompu.');files.push({name,html:decoder.decode(bytes)});p=end;\n }\n if(p!==e)throw Error('Répertoire ZIP incohérent.');return files;\n}\n";
