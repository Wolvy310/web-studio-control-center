import {pack,audit,sha,token,equal,slug,revisionId,filename,MAX_BYTES,PUBLIC_CSP} from './core.js';
import {installationHealth,recordCron} from './installation.js';
import {HTML,JS,CSS,ZIP} from './ui.js';
import {administerStudioLink,studioMcp} from './studio-mcp.js';
import {assertCheckoutProfile,configureRevenue,growthHealth,importRevenue,ownerRevenue,prepareRevenueDraft,runGrowth} from './revenue.js';
import {receiveStripe} from './stripe-feed.js';
import {revenueCss,revenueHtml,revenueJs} from './revenue-ui.js';
import {configureAudience,importAudience,pruneAudience,recordAudience} from './audience.js';
import {getHub,hubAvailable,recordHubAudit,setHubAction} from './hub.js';
import {hubCss,hubHtml,hubJs} from './hub-ui.js';
import {decideSiteChange,hasSiteChangeForRevision,listSiteChanges,siteApprovalsAvailable} from './site-approvals.js';
import {decideHubChange,readHubMaintenance,runHubRelease,runWeeklyHubAudit} from './hub-maintenance.js';
import {archiveConflict,deleteTrashedSite,listTrashedSites,listWorkspaceSites,presentSite,requireWorkspaceSite,restoreTrashedSite,siteBackup,trashSite,workspaceSite} from './site-lifecycle.js';
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()'};
const json=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8','X-Robots-Tag':'noindex, nofollow'}});
const text=(o,type,status=200,extra={})=>new Response(o,{status,headers:{...headers,'Content-Type':type,...extra}});
const now=()=>Date.now(); const err=(message,status=400)=>Object.assign(Error(message),{status});
const row=(db,q,...a)=>db.prepare(q).bind(...a).first(); const all=async(db,q,...a)=>(await db.prepare(q).bind(...a).all()).results; const run=(db,q,...a)=>db.prepare(q).bind(...a).run();
const key=r=>r.headers.get('Authorization')?.match(/^Bearer ([0-9a-f]{64})$/)?.[1];
async function owner(req,env){if(!/^[a-f0-9]{64}$/.test(env.ADMIN_TOKEN||''))throw err('Installation à terminer : clé secrète absente ou invalide.',503);if(!await equal(key(req),env.ADMIN_TOKEN))throw err('Accès refusé.',401);}
async function body(req,limit=MAX_BYTES+20000){if(!req.headers.get('content-type')?.startsWith('application/json'))throw err('JSON requis.',415);const reader=req.body?.getReader();if(!reader)throw err('Données manquantes.');const parts=[];let n=0;while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>limit){await reader.cancel();throw err('Import trop volumineux.',413);}parts.push(value);}const buf=new Uint8Array(n);let i=0;for(const p of parts){buf.set(p,i);i+=p.length;}try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf));}catch{throw err('Données invalides.');}}
async function rev(db,id){if(!revisionId(id))throw err('Version invalide.');const r=await row(db,'SELECT * FROM revisions WHERE id=?',id);if(!r||!await workspaceSite(db,r.site))throw err('Version introuvable.',404);return r;}
async function checked(r,historical=false){try{if(pack(JSON.parse(r.body))!==r.body||await sha(r.body)!==r.hash)return {ok:false,errors:['Empreinte invalide'],warnings:[]};return audit(r.body,{historical});}catch{return {ok:false,errors:['Contenu invalide'],warnings:[]};}}
const event=(db,site,kind,detail)=>db.prepare('INSERT INTO events(site,kind,detail,created) VALUES(?,?,?,?)').bind(site,kind,detail,now());
async function invite(req,db){const t=key(req);if(!t)throw err('Invitation invalide.',401);const i=await row(db,'SELECT * FROM invites WHERE token_hash=? AND expires>?',await sha(t),now());if(!i)throw err('Invitation expirée ou invalide.',401);return i;}
async function api(req,env,path){const db=env.DB;const m=req.method;
 if(req.headers.get('Origin') && req.headers.get('Origin')!==new URL(req.url).origin)throw err('Origine non autorisée.',403);
 if(path==='/api/review'&&(m==='GET'||m==='POST')){
  const i=await invite(req,db), r=await rev(db,i.revision);
  if(m==='GET')return json({revision:r.id,site:r.site,files:JSON.parse(r.body),audit:await checked(r)});
  const b=await body(req); if(!['approve','reject'].includes(b.verdict)||typeof b.note!=='string'||b.note.trim().length<5||b.note.length>1000)throw err('Avis motivé requis.');if(b.verdict==='approve'&&!(await checked(r)).ok)throw err('Audit technique bloquant.',409);
  const out=await run(db,`INSERT INTO reviews(revision,verdict,actor,note,created) SELECT revision,?,'invité',?,? FROM invites WHERE revision=? AND token_hash=? AND expires>? AND NOT EXISTS(SELECT 1 FROM reviews WHERE revision=?)`,b.verdict,b.note,now(),r.id,i.token_hash,now(),r.id);if(out.meta.changes!==1)throw err('Avis déjà enregistré ou invitation expirée.',409);return json({ok:true});
 }
 await owner(req,env);
 if(path==='/api/setup'&&m==='POST'){const b=await body(req);if(b.confirm!==true)throw err('Confirmation requise.');const health=await installationHealth(db);if(!health.ready)throw err('Installation incomplète : terminer le déploiement Cloudflare et ses migrations.',503);return json({ok:true,health});}
 if(path==='/api/health'&&m==='GET')return json(await installationHealth(db));
 if(m==='POST'&&!(await installationHealth(db)).ready)throw err('Installation incomplète : terminer le déploiement Cloudflare et ses migrations.',503);
 if((path==='/api/hub'||path.startsWith('/api/hub/')||path.startsWith('/api/audience/'))&&!(await hubAvailable(db))){
  throw err('Fonctions du hub indisponibles. Appliquez les migrations Audience et Hub.',503);
 }
 if(path==='/api/hub'&&m==='GET'){
  const query=new URL(req.url).searchParams;
  return json(await getHub(db,query.get('site'),{
   days:query.has('days')?Number(query.get('days')):30,
   audience:query.get('audience')??'native',revenue:query.get('revenue')??undefined,
  }));
 }
 if(path==='/api/audience/config'&&m==='POST')return json(await configureAudience(db,await body(req,4000)));
 if(path==='/api/audience/import'&&m==='POST')return json(await importAudience(db,await body(req,24000)),201);
 if(path==='/api/hub/audit'&&m==='POST'){
  const result=await recordHubAudit(db,await body(req,36000));
  return json(result,result.reused?200:201);
 }
 if(path==='/api/hub/action'&&m==='POST')return json(await setHubAction(db,await body(req,4000)));
 if(path==='/api/hub/changes'&&m==='GET')return json(await listSiteChanges(db,new URL(req.url).searchParams.get('site')));
 if(path==='/api/hub/changes/decision'&&m==='POST')return json(await decideSiteChange(db,await body(req,4000)));
 if(path==='/api/hub/maintenance'&&m==='GET')return json(await readHubMaintenance(env));
 if(path==='/api/hub/maintenance/decision'&&m==='POST')return json(await decideHubChange(env,await body(req,4000)),202);
 if(path==='/api/revenue'&&m==='GET'){
  const query=new URL(req.url).searchParams;
  return json(await ownerRevenue(db,query.get('site'),query.get('source')));
 }
 if(path==='/api/revenue/maintenance'&&m==='GET')return json(await growthHealth(db));
 if(path==='/api/revenue/config'&&m==='POST')return json(await configureRevenue(env,await body(req,4000)));
 if(path==='/api/revenue/import'&&m==='POST')return json(await importRevenue(db,await body(req,20000)),201);
 if(path==='/api/revenue/draft'&&m==='POST')return json(await prepareRevenueDraft(db,await body(req,4000)));
 if(path==='/api/studio-link'&&(m==='GET'||m==='POST')){
  const b=m==='POST'?await body(req,4000):null;
  try{return json(await administerStudioLink(req,db,b),200);}
  catch(e){if(e.status)throw e;throw err('Liaison indisponible : appliquer la migration Studio du Control Center.',503);}
 }
 if(path==='/api/sites'&&m==='GET')return json({...await listWorkspaceSites(db),limits:{sites:5,revisions:8,pages:8,bytes:MAX_BYTES},cloudVerified:false});
 if(path==='/api/sites'&&m==='POST'){const b=await body(req);if(!slug(b.id)||typeof b.name!=='string'||!b.name.trim()||b.name.length>80)throw err('Nom ou identifiant invalide.');await run(db,'INSERT INTO sites(id,name) VALUES(?,?)',b.id,b.name.trim());return json({ok:true},201);}
 if(path==='/api/sites/trash'&&m==='GET')return json(await listTrashedSites(db));
 if(path==='/api/sites/trash'&&m==='POST')return json(await trashSite(db,await body(req,4000)));
 if(path==='/api/sites/restore'&&m==='POST')return json(await restoreTrashedSite(db,await body(req,4000)));
 if(path==='/api/sites/delete'&&m==='POST')return json(await deleteTrashedSite(db,await body(req,4000)));
 if(path==='/api/import'&&m==='POST'){const b=await body(req);await requireWorkspaceSite(db,b.site);let p;try{p=pack(b.files);}catch(e){throw err(e.message);}const id=token().slice(0,32),hash=await sha(p);await db.batch([db.prepare('INSERT INTO revisions(id,site,created,body,hash) VALUES(?,?,?,?,?)').bind(id,b.site,now(),p,hash),event(db,b.site,'import',id)]);return json({id,audit:audit(p)},201);}
 if(path==='/api/site'&&m==='GET'){
  const s=new URL(req.url).searchParams.get('id');if(!slug(s))throw err('Site invalide.');
  const site=await workspaceSite(db,s);
  if(!site)return json({site:null,autoRollback:false,revisions:[],events:[]});
  const revisions=await all(db,'SELECT r.id,r.created,r.hash,v.verdict,v.actor,v.note FROM revisions r LEFT JOIN reviews v ON v.revision=r.id WHERE r.site=? ORDER BY r.created DESC,r.rowid DESC',s);
  const proposals=await siteApprovalsAvailable(db)?await all(db,'SELECT revision FROM site_changes WHERE site=?',s):[];
  const managed=new Set(proposals.map(proposal=>proposal.revision));
  return json({autoRollback:(await row(db,'SELECT auto_rollback FROM maintenance_policy WHERE site=?',s))?.auto_rollback===1,
   site:presentSite(site),revisions:revisions.map(item=>({...item,approvalManaged:managed.has(item.id)})),
   events:await all(db,'SELECT kind,detail,created FROM events WHERE site=? ORDER BY id DESC LIMIT 30',s)});
 }
 if(path==='/api/revision'&&m==='GET'){
  const r=await rev(db,new URL(req.url).searchParams.get('id'));
  const evidence=await row(db,'SELECT report FROM studio_draft_reviews WHERE revision=?',r.id).catch(()=>null);
  return json({id:r.id,site:r.site,hash:r.hash,files:JSON.parse(r.body),audit:await checked(r),
   approvalManaged:await hasSiteChangeForRevision(db,r.site,r.id),studioReview:evidence?JSON.parse(evidence.report):null});
 }
 if(path==='/api/policy'&&m==='POST'){const b=await body(req);if(!slug(b.site)||typeof b.autoRollback!=='boolean'||b.confirm!==true)throw err('Confirmation et préférence requises.');await requireWorkspaceSite(db,b.site);await run(db,'INSERT INTO maintenance_policy(site,auto_rollback) VALUES(?,?) ON CONFLICT(site) DO UPDATE SET auto_rollback=excluded.auto_rollback',b.site,b.autoRollback?1:0);return json({ok:true,autoRollback:b.autoRollback});}
 if(path==='/api/invite'&&m==='POST'){const b=await body(req),r=await rev(db,b.id),t=token();if(await row(db,'SELECT revision FROM reviews WHERE revision=?',r.id))throw err('Avis déjà enregistré.',409);await run(db,'INSERT INTO invites(revision,token_hash,expires) VALUES(?,?,?) ON CONFLICT(revision) DO UPDATE SET token_hash=excluded.token_hash,expires=excluded.expires',r.id,await sha(t),now()+7*86400000);return json({token:t,expiresDays:7});}
 if(path==='/api/owner-review'&&m==='POST'){const b=await body(req),r=await rev(db,b.id);if(b.confirm!==true||typeof b.note!=='string'||b.note.trim().length<5||b.note.length>1000)throw err('Avis motivé et confirmation requis.');if(!(await checked(r)).ok)throw err('Audit technique bloquant.',409);await run(db,`INSERT INTO reviews(revision,verdict,actor,note,created) VALUES(?,'approve','propriétaire',?,?)`,r.id,b.note,now());return json({ok:true});}
 if(path==='/api/publish'&&m==='POST'){
  const b=await body(req),r=await rev(db,b.id);
  if(b.confirm!==true||!Number.isSafeInteger(b.generation)||b.generation<0)throw err('Confirmation et génération requises.');
  if(await hasSiteChangeForRevision(db,r.site,r.id))throw err('Utilisez la proposition liée à cette version dans Mises en ligne.',409);
  if(!(await checked(r)).ok)throw err('Audit bloquant.',409);
  const checkout=await assertCheckoutProfile(db,r.site,JSON.parse(r.body));
  const paymentGuard=checkout?' AND EXISTS(SELECT 1 FROM revenue_settings WHERE site=? AND scope IS NOT NULL AND checkout=?)':'';
  const proposalGuard=await siteApprovalsAvailable(db)?' AND NOT EXISTS(SELECT 1 FROM site_changes WHERE site=sites.id AND revision=?)':'';
  const published=await row(db,`UPDATE sites
    SET active=?,generation=generation+1,health='à surveiller'
    WHERE id=? AND generation=? AND EXISTS(
      SELECT 1 FROM reviews WHERE revision=? AND verdict='approve'
    )${paymentGuard}${proposalGuard} RETURNING id`,r.id,r.site,b.generation,r.id,...(checkout?[r.site,checkout]:[]),...(proposalGuard?[r.id]:[]));
  if(!published){
    if(await hasSiteChangeForRevision(db,r.site,r.id))throw err('Utilisez la proposition liée à cette version dans Mises en ligne.',409);
    const state=await row(db,'SELECT generation FROM sites WHERE id=?',r.site);
    if(state?.generation!==b.generation)throw err('La version du site a changé. Actualisez le dossier avant de publier.',409);
    if(!await row(db,"SELECT revision FROM reviews WHERE revision=? AND verdict='approve'",r.id))throw err('Avis favorable requis pour cette version.',409);
    throw err('Les réglages du site ont changé. Vérifiez le lien de paiement avant de republier.',409);
  }
  return json({ok:true,url:'/s/'+published.id+'/'});
 }
 if(path==='/api/unpublish'&&m==='POST'){
  const b=await body(req);
  if(!slug(b.site)||b.confirm!==true||!Number.isSafeInteger(b.generation))throw err('Confirmation requise.');
  await requireWorkspaceSite(db,b.site);
  const removed=await row(db,`UPDATE sites
    SET active=NULL,generation=generation+1,health='hors ligne'
    WHERE id=? AND generation=? RETURNING id`,b.site,b.generation);
  if(!removed)throw err('État obsolète.',409);
  return json({ok:true});
 }
 if(path==='/api/restore'&&m==='POST'){
 const b=await body(req,1800000);if(b.format!=='wsc-restore-site-1'||!slug(b.site?.id)||typeof b.site.name!=='string'||!b.site.name.trim()||b.site.name.length>80||!Array.isArray(b.revisions)||b.revisions.length>8)throw err('Sauvegarde invalide.');
 const stmts=[db.prepare('INSERT INTO sites(id,name) VALUES(?,?)').bind(b.site.id,b.site.name.trim())];
 const hashes=[];for(const old of b.revisions){if(typeof old.body!=='string'||typeof old.hash!=='string')throw err('Sauvegarde invalide.');let p;try{p=pack(JSON.parse(old.body));}catch{throw err('Sauvegarde invalide.');}if(p!==old.body||await sha(p)!==old.hash)throw err('Empreinte de sauvegarde invalide.');hashes.push(old.hash);stmts.push(db.prepare('INSERT INTO revisions(id,site,created,body,hash) VALUES(?,?,?,?,?)').bind(token().slice(0,32),b.site.id,now(),p,old.hash));}
 stmts.push(event(db,b.site.id,'restauration','Versions réimportées en brouillons, sans avis ni publication'));await db.batch(stmts);return json({ok:true,restored:hashes.length,active:null});
 }
 if(path==='/api/backup'&&m==='GET')return json(await siteBackup(db,new URL(req.url).searchParams.get('site')));
 throw err('Fonction inconnue.',404);
}
export async function monitor(env){const db=env.DB;const s=await row(db,'SELECT * FROM sites WHERE active IS NOT NULL ORDER BY checked,id LIMIT 1');if(!s)return {checked:false};const r=await row(db,'SELECT * FROM revisions WHERE id=?',s.active);const verdict=!!r&&r.site===s.id&&!!await row(db,"SELECT revision FROM reviews WHERE revision=? AND verdict='approve'",s.active)&&(await checked(r,true)).ok;
 // A previously activated, approved revision only; never promote an unpublished draft.
 let fallback=null;
 if(!verdict&&(await row(db,'SELECT auto_rollback FROM maintenance_policy WHERE site=?',s.id))?.auto_rollback===1){
 const history=await all(db,"SELECT kind,detail FROM events WHERE site=? AND kind IN ('activation','retrait') ORDER BY id DESC LIMIT 2",s.id);
 const currentId=history[0]?.detail.slice(0,32),previousId=history[1]?.detail.slice(0,32);
 if(history[0]?.kind==='activation'&&currentId===s.active&&history[1]?.kind==='activation'&&revisionId(previousId)&&previousId!==s.active){
 const previous=await row(db,"SELECT r.* FROM revisions r JOIN reviews v ON v.revision=r.id AND v.verdict='approve' WHERE r.id=? AND r.site=?",previousId,s.id);if(previous&&(await checked(previous,true)).ok)fallback=previous.id;
 }}
 const update=await row(db,`UPDATE sites SET checked=?,health=?,active=?,generation=generation+? WHERE id=? AND generation=? AND active=? AND (? IS NULL OR EXISTS(SELECT 1 FROM maintenance_policy WHERE site=? AND auto_rollback=1)) RETURNING id`,now(),verdict?'intégrité vérifiée':fallback?'version précédente restaurée : intégrité vérifiée':'retiré : intégrité non valide',verdict?s.active:fallback,verdict?0:1,s.id,s.generation,s.active,fallback,s.id);
 const applied=Boolean(update);
 return {checked:true,site:s.id,valid:verdict,applied,action:!applied?'état modifié simultanément':verdict?'contrôlé':fallback?'retour arrière':'retrait'};
}
export async function runScheduled(env){const at=now();try{const health=await installationHealth(env.DB);if(!health.ready)throw Error('Schéma incomplet');const result=await monitor(env);await recordCron(env.DB,at,result.checked?result.action:'aucun site publié');return result;}catch(e){try{await recordCron(env.DB,at,'échec technique — aucun résultat de surveillance confirmé');}catch{}throw e;}}
export default {async fetch(req,env,ctx){const u=new URL(req.url),p=u.pathname;try{
 if(p.startsWith('/hooks/helloasso/'))return json({error:'Canal de paiement retiré.'},410);
 const hook=p.match(/^\/hooks\/stripe\/([a-f0-9]{32})$/);
 if(hook)return json(await receiveStripe(req,env,hook[1]));
 if(p==='/studio-mcp'||p.startsWith('/studio/oauth/')||p==='/.well-known/oauth-authorization-server'||
    p==='/.well-known/oauth-protected-resource'||p==='/.well-known/oauth-protected-resource/studio-mcp'){
  const {studioOAuth}=await import('./studio-oauth.js');return await studioOAuth(req,env,ctx);
 }
 if(p==='/mcp')return await studioMcp(req,env);
 if(p.startsWith('/api/'))return await api(req,env,p);
 if(req.method!=='GET')return json({error:'Méthode interdite.'},405);
 if(p==='/'||p==='/review')return text(HTML.replace('<!-- hub-panel -->',hubHtml).replace('<!-- revenue-panel -->',revenueHtml),'text/html; charset=utf-8',200,{'X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});
 if(p==='/zip.js')return text(ZIP,'text/javascript; charset=utf-8');if(p==='/app.js')return text(JS+revenueJs+hubJs,'text/javascript; charset=utf-8');if(p==='/app.css')return text(CSS+revenueCss+hubCss,'text/css; charset=utf-8');
 const match=p.match(/^\/s\/([a-z0-9][a-z0-9-]{0,39})\/(.*)$/);
 if(match){
  const [,site,requested]=match;
  const page=requested||'index.html';
  if(!filename(page))throw err('Page introuvable.',404);
  const r=await row(env.DB,"SELECT r.* FROM sites s JOIN revisions r ON r.id=s.active AND r.site=s.id JOIN reviews v ON v.revision=r.id AND v.verdict='approve' WHERE s.id=?",site);
  if(!r||!(await checked(r,true)).ok)throw err('Site indisponible.',404);
  const file=JSON.parse(r.body).find(item=>item.name===page);
  if(!file)throw err('Page introuvable.',404);
  const measure=recordAudience(env.DB,req,site,page).catch(()=>undefined);
  if(ctx?.waitUntil)ctx.waitUntil(measure);
  else await measure;
  return text(file.html,'text/html; charset=utf-8',200,{'Content-Security-Policy':PUBLIC_CSP});
 }
 return json({error:'Page introuvable.'},404);
 }catch(e){if(archiveConflict(e))return json({error:'Ce site a été placé dans la corbeille. Actualisez le tableau de bord.'},409);return json({error:e.status?e.message:'Opération impossible : vérifier les quotas, doublons et configuration.'},e.status||409);}},
 async scheduled(event,env,ctx){
  const integrity=runScheduled(env);
  const checkHub=()=>runWeeklyHubAudit(env,now());
  const work=[integrity,runGrowth(env.DB),integrity.then(checkHub,checkHub)];
  const at=event?.scheduledTime??now();
  work.push(runHubRelease(env,at));
  if(Math.floor(at/60000)%60===0)work.push(pruneAudience(env.DB,at).catch(()=>undefined));
  ctx.waitUntil(Promise.all(work));
 }};
