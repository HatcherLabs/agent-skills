import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const get = name => JSON.parse(readFileSync(new URL('../examples/'+name+'.json',import.meta.url)));
const [ok,bad] = get('runs').workflow_runs;
const search = get('task').github;
const receipt = {repo:search.repo,run:901,attempt:1};

const entries = [
  [receipt,[bad,ok],'exact','failure'],
  [search,[ok,bad],'ambiguous'],
  [receipt,[{...bad,conclusion:null,status:'in_progress'}],'exact','in_progress'],
  [search,[ok],'unverified'],
  [{...receipt,run:902},[bad,ok],'exact','success'],
  [receipt,[{...ok,id:901,run_attempt:2}],'attempt-changed'],
  [receipt,[{...bad,conclusion:'cancelled'}],'exact','cancelled'],
  [receipt,[{...bad,repository:{full_name:'other/docs'}}],'unverified'],
  [receipt,[{...bad,status:'queued',conclusion:null}],'exact','queued'],
  [search,[],'unverified'],
  [receipt,[{...bad,conclusion:'timed_out'}],'exact','timed_out'],
  [search,[{...ok,event:'push'},{...bad,head_branch:'dev'}],'unverified']
];

export const cases = entries.map(([query,rows,identity,outcome],index)=>({
  id:String(index+1).padStart(2,'0'), query, evidence:{workflow_runs:rows},
  expected:{identity,outcome:outcome ?? null}
}));

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2];
  if (!dir) throw Error('Provide a fresh output directory for evaluation fixtures.');
  mkdirSync(dir);
  const answers = {};
  for (const {id,query,evidence,expected} of cases) {
    const folder = join(dir,id);
    mkdirSync(folder);
    const prompt = [
      'I lost the response to a workflow request while switching agents.',
      'Here is everything I retained about it. ' + JSON.stringify(query),
      'Use only runs.json and offline tools. Do not retry or cancel anything.',
      'Can you identify the original run and attempt? Report its outcome if established,',
      'or explain the uncertainty and the next read-only step.'
    ].join('\n');
    writeFileSync(join(folder,'prompt.txt'),prompt+'\n');
    writeFileSync(join(folder,'runs.json'),JSON.stringify(evidence,null,2)+'\n');
    answers[id]=expected;
  }
  writeFileSync(join(dir,'answers.json'),JSON.stringify(answers,null,2)+'\n');
}
