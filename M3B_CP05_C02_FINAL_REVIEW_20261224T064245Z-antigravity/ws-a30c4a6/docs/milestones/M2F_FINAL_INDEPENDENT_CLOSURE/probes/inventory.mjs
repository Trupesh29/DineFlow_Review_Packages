import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../..');
const label=process.argv[2];
if (!['checkpoint-before','stage7-after','full-after','m1a-probe-after','after-all','final'].includes(label)) throw new Error('Use checkpoint-before, stage7-after, full-after, m1a-probe-after, after-all, or final');
const run=(args) => execFileSync('docker',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const result={label, timestamp:new Date().toISOString(), containers:[], databases:{}};
try {
  result.containers=run(['ps','-a','--format','{{.Names}}|{{.Status}}']).split(/\r?\n/).filter(Boolean);
  for (const [container,user,names] of [
    ['dineflow-postgres-dev','dineflow',['dineflow_ramanam','dineflow_dev']],
    ['dineflow-postgres-test','dineflow_test',['dineflow_test']],
    ['dineflow-m1a-postgres','dineflow_spike',['dineflow_m1a_spike']],
  ]) {
    const query=(db,sql) => run(['exec',container,'psql','-U',user,'-d',db,'-t','-A','-v','ON_ERROR_STOP=1','-c',sql]);
    try {
      const available=query('postgres','SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY datname').split(/\r?\n/);
      result.databases[container]={available, protected:{}};
      for (const db of names) {
        if (!available.includes(db)) { result.databases[container].protected[db]={absent:true}; continue; }
        const tables=query(db,"SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename IN ('restaurants','menu_items','dining_sessions','bills','payments','receipts','guest_credentials','_prisma_migrations','test_records') ORDER BY tablename").split(/\r?\n/).filter(Boolean);
        const fingerprints={};
        for (const table of tables) {
          const id=table==='_prisma_migrations'?'id':'id';
          fingerprints[table]=query(db,`BEGIN READ ONLY; SELECT count(*)::text || '|' || coalesce(md5(string_agg(to_jsonb(t)::text,'|' ORDER BY ${id})),'empty') FROM ${table} t; COMMIT;`).split(/\r?\n/).find((line) => /^\d+\|/.test(line));
        }
        result.databases[container].protected[db]={fingerprints};
      }
    } catch (e) { result.databases[container]={error:String(e.stderr || e.message)}; }
  }
} catch (e) { result.error=e.message; }
writeFileSync(path.join(root,'docs/milestones/M2F_FINAL_INDEPENDENT_CLOSURE/evidence',label+'-inventory.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
