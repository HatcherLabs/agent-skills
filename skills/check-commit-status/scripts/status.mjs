import {execFileSync} from 'node:child_process';
import {check,read} from './base.mjs';

const query = `query($owner:String!, $name:String!, $sha:GitObjectID!) {
  repository(owner:$owner, name:$name) {
    nameWithOwner
    object(oid:$sha) { ... on Commit {
      oid
      statusCheckRollup {
        state
        contexts(first:100) {
          totalCount
          pageInfo { hasNextPage }
          nodes {
            __typename
            ... on StatusContext { context state }
            ... on CheckRun { name status conclusion }
          }
        }
      }
    } }
  }
}`;

function lookup({repo,sha}) {
  const [owner,name]=repo.split('/');
  const input=JSON.stringify({query,variables:{owner,name,sha}});
  return JSON.parse(execFileSync('gh',['api','--hostname','github.com','graphql','--input','-'],{
    input,timeout:20000,maxBuffer:8_388_608,windowsHide:true,stdio:['pipe','pipe','pipe']
  }));
}

const states=new Set(['ERROR','FAILURE','EXPECTED','PENDING','SUCCESS']);
const running=new Set(['IN_PROGRESS','PENDING','QUEUED','REQUESTED','WAITING']);
const conclusions=new Set(['ACTION_REQUIRED','CANCELLED','FAILURE','NEUTRAL','SKIPPED',
  'STALE','STARTUP_FAILURE','SUCCESS','TIMED_OUT']);

function describe(n) {
  const valid=s=>typeof s==='string' && s.trim() && !/[\p{Cc}\p{Cf}]/u.test(s);
  if(n?.__typename==='StatusContext' && valid(n.context) && states.has(n.state))
    return {type:'status',name:n.context,state:n.state};
  if(n?.__typename==='CheckRun' && valid(n.name)) {
    if(n.status==='COMPLETED' && conclusions.has(n.conclusion))
      return {type:'check',name:n.name,state:n.conclusion};
    if(running.has(n.status) && n.conclusion===null)
      return {type:'check',name:n.name,state:n.status};
  }
  return null;
}

export function commitStatus({repo,sha},{live,input},fetch=lookup) {
  check(typeof repo==='string' && /^[\w-]+\/[\w.-]+$/.test(repo) && !/\/\.{1,2}$/.test(repo),
    'Use a GitHub owner/repository.');
  check(typeof sha==='string' && /^[a-f0-9]{40}$/.test(sha),'Use a full lowercase GitHub commit SHA.');
  check(Boolean(live)!==Boolean(input),'Choose one evidence source, --input FILE or --live.');
  const info={repo,sha,source:live?'github.com':'snapshot',url:'https://github.com/'+repo+'/commit/'+sha};
  const unknown=reason=>({...info,state:'UNKNOWN',reason,contexts:[]});
  let response;
  if(input) response=read(input);
  else {
    try { response=fetch({repo,sha}); }
    catch {return unknown('github-unavailable');}
  }
  if(response?.errors!=null && (!Array.isArray(response.errors)||response.errors.length))
    return unknown('incomplete-response');
  const r=response?.data?.repository;
  if(typeof r?.nameWithOwner!=='string'||r.nameWithOwner.toLowerCase()!==repo.toLowerCase())
    return unknown('repository-unconfirmed');
  if(r.object?.oid!==sha) return unknown('commit-unconfirmed');
  const rollup=r.object.statusCheckRollup;
  if(rollup===null) return unknown('no-checks');
  const c=rollup?.contexts;
  if(!states.has(rollup?.state)||!Array.isArray(c?.nodes)||c.nodes.length>100||
     !Number.isSafeInteger(c.totalCount)||c.totalCount<c.nodes.length||
     c.pageInfo?.hasNextPage!==(c.totalCount>c.nodes.length)) return unknown('incomplete-response');
  if(!c.nodes.length) return unknown(c.totalCount?'incomplete-response':'no-checks');
  const contexts=c.nodes.map(describe);
  if(contexts.includes(null)) return unknown('incomplete-response');
  // GitHub calculates the state across all pages. Never infer it from one job.
  return {...info,state:rollup.state,total:c.totalCount,omitted:c.totalCount-contexts.length,contexts};
}
