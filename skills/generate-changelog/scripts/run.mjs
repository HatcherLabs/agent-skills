import {cli,check} from './base.mjs';
import {git,commit,redact} from './local.mjs';

// A breaking footer counts only in the terminal footer block: the last
// paragraph of the body (or a footer-only body). Lines before it in that
// block must themselves be footers, so a quoted example inside ordinary
// prose does not count.
function breakingFooter(body){
  const block=body.replace(/\r\n?/g,'\n').trim().split(/\n[ \t]*\n/).at(-1);
  let footerOnly=true;
  for(const [index,line] of block.split('\n').entries()){
    if(/^BREAKING(?:-| )CHANGE:/.test(line))return footerOnly;
    const footer=/^[A-Za-z][A-Za-z0-9-]*(?::| #)/.test(line);
    const continuation=index>0 && /^\s/.test(line);
    if(!footer && !continuation)footerOnly=false;
  }
  return false;
}

cli('from to',({from,to})=>{
  commit(from);commit(to);
  check(git('merge-base',from,to).trim()===from,'The base must be an ancestor of the target.');
  // NUL-delimited fixed fields: SHA, subject, body per commit, with -z
  // terminating each commit in NUL. Body text (including 0x1e/0x1f) can
  // therefore never split into a pseudo-commit.
  const fields=git('log','--reverse','--no-merges','-z','--format=%H%x00%s%x00%b',from+'..'+to).split('\0');
  if(fields.at(-1)==='')fields.pop();
  check(fields.length%3===0,'Unexpected Git log output.');
  const changes=[];
  for(let i=0;i<fields.length;i+=3)changes.push(fields.slice(i,i+3));
  const groups={Breaking:[],Added:[],Fixed:[],Other:[]};
  for(const [sha,subject,body] of changes){
    const title=redact(subject).replace(/[<>\x60[\]]/g,'').slice(0,200);
    const category=breakingFooter(body)||/^[a-z]+(?:\([^)]+\))?!:/.test(title)?'Breaking':/^feat(?:\(|:)/.test(title)?'Added':/^fix(?:\(|:)/.test(title)?'Fixed':'Other';
    groups[category].push('- '+title+' ('+sha.slice(0,12)+')');
  }
  const markdown=Object.entries(groups).filter(([,items])=>items.length).map(([name,items])=>'## '+name+'\n\n'+items.join('\n')).join('\n\n');
  return {from,to,nonMergeCommits:changes.length,draft:true,markdown};
});
