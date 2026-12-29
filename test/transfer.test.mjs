import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {validateTask} from '../core/state.mjs';
import {read} from '../core/base.mjs';

const draft=resolve('examples/task.json'), input=resolve('examples/runs.json');
const task=read(draft);

function setup(t) {
  const base=mkdtempSync(join(tmpdir(),'hatcher tests '));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const cwd=join(base,'project');
  mkdirSync(cwd);
  const out=join(base,'private'), from=join(out,'handoff.json');
  const write=(file,content)=>writeFileSync(join(cwd,file),content);
  const git=(...args)=>execFileSync('git',['-c','user.name=Demo','-c','user.email=demo@example.org',
    '-c','commit.gpgSign=false','-c','core.hooksPath=' + join(base,'no-hooks'),...args],{cwd});
  git('init','-q','-b','main');
  write('thing.txt','original\n');
  git('add','thing.txt');
  git('commit','-qm','Initial fixture');
  function cli(script,args,dir=cwd,expected=0) {
    const result=spawnSync(process.execPath,[resolve('skills',script),...args],
      {cwd:dir,encoding:'utf8',windowsHide:true});
    assert.equal(result.status,expected,result.stderr);
    return expected ? result.stderr : JSON.parse(result.stdout);
  }
  const save=(dest=out,code=0)=>cli('save-task-state/scripts/save.mjs',
    ['--draft',draft,...(dest ? ['--out',dest] : [])],cwd,code);
  const resume=(args=[],dir=cwd,code=0)=>cli('resume-task/scripts/resume.mjs',
    ['--from',from,...args],dir,code);
  return {base,cwd,out,write,git,save,resume,from,cli};
}

test('preview, exclusive save and offline resume through standalone skill scripts',t=>{
  const {out,save,resume,from,cwd,cli}=setup(t);
  assert.equal(save(null).mode,'preview');
  assert.ok(!existsSync(out));
  assert.equal(save().mode,'saved');
  assert.match(readFileSync(join(out,'HANDOFF.md'),'utf8'),/browser test failed/);
  const before=readFileSync(from,'utf8');
  assert.ok(!before.includes(cwd));
  save(out,2);
  assert.equal(readFileSync(from,'utf8'),before);
  save(join(cwd,'nested'),2);
  const local=resume();
  assert.equal(local.workspace,'matched');
  assert.equal(local.github.identity,'unchecked');
  assert.equal(local.authorizationTransferred,false);
  const both=resume(['--input',input]);
  assert.equal(both.github.identity,'ambiguous');
  assert.deepEqual(both.reportedNotes.checks,task.checks);
  const direct=cli('recover-github-run/scripts/recover.mjs',['--repo',task.github.repo,'--run','901','--input',input]);
  assert.equal(direct.identity,'exact');
  assert.equal(direct.candidates[0].conclusion,'failure');
});

test('detect edits, ignored files, deletion, staging, branch, revision and location',t=>{
  const {base,write,save,resume,git,cwd}=setup(t);
  write('.gitignore','ignored.tmp\n');
  write('new.txt','one');
  write('thing.txt','modified');
  save();
  write('ignored.tmp','x');
  assert.equal(resume().workspace,'matched');
  write('new.txt','two');
  assert.deepEqual(resume().changes,['localFiles']);
  write('new.txt','one');
  write('thing.txt','modified again');
  assert.deepEqual(resume().changes,['localFiles']);
  rmSync(join(cwd,'thing.txt'));
  assert.deepEqual(resume().changes,['localFiles']);
  write('thing.txt','modified');
  git('add','thing.txt');
  assert.ok(resume().changes.includes('index'));
  git('switch','-qc','other');
  assert.ok(resume().changes.includes('branch'));
  git('commit','-qm','new revision');
  assert.ok(resume().changes.includes('head'));
  const other=join(base,'other');
  git('worktree','add','--quiet','--detach',other,'HEAD');
  assert.ok(resume([],other).changes.includes('location'));
});

test('malformed or unsupported handoffs fail before a lookup',t=>{
  const {save,resume,from,cwd}=setup(t);
  save();
  const file=read(from);
  writeFileSync(from,JSON.stringify({...file,format:'unknown'}));
  resume(['--live'],cwd,2);
  writeFileSync(from,'{');
  resume([],cwd,2);
});

test('reject unexpected draft fields, invalid IDs and common sensitive patterns',()=>{
  for (const patch of [
    {transcript:'private'}, {goal:'token=fixture'}, {goal:'a\nb'}, {next:''},
    {github:{repo:'example/docs',run:-1}},{github:{...task.github,extra:'x'}},
    {checks:['Bearer synthetic']}, {decisions:null}
  ]) assert.throws(()=>validateTask({...task,...patch}));
});
