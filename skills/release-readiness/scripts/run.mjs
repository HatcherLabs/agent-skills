import {cli} from './base.mjs';
import {git,commit,redact} from './local.mjs';
cli('sha',({sha})=>{
  const head=git('rev-parse','--verify','HEAD').trim();
  const expected=commit(sha);
  const dirty=git('status','--porcelain=v1','--untracked-files=normal').trim().length>0;
  const unresolved=git('ls-files','--unmerged','-z').length>0;
  const blockers=[];
  if(expected!==head)blockers.push('revision-mismatch');
  if(dirty)blockers.push('local-changes');
  if(unresolved)blockers.push('unresolved-index');
  return {expected,head,branch:redact(git('rev-parse','--abbrev-ref','HEAD')),blockers,
    localState:blockers.length?'blocked':'clean',unverified:['ci','artifacts','approval','deployment']};
});
