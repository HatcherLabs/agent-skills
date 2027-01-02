import {cli,read} from './base.mjs';
import {compare,root} from './state.mjs';
import {compareBaseline} from './baseline.mjs';
cli('from baseline',({from,baseline})=>{
  const record=read(from), changes=compare(record);
  const review=baseline?compareBaseline(root(),baseline):undefined;
  const drift=changes.length||review?.local.files||review?.committed.files;
  return {evidence:drift?'recheck':'unverified',changes,reportedCount:record.task.checks.length,review};
});
