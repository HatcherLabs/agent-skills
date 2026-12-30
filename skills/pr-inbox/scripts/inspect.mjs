import {cli,check,read} from './base.mjs';
function time(message){
  const raw=message.submittedAt||message.createdAt;
  if(typeof raw!=='string')return -Infinity;
  const match=/^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.exec(raw);
  if(!match)return -Infinity;
  // Date.parse can roll February 30 into March. Check the original calendar
  // date before applying the offset, which may change the UTC day.
  const value=Date.parse(raw);
  if(!Number.isFinite(value))return -Infinity;
  const day=new Date(match[1]+'T00:00:00Z');
  return day.toISOString().slice(0,10)===match[1]?value:-Infinity;
}
cli('input',({input})=>{
  const pulls=read(input);check(Array.isArray(pulls));
  return pulls.map(p=>{
    const messages=[...(p.comments||[]),...(p.reviews||[])].sort((a,b)=>{
      const ta=time(a),tb=time(b);
      if(ta===tb)return 0;
      return tb-ta;
    });
    const bot=m=>m.author?.type==='Bot'||/(?:\[bot\]|-bot)$/.test(m.author?.login||'');
    const checks=p.statusCheckRollup||[];
    return {url:p.url,number:p.number,feedback:messages.filter(m=>!bot(m)).map(m=>({author:m.author?.login,state:m.state||'COMMENT',url:m.url})),
      bots:messages.filter(bot).length,checks:checks.length?checks.map(c=>c.conclusion||c.state||c.status||'UNKNOWN'):['UNKNOWN']};
  });
});
