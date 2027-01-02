import {cli,read} from './base.mjs';
import {compare} from './state.mjs';
cli('from',({from})=>{
  const record=read(from),changes=compare(record),{checks,github}=record.task;
  const warnings=[];
  if(changes.length)warnings.push('workspace-changed');
  if(!checks.length)warnings.push('missing-reported-checks');
  if(github&&!github.run)warnings.push('missing-run-id');
  return {warnings,changes,reportedCount:checks.length,manualReviewRequired:true,authorizationTransferred:false};
});
