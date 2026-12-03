import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const secret='a'.repeat(64);
export function env(migrated=true){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec('PRAGMA foreign_keys=ON;');
 if(migrated){
  for(const file of ['0001_init.sql','0002_installation.sql']){
   sqlite.exec(readFileSync(new URL('../migrations/'+file,import.meta.url),'utf8'));
  }
 }
 const totalChanges=sqlite.prepare('SELECT total_changes() AS changes');
 function runWrite(statement,args){
  // Cloudflare D1 includes writes made by triggers in this count.
  const before=totalChanges.get().changes;
  statement.run(...args);
  return {meta:{changes:totalChanges.get().changes-before}};
 }
 const db={
  exec:async q=>sqlite.exec(q),
  prepare(q){return this.make(q,[])},
  make(q,a){
   return {
    bind:(...p)=>db.make(q,p),
    first:async()=>sqlite.prepare(q).get(...a),
    all:async()=>({results:sqlite.prepare(q).all(...a)}),
    run:async()=>runWrite(sqlite.prepare(q),a),
    q,a
   };
  },
  async batch(stmts){
   sqlite.exec('BEGIN');
   try{
    const result=stmts.map(({q,a})=>{
     const statement=sqlite.prepare(q);
     return /^SELECT/i.test(q)?{results:statement.all(...a)}:runWrite(statement,a);
    });
    sqlite.exec('COMMIT');
    return result;
   }catch(error){
    sqlite.exec('ROLLBACK');
    throw error;
   }
  }
 };
 return {DB:db,ADMIN_TOKEN:secret,sqlite};
}
