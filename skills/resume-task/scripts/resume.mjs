import {cli,check,read} from './base.mjs';
import {compare,validateRecord} from './state.mjs';
import {recover} from './github.mjs';

cli('from input live', ({from,input,live}) => {
  check(from,'Pass --from with the handoff.json file.');
  const record = validateRecord(read(from));
  const changes = compare(record);
  let github = null;
  if (live || input) {
    check(record.task.github,'This handoff has no GitHub reference.');
    github = recover(record.task.github,{live,input});
  } else if (record.task.github) github = {identity:'unchecked'};
  return {
    savedAt:record.savedAt, workspace:changes.length ? 'changed' : 'matched',
    changes, reportedNotes:record.task, github, authorizationTransferred:false
  };
});
