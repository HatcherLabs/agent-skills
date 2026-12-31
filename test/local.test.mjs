import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {tmpdir} from 'node:os';

function fixture(t){
  const cwd=mkdtempSync(join(tmpdir(),'skills demo '));
  t.after(()=>rmSync(cwd,{recursive:true,force:true}));
  const write=(name,body)=>{
    const file=join(cwd,name);
    mkdirSync(dirname(file),{recursive:true});
    writeFileSync(file,typeof body==='string'?body:JSON.stringify(body));
  };
  const git=(...args)=>execFileSync('git',['-c','user.name=Demo','-c','user.email=demo@example.org','-c','commit.gpgSign=false','-c','core.hooksPath='+join(cwd,'unused'),...args],{cwd,encoding:'utf8'}).trim();
  const run=(name,args=[],code=0)=>{
    const p=spawnSync(process.execPath,[resolve('skills',name,'scripts/run.mjs'),...args],{cwd,encoding:'utf8'});
    assert.equal(p.status,code,p.stderr);
    return code?p.stderr:JSON.parse(p.stdout);
  };
  return {write,git,run};
}

test('compressor keeps numbered constraints, filters credentials and fits a budget',t=>{
  const {run,write}=fixture(t);
  write('notes.txt','Repair exports\nDo not change routing\napi_key=fixture\n'+'old note\n'.repeat(200)+'Next step is to check CSV');
  const r=run('context-compressor',['--input','notes.txt','--limit','500']);
  assert.match(r.brief,/\[2\] Do not change routing/);
  assert.match(r.brief,/\[204\] Next step/);
  assert.doesNotMatch(r.brief,/fixture/);
  assert.ok(r.omitted>150 && r.brief.length<=500);
});

test('debug helper ignores clean summaries and keeps the next error on line three',t=>{
  const {run,write}=fixture(t);
  const summary='0 errors\nno failures\n';
  const inspect=()=>run('debug-session',['--input','session.log']);
  write('session.log',summary);
  const clean=inspect();
  assert.equal(clean.matched,0);
  assert.deepEqual(clean.groups,[]);
  assert.equal(clean.first,null);

  write('session.log',summary+'ERROR loading fixture\n');
  const result=inspect();
  assert.equal(result.matched,1);
  assert.equal(result.groups.length,1);
  assert.equal(result.first.first,3);
  assert.equal(result.first.excerpt,'ERROR loading fixture');

  write('session.log','no error\n0 failure\n');
  assert.equal(inspect().matched,0);
});

test('debug helper preserves first occurrence and groups repeated attempts',t=>{
  const {run}=fixture(t);
  const r=run('debug-session',['--input',resolve('examples/session.txt')]);
  assert.equal(r.matched,2);assert.equal(r.groups[0].count,2);
  assert.equal(r.first.first,4);assert.equal(r.groups[0].last,5);
});

test('npm inventory distinguishes drift, absent records and locked versions offline',t=>{
  const {write,run}=fixture(t);
  write('package.json',{dependencies:{demo:'^2',other:'1',unknown:'2'}});
  assert.equal(run('dependency-audit').dependencies[0].state,'no-lock-evidence');
  write('package-lock.json',{lockfileVersion:3,packages:{'':{dependencies:{demo:'^1',other:'1',unknown:'2'}},'node_modules/other':{version:'1.0.0'}}});
  const r=run('dependency-audit');
  assert.deepEqual(r.dependencies.map(x=>x.state),['declaration-drift','recorded','missing-resolution']);
  assert.equal(r.dependencies[1].locked,'1.0.0');
});

test('npm inventory distinguishes a scoped workspace link from a missing resolution',t=>{
  const {write,run}=fixture(t);
  const dependencies={'@demo/ui':'*'};
  write('package.json',{dependencies});
  const packages={
    '':{dependencies},
    'node_modules/@demo/ui':{link:true,resolved:'packages/ui'},
    'packages/ui':{name:'@demo/ui',version:'1.0.0'}
  };
  write('package-lock.json',{lockfileVersion:3,packages});
  const [linked]=run('dependency-audit').dependencies;
  assert.equal(linked.name,'@demo/ui');
  assert.equal(linked.state,'workspace-link');
  assert.equal(linked.locked,null);

  delete packages['node_modules/@demo/ui'];
  write('package-lock.json',{lockfileVersion:3,packages});
  assert.equal(run('dependency-audit').dependencies[0].state,'missing-resolution');
});

test('npm inventory keeps both optional and peer declarations for the same package',t=>{
  const {write,run}=fixture(t);
  write('package.json',{
    optionalDependencies:{'shared-pkg':'^1.0.0'},
    peerDependencies:{'shared-pkg':'^2.0.0'}
  });
  write('package-lock.json',{
    lockfileVersion:3,
    packages:{
      '':{
        optionalDependencies:{'shared-pkg':'^1.0.0'},
        peerDependencies:{'shared-pkg':'^1.0.0'}
      },
      'node_modules/shared-pkg':{version:'1.2.3'}
    }
  });
  const report=run('dependency-audit');
  assert.equal(report.direct,2);
  assert.equal(report.dependencies.length,2);
  const optional=report.dependencies.find(d=>d.section==='optionalDependencies');
  const peer=report.dependencies.find(d=>d.section==='peerDependencies');
  assert.equal(optional?.name,'shared-pkg');
  assert.equal(optional?.state,'recorded');
  assert.equal(optional?.locked,'1.2.3');
  assert.equal(peer?.name,'shared-pkg');
  assert.equal(peer?.state,'declaration-drift');
  assert.equal(peer?.locked,'1.2.3');
});

test('onboarding lists only tracked evidence and never executes npm scripts',t=>{
  const {write,run,git}=fixture(t);
  git('init','-q');write('package.json',{scripts:{test:'private command'}});write('README.md','Demo');
  git('add','README.md','package.json');write('main.js','untracked');
  const r=run('project-onboarding');
  assert.deepEqual(r.npmScripts,['test']);assert.deepEqual(r.entryPoints,[]);
  assert.doesNotMatch(JSON.stringify(r),/private command/);
});

test('onboarding recognizes tracked CommonJS entry points without executing them',t=>{
  const {write,run,git}=fixture(t);
  git('init','-q');
  write('main.mjs','throw new Error("must not run");');
  write('server.cjs','throw new Error("must not run");');
  write('src/index.cts','throw new Error("must not run");');
  write('index.cjsx','// invalid CommonJS JSX extension');
  write('app.ctsx','// invalid CommonJS TSX extension');
  write('notes.cjs','// unrelated file');
  write('cli.cts','// untracked entry point');
  git('add','main.mjs','server.cjs','src/index.cts','index.cjsx','app.ctsx','notes.cjs');
  const r=run('project-onboarding');
  assert.deepEqual(r.entryPoints,['main.mjs','server.cjs','src/index.cts']);
  assert.equal(r.entryPoints.includes('index.cjsx'),false);
  assert.equal(r.entryPoints.includes('app.ctsx'),false);
});

test('changelog separates a breaking CLI feature from an ordinary addition',t=>{
  const {git,run}=fixture(t);
  git('init','-q');
  git('commit','--allow-empty','-qm','base');
  const base=git('rev-parse','HEAD');
  const breaking='feat(cli)!: change output format';
  const added='feat: show progress';
  git('commit','--allow-empty','-qm',breaking);
  git('commit','--allow-empty','-qm',added);
  const head=git('rev-parse','HEAD');

  const {markdown,nonMergeCommits}=run('generate-changelog',['--from',base,'--to',head]);
  assert.equal(nonMergeCommits,2);
  const sections=markdown.split(/^## /m);
  for(const [heading,subject] of [['Breaking',breaking],['Added',added]]){
    assert.equal(markdown.split(subject).length-1,1,subject);
    assert.ok(sections.some(s=>s.startsWith(heading+'\n') && s.includes(subject)),heading);
  }
});

test('changelog reads breaking change footers without copying the body',t=>{
  const {git,run}=fixture(t);
  git('init','-q');
  git('commit','--allow-empty','-qm','base');
  const base=git('rev-parse','HEAD');
  const cases=[
    ['feat(api): rename field','BREAKING CHANGE: use new_name','Breaking'],
    ['fix: drop legacy flag','BREAKING-CHANGE: flag removed','Breaking'],
    ['feat(cli)!: change output','BREAKING CHANGE: output changed','Breaking'],
    ['feat: mention the phrase','This mentions BREAKING CHANGE: in ordinary prose.','Added'],
    ['feat: quoted example','The following is a literal example.\nBREAKING CHANGE: quoted phrase\nThis paragraph continues.','Added'],
    ['feat(api): rename again','Some explanation first.\n\nBREAKING CHANGE: use other_name','Breaking'],
    ['fix: drop another flag','Notes here.\n\nBREAKING-CHANGE: flag gone','Breaking'],
  ];
  for(const [subject,body] of cases)git('commit','--allow-empty','-qm',subject,'-m',body);
  const head=git('rev-parse','HEAD');

  const {markdown,nonMergeCommits}=run('generate-changelog',['--from',base,'--to',head]);
  assert.equal(nonMergeCommits,cases.length);
  const sections=markdown.split(/^## /m);
  for(const [subject,body,heading] of cases){
    assert.equal(markdown.split(subject).length-1,1,subject);
    assert.ok(sections.some(s=>s.startsWith(heading+'\n') && s.includes(subject)),heading);
    assert.equal(markdown.includes(body),false,body);
  }
});

test('changelog keeps separator bytes in a body inside one commit',t=>{
  const {git,run}=fixture(t);
  git('init','-q');
  git('commit','--allow-empty','-qm','base');
  const base=git('rev-parse','HEAD');
  const sentinel='sentinel-body-text';
  const body='before\x1e'+'a'.repeat(40)+'\x1ffeat: fake subject\x1e'+sentinel+'\x1fafter';
  git('commit','--allow-empty','-qm','feat: separator body','-m',body);
  const head=git('rev-parse','HEAD');

  const result=run('generate-changelog',['--from',base,'--to',head]);
  assert.equal(result.nonMergeCommits,1);
  assert.equal(result.markdown.split('feat: separator body').length-1,1);
  assert.match(result.markdown,/## Added/);
  assert.equal(result.markdown.includes(sentinel),false);
  assert.equal(result.markdown.includes('feat: fake subject'),false);

  git('commit','--allow-empty','-qm','fix: empty body');
  const emptyHead=git('rev-parse','HEAD');
  const empty=run('generate-changelog',['--from',head,'--to',emptyHead]);
  assert.equal(empty.nonMergeCommits,1);
  assert.match(empty.markdown,/## Fixed/);

  const none=run('generate-changelog',['--from',emptyHead,'--to',emptyHead]);
  assert.equal(none.nonMergeCommits,0);
  assert.equal(none.markdown,'');
});

test('release blockers and changelog use exact Git revisions without writes',t=>{
  const {write,run,git}=fixture(t);
  git('init','-q');write('a','1');git('add','a');git('commit','-qm','first');
  const base=git('rev-parse','HEAD');
  write('a','2');git('commit','-qam','fix: retain CSV header');
  const head=git('rev-parse','HEAD');
  const ready=run('release-readiness',['--sha',head]);
  assert.equal(ready.localState,'clean');assert.ok(ready.unverified.includes('ci'));
  write('b','untracked');
  assert.deepEqual(run('release-readiness',['--sha',base]).blockers,['revision-mismatch','local-changes']);
  const log=run('generate-changelog',['--from',base,'--to',head]);
  assert.match(log.markdown,/## Fixed/);assert.ok(log.markdown.includes(head.slice(0,12)));
  assert.equal(log.nonMergeCommits,1);
  run('generate-changelog',['--from',head,'--to',base],2);
  assert.equal(git('status','--porcelain'),'?? b');
});
