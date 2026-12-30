import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join} from 'node:path';

test('installed contribution tools inspect fixtures without mutating Git',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'skills-'));
  t.after(()=>rmSync(cwd,{recursive:true,force:true}));
  const run=(name,...args)=>JSON.parse(execFileSync(process.execPath,[resolve('skills',name,'scripts/inspect.mjs'),...args],{cwd}));
  const file=join(cwd,'input');
  writeFileSync(file,'ok\nFAIL example.test.js\n');
  assert.equal(run('fix-failing-tests','--input',file).failures[0].line,2);
  writeFileSync(file,JSON.stringify([{number:2,comments:[{author:{login:'ci[bot]'}},{author:{login:'ada'}}]}]));
  const [pr]=run('pr-inbox','--input',file);
  assert.deepEqual([pr.bots,pr.feedback[0].author,pr.checks[0]],[1,'ada','UNKNOWN']);
  writeFileSync(file,JSON.stringify([{
    number:3,
    comments:[
      {author:{login:'undated'}},
      {author:{login:'invalid'},createdAt:'not-a-date'}
    ],
    reviews:[{author:{login:'dated'},submittedAt:'2026-01-02T03:04:05Z'}]
  }]));
  const [mixed]=run('pr-inbox','--input',file);
  assert.deepEqual(mixed.feedback.map(item=>item.author),['dated','undated','invalid']);
  writeFileSync(file,JSON.stringify({repository:{archived:true},title:'parser skips zero',pulls:[{number:8,title:'handle zero in parser'}]}));
  assert.deepEqual(run('oss-contributor','--input',file),{settings:'blocked-or-unknown',overlap:[8]});
  const repository={has_pull_requests:true,pull_request_creation_policy:'all',archived:false,disabled:false};
  const input={repository,title:'parser skips zero',pulls:[{number:8,title:'handle zero in parser'},{number:9,title:'update parser docs'}]};
  writeFileSync(file,JSON.stringify(input));
  assert.deepEqual(run('oss-contributor','--input',file),{settings:'review-policy',overlap:[8]});
  repository.pull_request_creation_policy='collaborators_only';
  writeFileSync(file,JSON.stringify(input));
  assert.deepEqual(run('oss-contributor','--input',file),{settings:'blocked-or-unknown',overlap:[8]});
  const git=(...args)=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.com',...args],{cwd,stdio:'pipe'});
  git('init','-b','main');
  function commit(value){writeFileSync(file,value);git('add','input');git('commit','-m',value);}
  commit('base');git('switch','-c','feature');commit('left');
  assert.deepEqual(run('pr-reviewer','--base','main').files,['input']);
  git('switch','main');commit('right');
  assert.throws(()=>git('merge','feature'));
  const before=git('ls-files','-u');
  assert.deepEqual(Object.keys(run('merge-conflict-helper').conflicts[0].stages),['1','2','3']);
  assert.deepEqual(git('ls-files','-u'),before);
});
