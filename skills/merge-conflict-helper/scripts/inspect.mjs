import {cli,check,read} from './base.mjs';
import {execFileSync} from 'node:child_process';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',timeout:15000,maxBuffer:8388608});
cli('',()=>{
  const files=new Map();
  for(const entry of git('ls-files','-u','-z').split('\0').filter(Boolean)){
    const tab=entry.indexOf('\t'),path=entry.slice(tab+1);
    const [mode,oid,stage]=entry.slice(0,tab).split(' ');
    if(!files.has(path))files.set(path,{});
    files.get(path)[stage]={mode,oid};
  }
  return {conflicts:Array.from(files,([path,stages])=>({path,stages}))};
});
