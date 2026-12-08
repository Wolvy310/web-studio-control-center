export const siteApprovalHtml = `
<section id="hub-changes" class="hub-pane" role="tabpanel" aria-labelledby="hub-tab-changes" tabindex="0" hidden>
  <div class="hub-pane-heading">
    <h3 id="hub-changes-title" tabindex="-1">Mises en ligne du site</h3>
    <button id="hub-changes-refresh" type="button">Vérifier les propositions</button>
  </div>
  <p id="hub-changes-feedback" class="hub-feedback" role="status" aria-live="polite"></p>
  <div id="hub-changes-items" class="hub-proposals"></div>
</section>
`;

export const maintenanceHtml = `
<details class="panel hub-settings" id="hub-maintenance">
  <summary>Maintenance du Control Center</summary>
  <div class="hub-maintenance-body">
    <div class="hub-pane-heading">
      <h2 id="hub-maintenance-title" tabindex="-1">Versions du hub à examiner</h2>
      <button id="hub-maintenance-refresh" type="button">Actualiser la maintenance</button>
    </div>
    <p id="hub-maintenance-feedback" class="hub-feedback" role="status" aria-live="polite"></p>
    <div id="hub-maintenance-changes" class="hub-proposals"></div>
    <h3>Historique des audits du hub</h3>
    <div id="hub-maintenance-audits"></div>
  </div>
</details>
`;

export const approvalCss = `
.hub-maintenance-body{padding:0 18px 18px}
.hub-maintenance-body .hub-pane-heading{align-items:center}
.hub-maintenance-body h2{margin:0}
.hub-proposals{display:grid;gap:12px;margin:12px 0}
.hub-proposal{display:grid;gap:11px}
.hub-proposal h4,.hub-proposal p,.hub-proposal dl{margin:0}
.hub-proposal p,.hub-proposal dd,.hub-proposal li{overflow-wrap:anywhere}
.hub-proposal-head{display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:8px}
.hub-proposal-head h4{line-height:1.35;overflow-wrap:anywhere}
.hub-proposal .hub-actions{border-top:1px solid var(--line);padding-top:10px}
.hub-proposal details{border-top:1px solid var(--line);padding-top:10px}
.hub-proposal details>summary{cursor:pointer;font-weight:650}
.hub-proposal-list{display:grid;gap:9px;padding-left:22px;margin:8px 0}
.hub-proposal-list p{margin:3px 0;font-size:.88rem}
.hub-proposal .hub-proposal-facts{display:grid;gap:4px 12px;grid-template-columns:auto minmax(0,1fr);margin:8px 0 0;font-size:.84rem}
.hub-proposal-facts dt{color:var(--muted)}
.hub-proposal-facts dd{margin:0;font-variant-numeric:tabular-nums}
.hub-proposal .hub-proposal-warning{color:#784014}
.hub-proposal-note{font-size:.87rem;color:var(--muted)}
@media(max-width:500px){
  .hub-proposal .hub-proposal-facts{grid-template-columns:minmax(0,1fr)}
  .hub-proposal-facts dd{margin:0 0 4px}
  .hub-proposal .hub-actions button,.hub-proposal .hub-actions a{width:100%;justify-content:center;text-align:center}
}
`;

export const approvalJs = String.raw`
const siteProposalStatus = {
  pending:'Votre accord est requis', applied:'Mise en ligne effectuée', rejected:'Proposition refusée', stale:'Proposition à réexaminer'
};
const hubProposalStatus = {
  pending:'Votre accord est requis', approved:'Accord enregistré', deploying:'Déploiement en cours',
  applied:'Mise en ligne vérifiée', rejected:'Proposition refusée', blocked:'Déploiement bloqué', stale:'Proposition à réexaminer'
};
const approvalCheckStatus = {
  verified:'Vérifié', passed:'Réussi', pass:'Réussi', blocked:'Bloquant', failed:'Échec',
  warning:'À examiner', warn:'À examiner', manual:'À vérifier', pending:'En attente', skipped:'Non exécuté'
};
const approvalDate = new Intl.DateTimeFormat('fr-FR', {dateStyle:'medium',timeStyle:'short'});
let approvalSiteRead = 0;
let maintenanceRead = 0;

function proposalDate(value) {
  return value == null ? '—' : approvalDate.format(new Date(value));
}

function proposalCard(title, state, statuses) {
  const card = el('article');
  card.className = 'hub-surface hub-proposal';
  const top = el('div');
  top.className = 'hub-proposal-head';
  const tag = el('span', statuses[state] ?? 'État à vérifier');
  tag.className = 'hub-state-tag' + (state === 'applied' ? '' : ' hub-muted-tag');
  top.append(el('h4', title), tag);
  card.append(top);
  return card;
}

function proposalFacts(name, values) {
  const details = el('details');
  const facts = el('dl');
  facts.className = 'hub-proposal-facts';
  for (const [label, value] of values) {
    if (value != null) facts.append(el('dt', label), el('dd', value));
  }
  details.append(el('summary', name), facts);
  return details;
}

function proposalChecks(name, checks, open = false) {
  const validation = el('details');
  validation.open = open;
  const list = el('ul');
  list.className = 'hub-proposal-list';
  for (const check of checks) {
    const text = check.label + ' · ' + (approvalCheckStatus[check.status] ?? check.status ?? 'État non renseigné');
    const item = el('li');
    item.append(el('b', text));
    if (check.detail) item.append(el('p', check.detail));
    if (check.sha256) item.append(el('p', 'Empreinte de la preuve ' + check.sha256));
    if (check.verifiedAt) item.append(el('p', 'Preuve reçue le ' + proposalDate(check.verifiedAt)));
    list.append(item);
  }
  validation.append(el('summary', name), list);
  return validation;
}

function proposalFindings(findings) {
  const details = el('details');
  details.open = true;
  const list = el('ul');
  list.className = 'hub-proposal-list';
  for (const finding of findings) {
    const item = el('li');
    item.append(el('b', finding.title), el('p', finding.action));
    list.append(item);
  }
  details.append(el('summary', 'Recommandations couvertes'), list);
  return details;
}

function proposalLink(name, target) {
  const link = el('a', name);
  link.href = target;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function proposalNote(text, warning = false) {
  const note = el('p', text);
  note.className = warning ? 'hub-proposal-note hub-proposal-warning' : 'hub-proposal-note';
  return note;
}

function proposalRevenueSettings() {
  switchHubTab('revenue');
  const settings = $('revenue-project-scope').closest('details');
  settings.open = true;
  settings.querySelector('summary').focus();
}

async function previewSiteProposal(site, change) {
  const source = await api('/api/revision?id=' + encodeURIComponent(change.revision));
  if (current?.id !== site) return;
  if (source.site !== site || source.id !== change.revision || source.hash !== change.sha256) {
    throw Error('La version affichée ne correspond pas à la proposition. Actualisez la fiche.');
  }
  showReview(source, false, {readonly:true});
}

async function decideSiteProposal(site, change, decision) {
  if (current?.id !== site || change.status !== 'pending') return;
  const approve = decision === 'approve';
  if (approve && change.readiness?.ready !== true) return;
  const question = approve
    ? 'Publier cette version des pages de ' + current.name + ' ?\n\nVersion ' + change.revision + '\n' +
      (current.active ? 'Elle remplacera les pages actuellement en ligne.' : 'Elle rendra le site accessible au public.')
    : 'Refuser la proposition pour la version ' + change.revision + ' ?';
  if (!confirm(question)) return;
  let result;
  try {
    result = await api('/api/hub/changes/decision', {site, id:change.id, sha256:change.sha256, decision, confirm:true});
  } catch (error) {
    await loadSiteChanges(site);
    if (current?.id === site) {
      $('hub-changes-feedback').textContent = error.message;
      if (!$('hub-changes').hidden) $('hub-changes-title').focus();
    }
    return;
  }
  if (current?.id !== site) return;
  if (result.status === 'applied') {
    closeReview(false);
    await detail(site);
    await loadHubPortfolio();
  } else {
    await loadSiteChanges(site);
  }
  if (current?.id !== site) return;
  $('hub-changes-feedback').textContent = result.status === 'applied'
    ? 'Mise en ligne effectuée pour la version ' + change.revision + '.'
    : 'Proposition refusée. La décision figure dans l’historique.';
  if (!$('hub-changes').hidden) $('hub-changes-title').focus();
}

function showSiteProposal(site, change) {
  const pending = change.status === 'pending';
  const readiness = change.readiness ?? {checks:[]};
  const revision = 'Version ' + change.revision.slice(0, 10);
  const card = proposalCard(revision + ' · ' + proposalDate(change.created), change.status, siteProposalStatus);
  card.append(el('p', change.summary));
  if (change.findings?.length) card.append(proposalFindings(change.findings));
  card.append(proposalFacts('Version exacte et audit de référence', [
    ['Version proposée', change.revision], ['Empreinte SHA-256', change.sha256],
    ['Version auditée', change.base], ['Empreinte de la version auditée', change.baseSha256], ['Audit', change.audit],
    ['Décision', change.decided && proposalDate(change.decided)]
  ]));
  if (pending && readiness.checks?.length) {
    card.append(proposalChecks('Connexions et fonctionnement', readiness.checks, true));
  }
  if (pending && readiness.ready === true && !readiness.checks?.length) {
    card.append(proposalNote('Cette version ne requiert aucune connexion supplémentaire.'));
  }
  if (pending && readiness.ready !== true) {
    card.append(proposalNote('La version pourra être publiée quand ses contrôles bloquants seront levés.', true));
  }
  if (change.status === 'stale') card.append(proposalNote('Le Studio doit réexaminer cette proposition à partir de la version actuelle.'));
  const controls = el('div');
  controls.className = 'hub-actions';
  button(controls, 'Examiner les pages et les preuves', () => previewSiteProposal(site, change));
  if (change.public) controls.append(proposalLink('Ouvrir les pages en ligne', '/s/' + encodeURIComponent(site) + '/'));
  if (pending) {
    if (readiness.checks?.some(check => check.id === 'stripe' && check.status === 'blocked')) {
      button(controls, 'Ouvrir les réglages Stripe', proposalRevenueSettings);
    }
    button(controls, 'Refuser la proposition', () => decideSiteProposal(site, change, 'reject'));
    const approve = button(controls, 'Approuver et mettre en ligne', () => decideSiteProposal(site, change, 'approve'), true);
    approve.disabled = readiness.ready !== true;
    approve.setAttribute('aria-label', 'Approuver et mettre en ligne la version ' + change.revision);
  }
  card.append(controls);
  return card;
}

function resetSiteChanges() {
  approvalSiteRead++;
  $('hub-changes-feedback').textContent = '';
  $('hub-changes-items').replaceChildren();
}

async function loadSiteChanges(site) {
  if (current?.id !== site) return;
  resetSiteChanges();
  const serial = approvalSiteRead;
  const feedback = $('hub-changes-feedback');
  feedback.textContent = 'Vérification des propositions…';
  try {
    const data = await api('/api/hub/changes?site=' + encodeURIComponent(site));
    if (current?.id !== site || serial !== approvalSiteRead) return;
    if (data.site !== site) throw Error('La réponse désigne un autre site.');
    const items = data.changes.map(change => showSiteProposal(site, change));
    $('hub-changes-items').replaceChildren(...items);
    feedback.textContent = items.length ? '' : 'Aucune version à examiner pour ce site. Les modifications préparées par le Studio apparaîtront ici.';
  } catch (error) {
    if (current?.id !== site || serial !== approvalSiteRead) return;
    feedback.textContent = 'Propositions indisponibles. ' + error.message;
  }
}

async function decideHubProposal(change, decision) {
  const approve = decision === 'approve';
  const withdraw = change.status === 'approved' && decision === 'reject';
  if (change.status !== 'pending' && !withdraw) return;
  const question = approve
    ? 'Autoriser le déploiement du Control Center ' + change.version + ' ?\n\nCommit ' + change.commit + '\nCette version remplacera celle du hub actuellement en service.'
    : (withdraw ? 'Retirer l’accord pour ' : 'Refuser ') + 'la mise à jour du Control Center ' + change.version + ' ?\n\nCommit ' + change.commit;
  if (!confirm(question)) return;
  let result;
  try {
    result = await api('/api/hub/maintenance/decision', {id:change.id, commit:change.commit, decision, confirm:true});
  } catch (error) {
    await loadHubMaintenance();
    $('hub-maintenance-feedback').textContent = error.message;
    $('hub-maintenance-title').focus();
    return;
  }
  await loadHubMaintenance();
  $('hub-maintenance-feedback').textContent = result.status === 'applied'
    ? 'Mise en ligne du hub vérifiée.'
    : approve ? 'Accord enregistré pour le commit ' + change.commit + '.' : withdraw ? 'Accord retiré.' : 'Proposition refusée.';
  $('hub-maintenance-title').focus();
}

function showHubProposal(repository, change, deployment) {
  const card = proposalCard('Control Center ' + change.version, change.status, hubProposalStatus);
  card.append(el('p', change.summary));
  card.append(proposalFacts('Références de la mise à jour', [
    ['Préparation', proposalDate(change.created)], ['Commit en service lors de la préparation', change.base],
    ['Commit proposé', change.commit], ['Audit', change.audit], ['Accord ou refus', change.decidedAt && proposalDate(change.decidedAt)],
    ['Fin de traitement', change.finishedAt && proposalDate(change.finishedAt)]
  ]));
  if (change.checks?.length) card.append(proposalChecks('Contrôles de la version', change.checks, true));
  if (change.status === 'approved') card.append(proposalNote('La mise en ligne sera confirmée quand cette version sera vérifiée en service.'));
  if (change.detail) card.append(proposalNote(change.detail, ['blocked','stale'].includes(change.status)));
  const controls = el('div');
  controls.className = 'hub-actions';
  const commit = /^[a-f0-9]{40}$/;
  if (repository === 'Wolvy310/web-studio-control-center' && commit.test(change.base) && commit.test(change.commit)) {
    controls.append(proposalLink('Comparer les deux versions', 'https://github.com/' + repository + '/compare/' + change.base + '...' + change.commit));
    if (change.status === 'approved') button(controls, 'Retirer l’accord', () => decideHubProposal(change, 'reject'));
    if (change.status === 'pending') {
      button(controls, 'Refuser la mise à jour', () => decideHubProposal(change, 'reject'));
      const approve = button(controls, 'Autoriser le déploiement du hub', () => decideHubProposal(change, 'approve'), true);
      approve.disabled = deployment?.ready !== true;
      approve.setAttribute('aria-label', 'Autoriser le déploiement du Control Center ' + change.version + ', commit ' + change.commit);
    }
  }
  card.append(controls);
  return card;
}

function showMaintenanceAudit(audit) {
  const details = el('details');
  details.className = 'hub-audit-history-entry';
  details.append(el('summary', proposalDate(audit.created) + (audit.version ? ' · Control Center ' + audit.version : '')), el('p', audit.summary));
  if (audit.commit) details.append(proposalNote('Commit contrôlé ' + audit.commit));
  if (audit.checks?.length) details.append(proposalChecks('Résultats de l’audit', audit.checks, true));
  return details;
}

async function loadHubMaintenance() {
  const serial = ++maintenanceRead;
  const feedback = $('hub-maintenance-feedback');
  const changes = $('hub-maintenance-changes');
  const audits = $('hub-maintenance-audits');
  feedback.textContent = 'Chargement de la maintenance…';
  changes.replaceChildren();
  audits.replaceChildren();
  try {
    const data = await api('/api/hub/maintenance');
    if (serial !== maintenanceRead) return;
    changes.replaceChildren(...data.changes.map(change => showHubProposal(data.repository, change, data.deployment)));
    audits.replaceChildren(...data.audits.map(showMaintenanceAudit));
    if (!data.changes.length) changes.append(hubEmpty('Aucune mise à jour du hub proposée.'));
    if (!data.audits.length) audits.append(hubEmpty('Aucun audit du hub enregistré.'));
    feedback.textContent = data.version ? 'Version du hub en service ' + data.version + '.' : '';
    if (data.deployment?.detail) feedback.textContent = [feedback.textContent, data.deployment.detail].filter(Boolean).join(' ');
  } catch (error) {
    if (serial !== maintenanceRead) return;
    feedback.textContent = 'Maintenance indisponible. ' + error.message;
  }
}

$('hub-changes-refresh').onclick = () => current && loadSiteChanges(current.id);
$('hub-maintenance-refresh').onclick = loadHubMaintenance;
$('hub-maintenance').ontoggle = () => {
  if ($('hub-maintenance').open) loadHubMaintenance();
};
`;
