import {cli,check,read} from './base.mjs';
cli('input',({input})=>{
  const {repository:r,title,pulls}=read(input);
  check(r&&typeof title==='string'&&Array.isArray(pulls));
  const terms=s=>new Set(s.toLowerCase().match(/[\w-]{4,}/g)||[]);
  const issue=terms(title);
  const candidates=pulls.filter(p=>[...terms(p.title)].filter(t=>issue.has(t)).length>=2);
  const allowed=r.has_pull_requests===true&&r.pull_request_creation_policy==='all'&&r.archived===false&&r.disabled===false;
  return {settings:allowed?'review-policy':'blocked-or-unknown',overlap:candidates.map(p=>p.number)};
});
