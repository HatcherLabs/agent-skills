import {cli,check,read} from './base.mjs';
function time(message){
  const raw=message.submittedAt||message.createdAt;
  if(typeof raw!=='string')return null;
  const match=/^(\d{4}-\d{2}-\d{2})T((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)(?:\.(\d+))?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.exec(raw);
  if(!match)return null;
  // Date.parse can roll February 30 into March. Check the original calendar
  // date before applying the offset, which may change the UTC day.
  const [,date,clock,digits='',zone]=match;
  const second=Date.parse(date+'T'+clock+zone.toUpperCase());
  if(!Number.isFinite(second))return null;
  if(new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)return null;
  // Keep the entire fraction, including sub-millisecond digits. Remove
  // insignificant trailing zeros so equal instants keep their input order.
  let end=digits.length;
  while(end && digits[end-1]==='0')end--;
  return {second,fraction:digits.slice(0,end)};
}
cli('input',({input})=>{
  const pulls=read(input);check(Array.isArray(pulls));
  return pulls.map(p=>{
    const messages=[...(p.comments||[]),...(p.reviews||[])]
      .map(message=>({message,stamp:time(message)}))
      .sort(({stamp:a},{stamp:b})=>{
        if(!a||!b)return Number(!!b)-Number(!!a);
        if(a.second!==b.second)return b.second-a.second;
        if(a.fraction===b.fraction)return 0;
        return a.fraction>b.fraction?-1:1;
      }).map(row=>row.message);
    const bot=m=>m.author?.type==='Bot'||/(?:\[bot\]|-bot)$/.test(m.author?.login||'');
    const checks=p.statusCheckRollup||[];
    return {url:p.url,number:p.number,feedback:messages.filter(m=>!bot(m)).map(m=>({author:m.author?.login,state:m.state||'COMMENT',url:m.url})),
      bots:messages.filter(bot).length,checks:checks.length?checks.map(c=>c.conclusion||c.state||c.status||'UNKNOWN'):['UNKNOWN']};
  });
});
