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

function workflows({repo,sha}){
  return JSON.parse(execFileSync('gh',['api','--hostname','github.com',
    'repos/'+repo+'/actions/runs?head_sha='+sha+'&per_page=100'],{
    timeout:20000,maxBuffer:8_388_608,windowsHide:true,stdio:['ignore','pipe','pipe']
  }));
}

export function commitStatus({repo,sha},{live,input},fetch=lookup,runs=fetch===lookup?workflows:null) {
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
  function fallback(){
    let results;
    try{ results=input?response.actions:runs?.({repo,sha}); }
    catch{return unknown('actions-unavailable');}
    const list=results?.workflow_runs;
    if(!Array.isArray(list)||!list.length)return unknown('no-checks');
    if(list.length>100||results.total_count!==list.length)return unknown('incomplete-response');
    const contexts=[];
    for(const run of list){
      if(run?.head_sha!==sha||run.repository?.full_name?.toLowerCase?.()!==repo.toLowerCase()
        ||!Number.isSafeInteger(run.id)||run.id<=0)return unknown('unverified-workflow');
      const context=describe({__typename:'CheckRun',name:run.name,
        status:String(run.status).toUpperCase(),conclusion:run.conclusion===null?null:String(run.conclusion).toUpperCase()});
      if(!context)return unknown('incomplete-response');
      contexts.push({...context,type:'workflow',url:'https://github.com/'+repo+'/actions/runs/'+run.id});
    }
    const blocked=contexts.some(row=>row.state==='ACTION_REQUIRED');
    return {...info,state:blocked?'ACTION_REQUIRED':'UNKNOWN',reason:blocked?'workflow-action-required':'missing-rollup',
      total:contexts.length,omitted:0,contexts};
  }
  if(rollup===null) return fallback();
  const c=rollup?.contexts;
  if(!states.has(rollup?.state)||!Array.isArray(c?.nodes)||c.nodes.length>100||
     !Number.isSafeInteger(c.totalCount)||c.totalCount<c.nodes.length||
     c.pageInfo?.hasNextPage!==(c.totalCount>c.nodes.length)) return unknown('incomplete-response');
  if(!c.nodes.length) return c.totalCount?unknown('incomplete-response'):fallback();
  const contexts=c.nodes.map(describe);
  if(contexts.includes(null)) return unknown('incomplete-response');
  // GitHub calculates the state across all pages. Never infer it from one job.
  return {...info,state:rollup.state,total:c.totalCount,omitted:c.totalCount-contexts.length,contexts};
}
