import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {approvalJs} from '../src/approval-ui.js';
import {hubHtml, hubJs} from '../src/hub-ui.js';
import {revenueJs} from '../src/revenue-ui.js';
import {HTML, JS} from '../src/ui.js';

class Node {
  constructor(tag, text = '') {
    this.tag = tag;
    this.textContent = text;
    this.children = [];
    this.hidden = false;
    this.attributes = {};
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(name, value) { this.attributes[name] = value; }
  focus() { this.focused = true; }
  find(text) {
    return this.textContent === text ? this : this.children.map(node => node.find(text)).find(Boolean);
  }
}

const revision = 'a'.repeat(32);
const sha256 = 'f'.repeat(64);
const site = 'atelier';
const proposal = (status = 'pending', ready = true) => ({
  id:'proposition', revision, sha256, audit:'audit', status, public:status === 'applied',
  summary:'Mettre en évidence le programme.', created:1760000000000,
  findings:[{title:'Programme difficile à trouver',action:'Ajouter un lien sur la page d’accueil.'}],
  readiness:ready ? {ready,checks:[]} : {ready, checks:[{id:'stripe',status:'blocked',label:'Stripe',detail:'Notification signée attendue.'}]}
});

function fixture(handler) {
  const nodes = new Map();
  const requests = [];
  const confirmations = [];
  const previews = [];
  const $ = id => {
    if (!nodes.has(id)) nodes.set(id, new Node('div'));
    return nodes.get(id);
  };
  const context = vm.createContext({
    $, el:(tag,text) => new Node(tag,text), current:{id:site,name:'Atelier'}, answer:true,
    confirm(question) { confirmations.push(question); return context.answer; },
    button(parent, label, fn) { const result = new Node('button',label); result.onclick = fn; parent.append(result); return result; },
    async api(path, body) { requests.push([path, body && JSON.parse(JSON.stringify(body))]); return handler(path, body); },
    showReview(...args) { previews.push(args); }, closeReview() {},
    async detail(id) { await context.loadSiteChanges(id); }, async loadHubPortfolio() {},
    hubEmpty:(text) => new Node('p',text)
  });
  new vm.Script(approvalJs).runInContext(context);
  return {context,$,requests,confirmations,previews};
}

test('les deux écrans figurent dans les ressources servies, dont le panneau accessible des mises en ligne', () => {
  assert.match(HTML, /id="hub-maintenance"/);
  assert.match(hubHtml, /role="tab" type="button" aria-controls="hub-changes"/);
  assert.match(hubHtml, /id="hub-changes".*aria-labelledby="hub-tab-changes"/);
  assert.match(JS, /!version\.approvalManaged && version\.verdict === 'approve'/);
  assert.doesNotThrow(() => new vm.Script(JS.slice(JS.indexOf('\n') + 1) + revenueJs + hubJs));
});

test('le propriétaire examine et approuve la révision exacte dans le hub', async () => {
  let state = 'pending';
  const ui = fixture((path, body) => {
    if (path === '/api/revision?id=' + revision) return {site,id:revision,hash:sha256};
    if (body) { state = 'applied'; return {status:state}; }
    return {site, changes:[proposal(state)]};
  });
  await ui.context.loadSiteChanges(site);
  const list = ui.$('hub-changes-items');
  await list.find('Examiner les pages et les preuves').onclick();
  assert.equal(ui.previews[0][2].readonly,true);
  ui.context.answer = false;
  await list.find('Approuver et mettre en ligne').onclick();
  assert.equal(ui.requests.filter(([,body]) => body).length,0);
  ui.context.answer = true;
  await list.find('Approuver et mettre en ligne').onclick();
  assert.match(ui.confirmations.at(-1), new RegExp(revision));
  assert.deepEqual(ui.requests.find(([,body]) => body), ['/api/hub/changes/decision', {
    site,id:'proposition',sha256,decision:'approve',confirm:true
  }]);
  assert.equal(list.find('Ouvrir les pages en ligne').href, '/s/atelier/');
  assert.match(ui.$('hub-changes-feedback').textContent, /Mise en ligne effectuée/);
});

test('les connexions bloquantes empêchent la validation et une réponse tardive respecte le site affiché', async () => {
  let completeFirst;
  const first = new Promise(resolve => { completeFirst = resolve; });
  const ui = fixture(path => path.endsWith('atelier') ? first : {site:'poterie',changes:[proposal('pending',false)]});
  const read = ui.context.loadSiteChanges(site);
  ui.context.current = {id:'poterie',name:'Poterie'};
  await ui.context.loadSiteChanges('poterie');
  completeFirst({site,changes:[proposal()]});
  await read;
  const list = ui.$('hub-changes-items');
  const approve = list.find('Approuver et mettre en ligne');
  assert.equal(approve.disabled,true);
  assert.ok(list.find('Notification signée attendue.'));
  assert.ok(list.find('Ouvrir les réglages Stripe'));
  await approve.onclick();
  assert.equal(ui.requests.filter(([,body]) => body).length,0);
});

test('la maintenance approuve le commit exact quand le déploiement est disponible et permet de retirer l’accord', async () => {
  const commit = 'a'.repeat(40);
  const base = '1'.repeat(40);
  let status = 'pending';
  let ready = false;
  const ui = fixture((path, body) => {
    if (body) {
      assert.equal(path, '/api/hub/maintenance/decision');
      status = body.decision === 'approve' ? 'approved' : 'rejected';
      return {status};
    }
    return {
      version:'0.7.0', deployment:{ready,detail:ready ? '' : 'Déploiement déconnecté.'}, repository:'Wolvy310/web-studio-control-center',
      audits:[{created:1760000000000,version:'0.7.0',commit:base,summary:'Vérification terminée.'}],
      changes:[{id:'mise-a-jour',created:1760000000000,version:'0.7.1',base,commit,summary:'Améliorer la préparation.',status}]
    };
  });
  const list = ui.$('hub-maintenance-changes');
  await ui.context.loadHubMaintenance();
  assert.equal(list.find('Autoriser le déploiement du hub').disabled,true);
  assert.match(ui.$('hub-maintenance-feedback').textContent,/Déploiement déconnecté/);
  ready = true;
  await ui.context.loadHubMaintenance();
  assert.equal(list.find('Comparer les deux versions').href, 'https://github.com/Wolvy310/web-studio-control-center/compare/' + base + '...' + commit);
  await list.find('Autoriser le déploiement du hub').onclick();
  assert.ok(list.find('Accord enregistré'));
  assert.equal(list.find('Mise en ligne vérifiée'),undefined);
  await list.find('Retirer l’accord').onclick();
  assert.ok(list.find('Proposition refusée'));
  assert.deepEqual(ui.requests.filter(([,body]) => body).map(([,body]) => body), [
    {id:'mise-a-jour',commit,decision:'approve',confirm:true},
    {id:'mise-a-jour',commit,decision:'reject',confirm:true}
  ]);
});
