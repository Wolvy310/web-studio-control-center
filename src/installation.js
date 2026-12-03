// A read-only installation check. No table creation or migration on login.
const required={sites:'table',revisions:'table',reviews:'table',invites:'table',events:'table',installation_state:'table',maintenance_policy:'table',revisions_site:'index',site_cap:'trigger',revision_cap:'trigger',event_cap:'trigger',revision_immutable:'trigger',review_immutable:'trigger',active_history:'trigger'};
export async function installationHealth(db,at=Date.now()){
 const base={version:'0.2.0',ready:false,cron:{state:'non vérifié',lastAt:null,result:null},cloudPlan:'non vérifié',publicDeployment:'non vérifié'};
 try{
 const {results}=await db.prepare("SELECT name,type FROM sqlite_master WHERE type IN ('table','index','trigger')").all();
 const names=new Map(results.map(x=>[x.name,x.type]));
 if(Object.entries(required).some(([n,t])=>names.get(n)!==t))return {...base,reason:'Schéma incomplet'};
 const row=await db.prepare('SELECT schema_version,cron_at,cron_result FROM installation_state WHERE id=1').first();
 if(row?.schema_version!==2)return {...base,reason:'Version de base incompatible'};
 const last=Number(row.cron_at)||0;
 return {...base,ready:true,cron:{state:!last?'jamais exécuté':last>at?'horloge incohérente':at-last>45*60000?'retard':row.cron_result.startsWith('échec')?'échec':'récent',lastAt:last||null,result:row.cron_result}};
 }catch{return {...base,reason:'Base inaccessible ou non configurée'};}
}
export async function recordCron(db,at,result){await db.prepare('UPDATE installation_state SET cron_at=?,cron_result=? WHERE id=1 AND schema_version=2 AND cron_at<=?').bind(at,result,at).run();}
