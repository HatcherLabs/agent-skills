import {cli,check,read} from './base.mjs';
import {capture,persist} from './state.mjs';

cli('draft out', ({draft,out}) => {
  check(draft,'Provide a reviewed --draft JSON file.');
  const record = capture(read(draft));
  if (!out) return {mode:'preview',record};
  persist(record,out);
  return {mode:'saved',files:['HANDOFF.md','handoff.json'],savedAt:record.savedAt};
});
