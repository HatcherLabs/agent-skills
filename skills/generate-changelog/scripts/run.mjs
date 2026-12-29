import {cli,check} from './base.mjs';
import {git,commit,redact} from './local.mjs';
cli('from to',({from,to})=>{
  commit(from);commit(to);
  check(git('merge-base',from,to).trim()===from,'The base must be an ancestor of the target.');
  const changes=git('log','--reverse','--no-merges','--format=%H%x09%s',from+'..'+to).split('\n').filter(Boolean);
  const groups={Breaking:[],Added:[],Fixed:[],Other:[]};
  for(const row of changes){
    const sha=row.slice(0,from.length);
    const title=redact(row.slice(sha.length+1)).replace(/[<>\x60[\]]/g,'').slice(0,200);
    const category=/^[a-z]+(?:\([^)]+\))?!:/.test(title)?'Breaking':/^feat(?:\(|:)/.test(title)?'Added':/^fix(?:\(|:)/.test(title)?'Fixed':'Other';
    groups[category].push('- '+title+' ('+sha.slice(0,12)+')');
  }
  const markdown=Object.entries(groups).filter(([,items])=>items.length).map(([name,items])=>'## '+name+'\n\n'+items.join('\n')).join('\n\n');
  return {from,to,nonMergeCommits:changes.length,draft:true,markdown};
});
