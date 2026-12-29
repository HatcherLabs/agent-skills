import {cli,read,check} from './base.mjs';
import {redact} from './local.mjs';
import {existsSync} from 'node:fs';
cli('',()=>{
  const p=read('package.json');
  const lock=existsSync('package-lock.json')?read('package-lock.json'):null;
  const packages=lock?.packages;
  const root=packages?.[''];
  const deps=[];
  const safe=v=>typeof v==='string' && /^[~^<>=*0-9.\s|a-z+-]+$/i.test(v)?redact(v):'[nonstandard spec]';
  for(const section of ['dependencies','devDependencies','optionalDependencies','peerDependencies']){
    const map=p[section]??{};
    check(typeof map==='object'&&!Array.isArray(map),'Invalid dependency section.');
    for(const [name,spec] of Object.entries(map)){
      const row=packages?.['node_modules/'+name];
      const state=!root?'no-lock-evidence':root[section]?.[name]!==spec?'declaration-drift':
        row?.link?'workspace-link':!row?.version?'missing-resolution':'recorded';
      deps.push({section,name:redact(name),declared:safe(spec),locked:row?.version?safe(row.version):null,state});
    }
  }
  return {lockVersion:lock?.lockfileVersion??null,direct:deps.length,dependencies:deps};
});
