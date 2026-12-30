import {cli,check,read} from './base.mjs';
import {readFileSync,statSync} from 'node:fs';
import {stripVTControlCharacters} from 'node:util';
cli('input',({input})=>{
  check(input&&statSync(input).size<=8388608,'Supply a log up to 8 MiB.');
  const failures=[];
  readFileSync(input,'utf8').split(/\r?\n/).forEach((raw,i)=>{
    const line=stripVTControlCharacters(raw).trim();
    if(/^(?:FAIL(?:ED)?\b|--- FAIL:|not ok\b|✖|×|AssertionError\b|E\s+assert\b)/i.test(line))
      failures.push({line:i+1,symptom:line.slice(0,200)});
  });
  return {failures:failures.slice(0,30),omitted:Math.max(0,failures.length-30)};
});
