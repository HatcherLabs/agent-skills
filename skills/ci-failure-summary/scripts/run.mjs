import {cli} from './base.mjs';
import {lines} from './local.mjs';
cli('input',({input})=>{
  const groups=new Map();
  let total=0;
  for(const {text,line} of lines(input)){
    const msg=text.replace(/\x1b\[[\d;]*m/g,'').replace(/^\s*(?:\[[^\]]{1,40}\]|\d{4}-\d\d-\d\dT[\d:.]+Z)\s*/,'').trim();
    if(!/^(?:not ok\b|FAIL(?:ED)?\b|ERROR\b|AssertionError\b|##\[error\]|::error\b|fatal:|npm (?:ERR!|error)\b)|\b[1-9]\d* (?:failed|failures?|errors?)\b/i.test(msg))continue;
    const key=msg.slice(0,200);
    total++;
    if(!groups.has(key))groups.set(key,{line,symptom:key,count:0});
    groups.get(key).count++;
  }
  return {status:total?'review':'inconclusive',total,groups:[...groups.values()].slice(0,20),omitted:Math.max(0,groups.size-20)};
});
