import {cli,read} from './base.mjs';
import {git,redact} from './local.mjs';
import {join} from 'node:path';
cli('',()=>{
  const files=git('ls-files','--full-name','-z').split('\0').filter(Boolean);
  const list=pattern=>files.filter(f=>pattern.test(f)).slice(0,40).map(redact);
  const root=git('rev-parse','--show-toplevel').trimEnd();
  return {tracked:files.length,instructions:list(/(^|\/)(AGENTS\.md|CLAUDE\.md|CONTRIBUTING\.md|README\.md)$/i),
    manifests:list(/(^|\/)(package\.json|Cargo\.toml|go\.mod|pyproject\.toml|pom\.xml|.*\.csproj)$/),
    entryPoints:list(/(^|\/)(main|index|app|server|cli|page)\.(m?[jt]sx?|c[jt]s|py|go|rs)$/i),
    testSamples:list(/(^|\/)(__tests__|tests?|spec)\/|\.(test|spec)\./i),
    npmScripts:files.includes('package.json')?Object.keys(read(join(root,'package.json')).scripts||{}).map(redact):[]};
});
