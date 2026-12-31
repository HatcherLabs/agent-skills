import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {read} from '../core/base.mjs';
import {commitStatus} from '../core/status.mjs';

const fixture=()=>read('examples/commit.json');
const query={repo:'example/docs',sha:fixture().data.repository.object.oid};
const simulate=edit=>commitStatus(query,{live:true},()=>{
  const doc=fixture();
  const repo=doc.data.repository;
  edit(repo.object.statusCheckRollup.contexts,repo,doc);
  return doc;
});

test('the installed CLI preserves conflicting evidence from an offline snapshot',()=>{
  const result=JSON.parse(execFileSync(process.execPath,['skills/check-commit-status/scripts/check.mjs',
    '--input','examples/commit.json','--repo',query.repo,'--sha',query.sha]));
  assert.equal(result.source,'snapshot');
  assert.equal(result.state,'FAILURE');
  assert.deepEqual(result.contexts.map(c=>[c.type,c.state]),[['status','SUCCESS'],['check','FAILURE']]);
});
test('unknown is distinct from failure or success',()=>{
  assert.equal(simulate((_,r)=>r.object.statusCheckRollup=null).reason,'no-checks');
  assert.equal(commitStatus(query,{live:true},()=>{throw Error('offline');}).state,'UNKNOWN');
  assert.equal(simulate((_,r,d)=>d.errors=[{}]).reason,'incomplete-response');
  assert.equal(simulate(c=>c.nodes[1].conclusion=null).state,'UNKNOWN');
});
test('a different repository or revision cannot satisfy the lookup',()=>{
  assert.equal(simulate((_,r)=>r.nameWithOwner='other/docs').reason,'repository-unconfirmed');
  assert.equal(simulate((_,r)=>r.object.oid='f'.repeat(40)).reason,'commit-unconfirmed');
});
test('GitHub combined result covers omitted jobs even when visible jobs pass',()=>{
  const report=simulate(c=>{c.nodes.pop(); c.pageInfo.hasNextPage=true;});
  assert.equal(report.omitted,1);
  assert.equal(report.state,'FAILURE');
  assert.equal(simulate(c=>c.nodes.pop()).state,'UNKNOWN');
});
test('ongoing and successful checks remain distinct',()=>{
  const report=simulate((c,r)=>{
    r.object.statusCheckRollup.state='PENDING';
    Object.assign(c.nodes[1],{status:'IN_PROGRESS',conclusion:null});
  });
  assert.equal(report.state,'PENDING');
  assert.equal(report.contexts[1].state,'IN_PROGRESS');
  assert.equal(simulate((c,r)=>{
    r.object.statusCheckRollup.state='SUCCESS';
    c.nodes[1].conclusion='SUCCESS';
  }).state,'SUCCESS');
});
test('validate revision and evidence source before invoking GitHub',()=>{
  const unexpected=()=>assert.fail('unexpected call');
  for(const opt of [{},{input:'a',live:true}]) assert.throws(()=>commitStatus(query,opt,unexpected),/one evidence/);
  assert.throws(()=>commitStatus({...query,sha:'main'},{live:true},unexpected),/lowercase/);
});

test('missing rollup uses exact workflow evidence and never infers green',()=>{
  const doc=fixture();
  doc.data.repository.object.statusCheckRollup=null;
  const run={name:'CI',id:42,head_sha:query.sha,repository:{full_name:query.repo},status:'completed',conclusion:'action_required'};
  const check=(patch={},n=1)=>commitStatus(query,{live:true},()=>doc,()=>({total_count:n,workflow_runs:[{...run,...patch}]}));
  assert.equal(check().state,'ACTION_REQUIRED');
  assert.equal(check({head_sha:'f'.repeat(40)}).state,'UNKNOWN');
  assert.equal(check({repository:{full_name:'x/y'}}).state,'UNKNOWN');
  assert.equal(check({},2).reason,'incomplete-response');
  assert.equal(check({conclusion:'success'}).state,'UNKNOWN');
});

test('missing rollup reports action_required regardless of workflow run order',()=>{
  const doc=fixture();
  doc.data.repository.object.statusCheckRollup=null;
  const ok={name:'Build',id:101,head_sha:query.sha,repository:{full_name:query.repo},status:'completed',conclusion:'success'};
  const blocked={name:'Approve',id:202,head_sha:query.sha,repository:{full_name:query.repo},status:'completed',conclusion:'action_required'};
  for(const workflow_runs of [[ok,blocked],[blocked,ok]]){
    const report=commitStatus(query,{live:true},()=>doc,()=>({total_count:2,workflow_runs}));
    assert.equal(report.state,'ACTION_REQUIRED');
    assert.equal(report.reason,'workflow-action-required');
    assert.equal(report.contexts.length,2);
    const byUrl=(a,b)=>a.url.localeCompare(b.url);
    assert.deepEqual(
      report.contexts.map(c=>({type:c.type,name:c.name,state:c.state,url:c.url})).sort(byUrl),
      workflow_runs.map(r=>({
        type:'workflow',
        name:r.name,
        state:r.conclusion.toUpperCase(),
        url:'https://github.com/'+query.repo+'/actions/runs/'+r.id
      })).sort(byUrl)
    );
  }
});

test('missing rollup preserves cancelled, timed-out and failed workflow conclusions',()=>{
  const cases=[
    {conclusion:'cancelled',expected:'CANCELLED',id:301},
    {conclusion:'timed_out',expected:'TIMED_OUT',id:302},
    {conclusion:'failure',expected:'FAILURE',id:303}
  ];

  for(const {conclusion,expected,id} of cases){
    const doc=fixture();
    doc.data.repository.object.statusCheckRollup=null;

    const run={
      name:'CI',
      id,
      head_sha:query.sha,
      repository:{full_name:query.repo},
      status:'completed',
      conclusion
    };

    const report=commitStatus(
      query,
      {live:true},
      ()=>doc,
      ()=>({total_count:1,workflow_runs:[run]})
    );

    assert.equal(report.state,'UNKNOWN');
    assert.equal(report.reason,'missing-rollup');
    assert.equal(report.contexts.length,1);
    assert.equal(report.contexts[0].type,'workflow');
    assert.equal(report.contexts[0].state,expected);
    assert.equal(
      report.contexts[0].url,
      `https://github.com/${query.repo}/actions/runs/${id}`
    );
  }
});
