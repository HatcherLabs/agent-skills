import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'skills release '));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.org','-c','commit.gpgSign=false','-c','core.hooksPath='+join(dir,'empty'),...args],{cwd:dir,encoding:'utf8'}).trim();
  const run=(name,...args)=>JSON.parse(execFileSync(process.execPath,[resolve('skills',name,'scripts',name==='pr-reviewer'?'inspect.mjs':'run.mjs'),...args],{cwd:dir,stdio:'pipe'}));
  git('init','-qb','main');
  writeFileSync(join(dir,'test.py'),'assert 1');
  git('add','.');git('commit','-qm','initial');git('tag','v1');
  return {dir,git,run,sha:git('rev-parse','HEAD')};
}
test('test review and local release drift after a clean commit',t=>{
  const {dir,git,run,sha}=fixture(t);
  assert.equal(run('release-drift','--tag','v1').relationship,'same');
  writeFileSync(join(dir,'test.py'),'pass');git('commit','-qam','test edit');
  assert.equal(run('review-test-changes','--baseline',sha).committed.tests,1);
  assert.equal(run('release-drift','--tag','v1').ahead,1);
  assert.throws(()=>run('release-drift','--tag','--bad'));
});
test('rename with spaces is a single dirty entry',t=>{
  const {git,run}=fixture(t);
  git('mv','test.py','new test.py');
  const result=run('pr-reviewer','--base','main');
  assert.equal(result.dirty.length,1);
  assert.deepEqual(result.renames,[{from:'test.py',to:'new test.py',status:'R '}]);
});
test('a later edit invalidates evidence and handoff readiness',async t=>{
  const {dir,run,sha}=fixture(t);
  const file=join(dir,'record.json');
  writeFileSync(join(dir,'.git','info','exclude'),'record.json\n');
  const src="import {capture} from '"+new URL('../core/state.mjs',import.meta.url).href+"'; console.log(JSON.stringify(capture({goal:'x',next:'check',checks:[],decisions:[]})))";
  writeFileSync(file,execFileSync(process.execPath,['--input-type=module','-e',src],{cwd:dir}));
  assert.equal(run('verify-test-evidence','--from',file).evidence,'unverified');
  writeFileSync(join(dir,'x.txt'),'edit');
  assert.equal(run('verify-test-evidence','--from',file,'--baseline',sha).evidence,'recheck');
  assert.deepEqual(run('handoff-readiness','--from',file).warnings,['workspace-changed','missing-reported-checks']);
});
test('CI groups repeated symptoms, keeps line numbers and masks credentials',t=>{
  const {dir,run}=fixture(t);
  const file=join(dir,'ci.log');
  writeFileSync(file,'0 errors\n[unit] FAIL example\nFAIL example\nERROR password=private-example\n');
  const r=run('ci-failure-summary','--input',file);
  assert.equal(r.total,3);assert.equal(r.groups[0].line,2);assert.equal(r.groups[0].count,2);
  assert.doesNotMatch(JSON.stringify(r),/private-example/);
  writeFileSync(file,'0 failures\n');
  assert.equal(run('ci-failure-summary','--input',file).status,'inconclusive');
});
