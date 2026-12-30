import {cli,check,read} from './base.mjs';
cli('input',({input})=>{
  const pulls=read(input);check(Array.isArray(pulls));
  return pulls.map(p=>{
    const messages=[...(p.comments||[]),...(p.reviews||[])].sort((a,b)=>
      String(b.submittedAt||b.createdAt).localeCompare(String(a.submittedAt||a.createdAt)));
    const bot=m=>m.author?.type==='Bot'||/(?:\[bot\]|-bot)$/.test(m.author?.login||'');
    const checks=p.statusCheckRollup||[];
    return {url:p.url,number:p.number,feedback:messages.filter(m=>!bot(m)).map(m=>({author:m.author?.login,state:m.state||'COMMENT',url:m.url})),
      bots:messages.filter(bot).length,checks:checks.length?checks.map(c=>c.conclusion||c.state||c.status||'UNKNOWN'):['UNKNOWN']};
  });
});
