import {cli} from './base.mjs';
import {lines} from './local.mjs';
cli('input',({input})=>{
  const groups=new Map();
  let matched=0;
  for(const {text,line} of lines(input)){
    if(!/\b(?:error|failed|failure|timeout|exception|panic|fatal|ECONNRESET|ETIMEDOUT|ENOENT|EACCES|eroare|eșuat)\b/i.test(text.replace(/\b(?:no|0) (?:errors?|failures?)\b/ig,'')))continue;
    const excerpt=text.slice(0,240);
    const key=excerpt.replace(/^\[?\d{4}-\d\d-\d\d[T ][\d:.Z+-]+\]?\s*/,'').replace(/\b(?:pid|request|attempt)[=: ]+\d+/ig,'#').toLowerCase();
    const row=groups.get(key)||{first:line,last:line,count:0,excerpt};
    row.count++;row.last=line;matched++;groups.set(key,row);
  }
  return {matched,first:groups.values().next().value||null,groups:[...groups.values()].sort((a,b)=>b.count-a.count).slice(0,15),cause:'unverified'};
});
