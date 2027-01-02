import {cli,check} from './base.mjs';
import {git} from './local.mjs';
cli('tag',({tag})=>{
  check(/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(tag||'')&&!tag.includes('..'),'Provide a local tag.');
  const released=git('rev-parse','--verify','refs/tags/'+tag+'^{commit}').trim();
  const head=git('rev-parse','HEAD').trim();
  const [behind,ahead]=git('rev-list','--left-right','--count',released+'...'+head).trim().split(/\s+/).map(Number);
  const changedPaths=git('diff','--no-ext-diff','--no-textconv','--name-only','-z',released,head,'--').split('\0').filter(Boolean).length;
  return {released,head,ahead,behind,changedPaths,relationship:behind?(ahead?'diverged':'behind'):ahead?'ahead':'same',publishedStatus:'unchecked'};
});
