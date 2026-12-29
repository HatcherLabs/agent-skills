import test from 'node:test';
import assert from 'node:assert/strict';
import {read} from '../core/base.mjs';
import {decide, fromFlags, recover} from '../core/github.mjs';

const search = read('examples/task.json').github;
const runs = read('examples/runs.json');
const [success, failure] = runs.workflow_runs;
const exact = {repo:search.repo,run:901,attempt:1};

const cases = [
  ['failed exact run', exact, runs, 'exact', 'failure'],
  ['successful exact run', {...exact,run:902}, runs, 'exact', 'success'],
  ['still running', exact, {...failure,status:'in_progress',conclusion:null}, 'exact', null],
  ['cancelled', exact, {...failure,conclusion:'cancelled'}, 'exact', 'cancelled'],
  ['queued', exact, {...failure,status:'queued',conclusion:null}, 'exact', null],
  ['changed attempt', exact, {...failure,run_attempt:2}, 'attempt-changed', 'failure'],
  ['conflicting candidates', search, runs, 'ambiguous', 'success'],
  ['single candidate without a receipt', search, success, 'unverified', 'success'],
  ['empty search', search, {workflow_runs:[]}, 'unverified'],
  ['different repo', {...exact,repo:'example/other'}, failure, 'unverified'],
  ['another dispatch event', search, {...failure,event:'push'}, 'unverified'],
  ['missing run ID in evidence', exact, success, 'unverified'],
  ['inconsistent conclusion', exact, {...failure,status:'queued'}, 'unverified'],
  ['duplicate IDs', exact, {workflow_runs:[failure,failure]}, 'unverified'],
  ['wrong commit', search, {...failure,head_sha:'a'.repeat(40)}, 'unverified'],
  ['wrong ref', search, {...failure,head_branch:'staging'}, 'unverified'],
  ['different workflow', search, {...failure,workflow_id:22}, 'unverified']
];

for (const [label,query,data,expected,conclusion] of cases) {
  test(label, () => {
    const result = recover(query,{live:true},() => data);
    assert.equal(result.identity, expected);
    assert.equal(result.candidates[0]?.conclusion,conclusion);
    assert.equal(result.retryAuthorized,false);
  });
}

test('ambiguity survives reversed order and retains both outcomes', () => {
  const d = decide(search, {workflow_runs:[failure,success]});
  assert.equal(d.identity,'ambiguous');
  assert.deepEqual(d.candidates.map(c=>c.conclusion),['failure','success']);
});

test('GitHub unavailable does not imply that the workflow failed', () => {
  const d = recover(exact,{live:true},()=>{throw Error('denied')});
  assert.equal(d.reason,'github-unavailable');
  assert.equal(d.identity,'unverified');
});

test('URL and conflicting flags', () => {
  const run = 'https://github.com/example/docs/actions/runs/901/attempts/1';
  const parsed = fromFlags({run});
  assert.equal(parsed.attempt,1);
  assert.equal(parsed.repo,exact.repo);
  assert.equal(parsed.run,901);
  assert.throws(()=>fromFlags({run,attempt:'2'}));
  assert.throws(()=>fromFlags({run,repo:'example/other'}));
  assert.throws(()=>fromFlags({run,workflow:'17'}));
  assert.throws(()=>fromFlags({run:run.replace('github.com','example.com')}));
  assert.throws(()=>fromFlags({repo:search.repo,run:'1e2'}));
  assert.throws(()=>fromFlags({repo:search.repo,run:'9007199254740993'}));
});

test('offline evidence cannot fall through to a network request', () => {
  let count = 0;
  const fn = () => { count++ };
  assert.throws(()=>recover(exact,{},fn));
  assert.throws(()=>recover(exact,{live:true,input:'example.json'},fn));
  const result = recover(exact,{input:'examples/runs.json'},fn);
  assert.equal(result.source,'snapshot');
  assert.equal(count,0);
});
