import {cli,check,read} from './base.mjs';
import {execFileSync} from 'node:child_process';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',timeout:15000,maxBuffer:8388608});
cli('base',({base})=>{
  check(/^[\w][\w./-]*$/.test(base||'')&&!base.includes('..'),'Provide a base ref.');
  const fork=git('merge-base',base,'HEAD').trim();
  const files=git('diff','--name-only','-z',fork,'HEAD').split('\0').filter(Boolean);
  return {fork,files,testPaths:files.filter(x=>/(^|[/. _-])(tests?|specs?|__tests__)([/. _-]|$)/i.test(x)),
    dirty:git('status','--porcelain','-z').split('\0').filter(Boolean)};
});
