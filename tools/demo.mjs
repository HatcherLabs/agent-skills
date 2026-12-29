import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

const {github:q} = JSON.parse(readFileSync('examples/task.json'));
const recover = (...args) => JSON.parse(execFileSync(process.execPath,[
  'skills/recover-github-run/scripts/recover.mjs','--input','examples/runs.json',
  '--repo',q.repo,...args
]));
const search = recover('--workflow',String(q.workflow),'--sha',q.sha,'--branch',q.branch);
console.log('Lost receipt  /  ' + q.repo + '  /  ' + q.branch + '  /  ' + q.sha.slice(0,8));
console.log('Identity      ' + search.identity.toUpperCase());
for (const r of search.candidates) console.log('Run #' + r.run + '      ' + r.conclusion);
console.log('Next          Find the original run ID. No retry.');
const original = recover('--run','901','--attempt','1');
console.log('');
console.log('Receipt found in the example  /  run #901');
console.log('Identity      ' + original.identity.toUpperCase());
console.log('Conclusion    ' + original.candidates[0].conclusion);
console.log('Retry         No authorization transferred');
