import {maintenanceHtml} from './approval-ui.js';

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
  <header class="app-header">
    <span class="mark" aria-hidden="true">W</span>
    <div class="app-brand"><b>WEB STUDIO</b><small>CONTROL CENTER</small></div>
    <button id="logout" hidden>Se déconnecter</button>
  </header>
  <main>
    <section id="login" class="panel login">
      <h1>Ouvrir mon espace</h1>
      <p id="login-info">Entrez la clé privée définie lors de l’installation. Elle reste en mémoire pendant la session.</p>
      <label for="secret">Clé d’accès</label>
      <input id="secret" type="password" autocomplete="off" placeholder="Clé de 64 caractères">
      <button id="connect" class="primary">Ouvrir mon espace</button>
      <a href="/review">Je suis invité à donner un avis</a>
    </section>
    <section id="dashboard" hidden>
      <div class="hero">
        <div><h1>Mes sites</h1><p>Audience, contenus, revenus et actions de chaque site.</p></div>
        <div class="hub-actions">
          <button id="open-site-creation" class="primary" type="button">Ajouter un site</button>
          <button id="backup" type="button">Exporter une sauvegarde</button>
        </div>
      </div>
      <details class="panel hub-settings" id="site-creation">
        <summary>Créer un dossier de site</summary>
        <div class="hub-settings-area">
          <section aria-label="Nouveau site">
            <label for="name">Nom du site</label>
            <input id="name" maxlength="80" placeholder="Mon nouveau site">
            <button id="create" class="primary">Créer le dossier</button>
          </section>
        </div>
      </details>
      <section aria-labelledby="portfolio-title">
        <div class="hub-portfolio-bar">
          <div><h2 id="portfolio-title" tabindex="-1">Portefeuille</h2><p>Les cartes comparent les sites sur la période choisie, selon la source de revenus propre à chacun.</p></div>
          <div class="hub-actions">
            <div class="hub-field"><label for="hub-portfolio-audience">Source d’audience</label>
              <select id="hub-portfolio-audience"><option value="native">Mesure du Control Center</option><option value="import">Relevés importés</option></select>
            </div>
            <div class="hub-field"><label for="hub-days">Période (UTC)</label>
              <select id="hub-days"><option value="7">7 derniers jours complets</option><option value="30" selected>30 derniers jours complets</option><option value="90">90 derniers jours complets</option></select>
            </div>
          </div>
        </div>
        <p id="hub-portfolio-status" class="hub-feedback" role="status"></p>
        <div id="sites" class="grid"></div>
      </section>
      <section id="detail" hidden class="panel hub-detail" aria-labelledby="site-title">
        <div class="hub-site-head">
          <div><button id="hub-back" class="hub-text-button" type="button">← Portefeuille</button><h2 id="site-title" tabindex="-1"></h2><p id="site-info" class="hub-note"></p></div>
          <div class="hub-actions">
            <div class="hub-field"><label for="hub-site-days">Période du site (UTC)</label>
              <select id="hub-site-days"><option value="7">7 jours complets</option><option value="30" selected>30 jours complets</option><option value="90">90 jours complets</option></select>
            </div>
            <button id="hub-site-refresh" type="button">Actualiser</button>
            <a id="public-link" target="_blank" rel="noopener" hidden>Voir le site public</a>
          </div>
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
      ${maintenanceHtml}
      <details class="panel hub-settings">
        <summary>Réglages de l’espace</summary>
        <div class="hub-settings-area">
          <section aria-labelledby="installation-title">
            <h3 id="installation-title">État de l’installation</h3>
            <p id="installation-status">Vérification en cours…</p>
            <p id="cron-status"></p><p id="cost-status"></p><p id="growth-status"></p>
            <button id="refresh-health">Actualiser les contrôles</button>
          </section>
          <section aria-labelledby="studio-link-title">
            <h3 id="studio-link-title">Liaison Web Studio Evolution</h3>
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
          <section aria-labelledby="restore-title">
            <h3 id="restore-title">Récupérer une sauvegarde</h3>
            <p>Les pages sont récupérées dans un nouveau dossier privé, en brouillons.</p>
            <label for="restore-file">Sauvegarde JSON</label><input id="restore-file" type="file" accept=".json,application/json">
            <label for="restore-choice">Site à récupérer</label><select id="restore-choice"></select>
            <button id="restore">Récupérer le site</button>
          </section>
        </div>
      </details>
    </section>
    <section id="review" class="panel" aria-labelledby="review-title" hidden>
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
  <script type="module" src="/app.js"></script>
</body>
</html>
`;
export const CSS=":root{color-scheme:light;--ink:#172b43;--muted:#53677b;--green:#066b58;--line:#dce4e8}*{box-sizing:border-box}body{margin:0;background:#f3f6f7;color:var(--ink);font:16px/1.5 system-ui,sans-serif}header{display:flex;align-items:center;gap:12px;padding:18px max(5%,20px);background:#172b43;color:white}header small{display:block;font-size:10px;letter-spacing:.18em;color:#d0e7e2}.mark{background:#d7efe5;color:#172b43;border-radius:10px;padding:9px 14px;font-weight:800;font-size:25px}header button{margin-left:auto}main{max-width:1120px;margin:32px auto;padding:0 20px;display:grid;gap:20px}h1{font-size:clamp(28px,5vw,43px);line-height:1.13;margin:8px 0}h2{font-size:22px;margin:0 0 12px}h3{margin:24px 0 10px}.eyebrow{font-size:12px;letter-spacing:.14em;color:var(--green);font-weight:750;margin:0}.panel{background:white;border:1px solid var(--line);border-radius:16px;padding:24px;margin:16px 0}.login{max-width:520px;margin:5vh auto;display:grid;gap:14px}.hero{display:flex;justify-content:space-between;align-items:center;gap:16px}.notice{background:#e8f1ee;border:1px solid #cfe0d8;border-radius:12px;padding:14px;font-size:14px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}button,input,textarea,select{font:inherit}button{background:white;border:1px solid #9aadb8;padding:10px 16px;border-radius:8px;color:var(--ink);font-weight:650;cursor:pointer;margin:4px}button.primary{background:var(--green);color:white;border-color:var(--green)}button:disabled{opacity:.5;cursor:default}input,textarea,select{width:100%;border:1px solid #9aadb8;border-radius:8px;padding:11px;background:white;color:var(--ink);margin:5px 0 10px}label{display:block;font-weight:650}a{color:var(--green);font-weight:650}p{margin:8px 0;color:var(--muted)}.version{padding:14px 0;border-top:1px solid var(--line)}.meta{font-size:13px;color:var(--muted);overflow-wrap:anywhere}iframe{width:100%;min-height:450px;border:1px solid var(--line);background:white}#message{position:sticky;bottom:8px;background:#172b43;color:white;border-radius:9px;padding:12px;white-space:pre-wrap;overflow-wrap:anywhere}#message:empty{display:none}footer{text-align:center;padding:24px;font-size:12px;color:var(--muted)}[hidden]{display:none!important}:focus-visible{outline:3px solid #d48222;outline-offset:3px}@media(max-width:600px){.hero{align-items:flex-start;flex-direction:column}.panel{padding:16px}}\n";
export const JS="import {readZip} from '/zip.js';\nconst $=id=>document.getElementById(id);let auth='',current=null,autoRollback=false,reviewData=null,blobUrl=null,busy=false;const guest=location.pathname==='/review';\nconst msg=x=>{$('message').textContent=x;};const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;return n;};\nfunction button(parent,label,fn,primary=false){const b=el('button',label);if(primary)b.className='primary';b.onclick=()=>task(fn);parent.append(b);return b;}\nasync function api(path,data){const r=await fetch(path,{method:data===undefined?'GET':'POST',headers:{Authorization:'Bearer '+auth,...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data),cache:'no-store'});const x=await r.json();if(!r.ok)throw Error(x.error||'Opération impossible.');return x;}\nasync function task(fn){if(busy)return;busy=true;msg('');try{await fn();}catch(e){msg(e.message);}finally{busy=false;}}\nfunction download(o,name){const u=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'}));const a=el('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}\nasync function health(){const h=await api('/api/health');$('installation-status').textContent=h.ready?'Base et protections structurelles présentes.':'Installation incomplète : '+h.reason;$('cron-status').textContent='Surveillance programmée : '+h.cron.state+(h.cron.lastAt?' · '+new Date(h.cron.lastAt).toLocaleString('fr-FR')+' · '+h.cron.result:'');$('cost-status').textContent='Offre gratuite et déploiement public : non vérifiés automatiquement. Vérifiez votre compte Cloudflare.';}\nasync function growthStatus(){try{const x=await api('/api/revenue/maintenance');$('growth-status').textContent=x.last?'Moteur d’amélioration '+x.last.version+' · '+x.last.outcome+' · '+new Date(x.last.checked).toLocaleString('fr-FR'):'Moteur d’amélioration : premier contrôle programmé.';}catch{$('growth-status').textContent='Statut du moteur d’amélioration indisponible.';}}\n$('refresh-health').onclick=()=>task(async()=>{await health();await growthStatus();});\nasync function list(){\n  const result=await api('/api/sites');\n  renderHubPortfolio(result.sites);\n  await loadHubPortfolio();\n}\nasync function detail(id,{focus=false}={}){const x=await api('/api/site?id='+encodeURIComponent(id));\nif(!x.site)throw Error('Site introuvable.');\nconst switched=current?.id!==id;\nif(switched){closeReview(false);prepareHubSite();}\ncurrent=x.site;markHubSelection();\nautoRollback=x.autoRollback===true;$('rollback-policy').textContent=autoRollback?'Autorisé : uniquement la version précédente, approuvée et encore intacte.':'Désactivé : une version corrompue est retirée, sans remise en ligne automatique.';$('auto-rollback').textContent=autoRollback?'Désactiver le retour arrière automatique':'Autoriser le retour arrière automatique';$('detail').hidden=false;$('site-title').textContent=current.name;$('site-info').textContent=`Génération ${current.generation} · ${current.health}`;$('public-link').hidden=!current.active;$('public-link').href='/s/'+current.id+'/';$('unpublish').hidden=!current.active;$('versions').replaceChildren();$('events').replaceChildren();for(const ev of x.events){$('events').append(el('p',new Date(ev.created).toLocaleString('fr-FR')+' · '+ev.kind+' · '+ev.detail));}\nfor(const v of x.revisions){const r=el('div');r.className='version';r.append(el('b',new Date(v.created).toLocaleString('fr-FR')+(v.id===current.active?' · En ligne':'')),el('p',v.verdict?(v.verdict==='approve'?'Avis favorable':'Avis défavorable')+' · '+v.actor:'Avis humain requis'));if(v.note)r.append(el('p',v.note));button(r,'Aperçu et audit',async()=>showReview(await api('/api/revision?id='+v.id),false));button(r,'Exporter les pages',async()=>download(await api('/api/revision?id='+v.id),'site-'+v.id+'.json'));if(v.approvalManaged){button(r,'Examiner la proposition de mise en ligne',()=>switchHubTab('changes',true));}else if(!v.verdict){button(r,'Inviter un auditeur',async()=>{const x=await api('/api/invite',{id:v.id});msg('Transmettre en privé : '+location.origin+'/review\\nClé temporaire : '+x.token+'\\nValable 7 jours. Une nouvelle invitation remplace la précédente.');});}if(!v.approvalManaged&&v.verdict==='approve'&&v.id!==current.active)button(r,'Publier cette version',async()=>{if(!confirm('Rendre ces pages accessibles publiquement ?'))return;await api('/api/publish',{id:v.id,generation:current.generation,confirm:true});await detail(id);await list();msg('Version activée. Utilisez le lien Voir le site public.');},true);$('versions').append(r);}await loadRevenue(id,revenueSite!==id);\nawait loadHub(id);\nif(!$('hub-changes').hidden)await loadSiteChanges(id);\nif(focus){\n  const url=new URL(location.href);\n  url.searchParams.set('site', id);\n  history.replaceState(null,'',url);\n  $('site-title').focus();\n  $('detail').scrollIntoView({block:'start'});\n}}\nfunction page(){if(blobUrl)URL.revokeObjectURL(blobUrl);const f=reviewData.files.find(f=>f.name===$('page').value);if(!f)return;if(!reviewData.audit.ok){$('preview').removeAttribute('src');return;}const csp='<meta http-equiv=\"Content-Security-Policy\" content=\"default-src \\'none\\'; style-src \\'unsafe-inline\\'; img-src data:; form-action \\'none\\'; base-uri \\'none\\'\">';blobUrl=URL.createObjectURL(new Blob([csp+f.html],{type:'text/html'}));$('preview').src=blobUrl;}\nfunction showStudioEvidence(report,external){const target=$('studio-evidence');target.replaceChildren();target.hidden=external;if(external)return;target.append(el('h3','Revue du Studio'));if(!report){target.append(el('p','Contrôle structurel disponible. La revue métier complète n’est pas jointe à cette version.'));return;}const labels={brief:'Brief',strategy:'Stratégie',design:'Design',writing:'Rédaction',experience:'Parcours',accessibility:'Accessibilité',engineering:'Développement',discoverability:'Référencement et performance',security:'Sécurité défensive',rights_cost:'Droits et coûts',operation:'Exploitation'};const checks=el('ul');for(const [id,label] of Object.entries(labels)){const result=report.checks?.[id];if(!result)continue;const item=el('li');const details=el('details');details.append(el('summary',label+' · '+(result.evidence?.length||0)+' preuve(s)'),el('p',result.finding));for(const evidence of result.evidence||[])details.append(el('p',evidence.ref+' · '+evidence.observation));item.append(details);checks.append(item);}target.append(checks);}\nlet reviewOrigin=null;\nfunction showReview(x,external,{readonly=false}={}){readonly=readonly||(!external&&x.approvalManaged===true);reviewOrigin=document.activeElement;reviewData=x;showStudioEvidence(x.studioReview,external);$('review').hidden=false;$('review-info').textContent='Version '+(x.id||x.revision)+(x.audit.ok?' · Les liens ne sont pas navigables dans cet aperçu isolé.':' · Aperçu bloqué : corrigez les anomalies détectées.');$('page').replaceChildren(...x.files.map(f=>{const o=el('option',f.name);o.value=f.name;return o;}));$('audit').replaceChildren(el('h3',x.audit.ok?'Contrôle structurel réussi':'Anomalies bloquantes'),...x.audit.errors.map(e=>el('p',e)),...x.audit.warnings.map(e=>el('p',e)),el('p',x.audit.scope||'Contrôle d’intégrité limité.'));$('note').value='';$('review-note').hidden=readonly;$('decision').replaceChildren();if(!readonly&&external){if(x.audit.ok)button($('decision'),'Approuver',()=>submit('approve'),true);button($('decision'),'Demander une correction',()=>submit('reject'));}else if(!readonly&&x.audit.ok){button($('decision'),'Approuver en tant que propriétaire',async()=>{if(!confirm('Confirmez avoir examiné les pages et les droits de publication.'))return;await api('/api/owner-review',{id:x.id,note:$('note').value,confirm:true});$('review').hidden=true;await detail(current.id);msg('Avis propriétaire enregistré.');},true);}page();$('review-title').focus();$('review').scrollIntoView({block:'start'});}\nasync function submit(verdict){await api('/api/review',{verdict,note:$('note').value});$('decision').replaceChildren();msg('Votre avis a été enregistré.');}\n$('connect').onclick=()=>task(async()=>{auth=$('secret').value.trim();$('secret').value='';if(!/^[a-f0-9]{64}$/.test(auth))throw Error('Clé de 64 caractères hexadécimaux requise.');if(guest){const x=await api('/api/review');$('login').hidden=true;showReview(x,true);}else{await api('/api/setup',{confirm:true});await health();await growthStatus();await list();await studioLink();$('login').hidden=true;$('dashboard').hidden=false;const requested=new URLSearchParams(location.search).get('site');if(requested)await detail(requested,{focus:true});}$('logout').hidden=false;});\n$('create').onclick=()=>task(async()=>{const name=$('name').value.trim();if(!name)throw Error('Saisissez un nom.');const id=(name.normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,30)||'site')+'-'+crypto.randomUUID().slice(0,6);await api('/api/sites',{name,id});$('name').value='';$('site-creation').open=false;await list();await detail(id,{focus:true});});\n$('import').onclick=()=>task(async()=>{if(!current)throw Error('Sélectionnez un site.');const file=$('zip').files[0];if(!file||file.size>250000)throw Error('Choisissez un ZIP inférieur à 250 Ko.');const files=await readZip(await file.arrayBuffer());const x=await api('/api/import',{site:current.id,files});$('zip').value='';await detail(current.id);msg(x.audit.ok?'Version importée. Examinez-la avant publication.':'Version importée avec anomalies bloquantes.');});\nlet backupData=null;\n$('restore-file').onchange=()=>task(async()=>{backupData=null;$('restore-choice').replaceChildren();const f=$('restore-file').files[0];if(!f||f.size>12000000)throw Error('Sauvegarde absente ou trop volumineuse.');const b=JSON.parse(await f.text());if(b.format!=='wsc-backup-1'||!Array.isArray(b.sites)||!Array.isArray(b.revisions))throw Error('Sauvegarde non reconnue.');backupData=b;for(const s of b.sites){const o=el('option',s.name);o.value=s.id;$('restore-choice').append(o);}});\n$('restore').onclick=()=>task(async()=>{if(!backupData)throw Error('Choisissez une sauvegarde.');const s=backupData.sites.find(s=>s.id===$('restore-choice').value);if(!s)throw Error('Choisissez un site.');if(!confirm('Récupérer ce site dans un nouveau dossier privé, sans réutiliser les anciens avis ?'))return;const id=s.id.slice(0,30)+'-'+crypto.randomUUID().slice(0,6);await api('/api/restore',{format:'wsc-restore-site-1',site:{id,name:s.name},revisions:backupData.revisions.filter(r=>r.site===s.id).map(r=>({body:r.body,hash:r.hash}))});await list();await detail(id,{focus:true});msg('Site restauré en brouillon.');});\n$('backup').onclick=()=>task(async()=>download(await api('/api/backup'),'web-studio-sauvegarde.json'));\n$('auto-rollback').onclick=()=>task(async()=>{if(!current)return;if(!confirm(autoRollback?'Désactiver le retour arrière automatique ?':'Autoriser la restauration automatique de la version immédiatement précédente et approuvée en cas de corruption ?'))return;await api('/api/policy',{site:current.id,autoRollback:!autoRollback,confirm:true});await detail(current.id);msg('Préférence enregistrée.');});\n$('unpublish').onclick=()=>task(async()=>{if(confirm('Retirer les pages publiques ?')){await api('/api/unpublish',{site:current.id,generation:current.generation,confirm:true});await detail(current.id);await list();msg('Site retiré.');}});\nfunction closeReview(returnFocus=true){\n  $('review').hidden=true;\n  $('preview').removeAttribute('src');\n  if(blobUrl)URL.revokeObjectURL(blobUrl);\n  blobUrl=null;\n  reviewData=null;\n  if(!returnFocus)return;\n  if(guest){$('login').hidden=false;$('secret').focus();}\n  else if(reviewOrigin?.isConnected)reviewOrigin.focus();\n  else $('site-title').focus();\n}\n$('page').onchange=page;$('close-review').onclick=()=>closeReview();$('logout').onclick=()=>location.reload();if(guest){$('login-info').textContent='Saisissez la clé temporaire transmise par le propriétaire.';$('connect').textContent='Examiner le site';}\n\nfunction clearStudioKey() {\n  $('studio-link-key').value = '';\n  $('studio-link-credential').hidden = true;\n}\nasync function studioLink() {\n  try {\n    const status = await api('/api/studio-link');\n    $('studio-link-status').textContent = status.connectedKey ? 'Clé de liaison active.' : 'Aucune clé de liaison active.';\n    $('studio-link-create').textContent = status.connectedKey ? 'Renouveler la clé de liaison' : 'Créer une clé de liaison';\n    $('studio-link-revoke').hidden = !status.connectedKey;\n  } catch (error) {\n    $('studio-link-status').textContent = error.message;\n  }\n}\n$('studio-link-create').onclick = () => task(async () => {\n  if (!$('studio-link-revoke').hidden && !confirm('Remplacer la clé de liaison actuelle ?')) return;\n  clearStudioKey();\n  const result = await api('/api/studio-link', {action:'rotate', confirm:true});\n  $('studio-link-key').value = result.key;\n  $('studio-link-credential').hidden = false;\n  await studioLink();\n});\n$('studio-link-revoke').onclick = () => task(async () => {\n  if (!confirm('Révoquer la clé et déconnecter le plugin ?')) return;\n  await api('/api/studio-link', {action:'revoke', confirm:true});\n  clearStudioKey();\n  await studioLink();\n});\n$('studio-link-copy').onclick = () => task(async () => {\n  const key = $('studio-link-key').value;\n  if (!key) return;\n  await navigator.clipboard.writeText(key);\n  msg('Clé copiée. Colle-la dans la page d’autorisation ouverte par ChatGPT.');\n});\n$('studio-link-hide').onclick = clearStudioKey;\n";
export const ZIP="// Restricted ZIP reader: central directory, CRC32, bounded streaming inflation.\nexport async function readZip(buf){\n const a=new Uint8Array(buf),v=new DataView(buf); if(a.length<22||a.length>250000)throw Error('ZIP trop volumineux ou invalide.');\n const u=(p)=>v.getUint16(p,true),d=(p)=>v.getUint32(p,true);let e=-1;for(let p=a.length-22;p>=Math.max(0,a.length-65557);p--)if(d(p)===0x06054b50&&p+22+u(p+20)===a.length){e=p;break;}if(e<0||u(e+4)||u(e+6)||u(e+8)!==u(e+10))throw Error('ZIP non pris en charge.');\n const n=u(e+10),off=d(e+16),size=d(e+12);if(n<1||n>8||off+size!==e)throw Error('1 à 8 fichiers HTML attendus.');\n let p=off,total=0;const files=[],seen=new Set();const decoder=new TextDecoder('utf-8',{fatal:true});\n const crc=(b)=>{let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;};\n for(let k=0;k<n;k++){\n if(p+46>e||d(p)!==0x02014b50)throw Error('Répertoire ZIP invalide.');const flag=u(p+8),method=u(p+10),check=d(p+16),compressed=d(p+20),plain=d(p+24),nl=u(p+28),xl=u(p+30),cl=u(p+32),pos=d(p+42),end=p+46+nl+xl+cl;\n if(end>e||u(p+34)||flag&~(0x800|0x8|0x6)||![0,8].includes(method)||((d(p+38)>>>16)&0xf000)===0xa000)throw Error('ZIP non pris en charge.');\n const name=decoder.decode(a.slice(p+46,p+46+nl));if(!/^[a-z0-9][a-z0-9_-]{0,60}\\.html$/.test(name)||seen.has(name))throw Error('Seules les pages HTML à la racine sont acceptées.');seen.add(name);total+=plain;if(total>180000)throw Error('Décompression limitée à 180 Ko.');\n if(pos+30>off||d(pos)!==0x04034b50||u(pos+6)!==flag||u(pos+8)!==method)throw Error('En-tête ZIP invalide.');const start=pos+30+u(pos+26)+u(pos+28);if(start+compressed>off||decoder.decode(a.slice(pos+30,pos+30+u(pos+26)))!==name)throw Error('Fichier ZIP incohérent.');\n let bytes=a.slice(start,start+compressed);if(method===8){const r=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();let parts=[],len=0;while(true){const {done,value}=await r.read();if(done)break;len+=value.length;if(len>plain){await r.cancel();throw Error('Décompression incohérente.');}parts.push(value);}bytes=new Uint8Array(len);let j=0;for(const part of parts){bytes.set(part,j);j+=part.length;}}\n if(bytes.length!==plain||crc(bytes)!==check)throw Error('Fichier ZIP corrompu.');files.push({name,html:decoder.decode(bytes)});p=end;\n }\n if(p!==e)throw Error('Répertoire ZIP incohérent.');return files;\n}\n";
