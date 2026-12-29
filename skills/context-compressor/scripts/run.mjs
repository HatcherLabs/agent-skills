import {cli,check} from './base.mjs';
import {lines} from './local.mjs';
cli('input limit',({input,limit='2400'})=>{
  check(/^\d+$/.test(limit)&&+limit>=500&&+limit<=16000,'Use 500 to 16000 characters.');
  const rows=lines(input);
  check(rows.length,'No readable notes.');
  const seen=new Set(), kept=[];
  let used=0;
  const add=({line,text})=>{
    if(seen.has(text))return;
    const prefix='['+line+'] ';
    const max=Math.min(340,Math.floor(+limit/4),+limit-used-prefix.length-1);
    if(max<32)return;
    const value=prefix+(text.length>max?text.slice(0,max-1)+'…':text);
    seen.add(text);kept.push({line,value});used+=value.length+1;
  };
  add(rows[0]);add(rows.at(-1));
  const recent=rows.slice().reverse();
  for(const pattern of [/must|never|avoid|do not|nu modifica|păstr|constraint/i,/error|failed|blocked|next|todo|eroare|urmează/i,/decid|chose|agreed|am ales|test/i])
    for(const row of recent)if(pattern.test(row.text))add(row);
  recent.forEach(add);
  return {brief:kept.sort((a,b)=>a.line-b.line).map(k=>k.value).join('\n'),omitted:rows.length-kept.length,unverified:true};
});
