import {execFileSync} from 'node:child_process';
import {readFileSync,statSync} from 'node:fs';
import {check} from './base.mjs';

export function git(...args){
  try{
    return execFileSync('git',['--no-optional-locks','-c','core.fsmonitor=false','--no-pager',...args],{
      encoding:'utf8',timeout:15000,maxBuffer:8_388_608,windowsHide:true,stdio:['ignore','pipe','pipe']
    });
  }catch{throw Error('Use an accessible Git checkout with the requested commits and less than 8 MiB of output.');}
}
export function commit(id){
  check(typeof id==='string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(id),'Provide a full lowercase Git SHA.');
  check(git('rev-parse','--verify',id+'^{commit}').trim()===id,'Commit identity mismatch.');
  return id;
}
export function redact(value){
  return value.replace(/[\p{Cf}\p{Cc}]/gu,' ').replace(/(?:github_pat_|gh[pousr]_|sk-|AKIA|xox[baprs]-)[\w-]{8,}/gi,'[hidden]')
    .replace(/https?:\/\/\S+@\S+|(?:Basic|Bearer)\s+\S+/gi,'[hidden]')
    .replace(/(?:password|passwd|secret|token|api[_-]?key|authorization|cookie)["']?\s*[:=].*/gi,'[hidden]')
    .replace(/(?:[A-Za-z]:[\\/]Users[\\/]|\/(?:home|Users)\/)[^\\/\s]+/gi,'~').trim();
}
export function lines(input){
  check(input,'Provide --input FILE.');
  const stat=statSync(input);
  check(stat.isFile()&&stat.size<=4_194_304,'Use a UTF-8 text file up to 4 MiB.');
  const raw=new TextDecoder('utf-8',{fatal:true}).decode(readFileSync(input));
  check(!raw.includes('\0'),'Use plain text.');
  let key=false;
  const rows=[];
  for(const [i,s] of raw.split(/\r\n?|\n/).entries()){
    if(/-----BEGIN .*PRIVATE KEY/.test(s)) key=true;
    if(key){if(/-----END .*PRIVATE KEY/.test(s))key=false;continue;}
    const text=redact(s);
    if(text)rows.push({line:i+1,text});
    check(rows.length<=50000,'Use a smaller excerpt of up to 50,000 lines.');
  }
  return rows;
}
