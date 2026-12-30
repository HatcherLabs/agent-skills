import {cli,check,read} from './base.mjs';
cli('input',({input})=>{
  const pulls=read(input);check(Array.isArray(pulls));
  return pulls.map(p=>{
    const time=m=>{const v=Date.parse(m.submittedAt||m.createdAt);return Number.isFinite(v)?v:-Infinity;};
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
