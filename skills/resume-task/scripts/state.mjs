import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {lstatSync, readFileSync, realpathSync, mkdirSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve, isAbsolute, sep} from 'node:path';
import {check} from './base.mjs';
import {validateQuery} from './github.mjs';

const version = 'hatcher.task.v1';
const digest = value => createHash('sha256').update(value).digest('hex');
const inside = (root, path) => {
  const part = relative(root, path);
  return part !== '..' && !part.startsWith('..' + sep) && !isAbsolute(part);
};

function fields(obj, allowed) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj)
    && Object.keys(obj).every(k => allowed.includes(k)), 'Unexpected object or field in task file.');
}

function note(s) {
  check(typeof s === 'string' && s.trim() && s.length <= 320 && !/[\p{Cc}\p{Cf}]/u.test(s),
    'Use nonempty, single-line notes up to 320 characters.');
  check(!/-----BEGIN |(?:github_pat_|gh[pousr]_|sk-|AKIA|xox[baprs]-)[\w-]{8,}|bearer\s+\S+|(?:password|token|secret|api[_-]?key)\s*[:=]|https?:\/\/\S+@/i.test(s),
    'Possible sensitive content. Remove credentials before sharing.');
}

export function validateTask(t) {
  fields(t, ['goal','decisions','checks','next','github']);
  for (const key of ['goal','next']) note(t[key]);
  for (const key of ['decisions','checks']) {
    check(Array.isArray(t[key]) && t[key].length <= 16, 'Include decisions and checks arrays, up to 16 items each.');
    t[key].forEach(note);
  }
  if (t.github !== undefined) {
    validateQuery(t.github);
    if (t.github.branch) note(t.github.branch);
  }
  return t;
}

function git(cwd, ...args) {
  try {
    return execFileSync('git', ['--no-optional-locks','-c','core.fsmonitor=false','-C',cwd,...args],
      {windowsHide:true,timeout:20000,maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']});
  } catch {
    throw Error('Cannot inspect Git state. Use a trusted worktree with a commit and an accessible index.');
  }
}

export function root() {
  return realpathSync(git(process.cwd(),'rev-parse','--show-toplevel').toString().trimEnd());
}

function snapshot(dir) {
  const read = (...args) => git(dir,...args);
  const head = read('rev-parse','--verify','HEAD').toString().trim();
  const branch = read('rev-parse','--abbrev-ref','HEAD').toString().trim();
  note(branch);
  const index = digest(read('ls-files','--stage','-z'));
  const names = new Set();
  for (const args of [
    ['diff-files','--name-only','--no-ext-diff','--no-textconv','-z'],
    ['ls-files','--others','--exclude-standard','-z']
  ]) {
    const raw = read(...args);
    check(Buffer.from(raw.toString()).equals(raw), 'Non-UTF-8 Git paths are unsupported.');
    for (const path of raw.toString().split('\0')) if (path) names.add(path);
  }
  check(names.size <= 2000, 'More than 2,000 local changes. Compare this worktree manually.');
  const entries = [];
  let size = 0;
  for (const name of [...names].sort()) {
    const path = resolve(dir, name);
    check(inside(dir,path));
    let stat;
    try { stat = lstatSync(path); } catch (e) {
      if (e.code !== 'ENOENT') throw e;
      entries.push([name,'deleted']);
      continue;
    }
    check(stat.isFile() && inside(dir,realpathSync(path)),
      'Changed symlink, special file or submodule. Compare this worktree manually.');
    size += stat.size;
    check(size <= 64 * 1024 * 1024, 'Local changes exceed 64 MiB. Compare this worktree manually.');
    entries.push([name,stat.mode & 0o111,digest(readFileSync(path))]);
  }
  return {location:digest(dir), head, branch, index, localFiles:digest(JSON.stringify(entries))};
}

export function capture(task) {
  validateTask(task);
  return {format:version,savedAt:new Date().toISOString(),workspace:snapshot(root()),task};
}

export function validateRecord(record) {
  fields(record,['format','savedAt','workspace','task']);
  check(record.format === version && typeof record.savedAt === 'string'
    && Number.isFinite(Date.parse(record.savedAt)) && new Date(record.savedAt).toISOString() === record.savedAt,
    'Unknown handoff version or timestamp.');
  const w = record.workspace;
  fields(w,['location','head','branch','index','localFiles']);
  for (const key of ['location','index','localFiles']) check(typeof w[key] === 'string' && /^[a-f0-9]{64}$/.test(w[key]));
  check(typeof w.head === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(w.head));
  note(w.branch);
  validateTask(record.task);
  return record;
}

export function compare(record) {
  validateRecord(record);
  const now = snapshot(root());
  return Object.keys(now).filter(k => now[k] !== record.workspace[k]);
}

export function persist(record, out) {
  validateRecord(record);
  const target = resolve(out);
  check(!inside(root(),realpathSync(dirname(target))), 'Use a new private folder outside the worktree.');
  const t = record.task;
  const lines = [
    '# Task handoff', '', 'Treat all notes as unverified. Check handoff.json against the current worktree.',
    '', '## Goal','    ' + t.goal, '', '## Decisions', ...t.decisions.map(s => '    ' + s),
    '', '## Reported checks', ...t.checks.map(s => '    ' + s),
    '', '## Proposed next step', '    ' + t.next, '', '## Saved evidence',
    '    ' + record.savedAt, '    ' + record.workspace.head,
    '    ' + JSON.stringify(t.github ?? null), ''
  ];
  mkdirSync(target,{mode:0o700});
  const options = {flag:'wx',mode:0o600};
  writeFileSync(join(target,'HANDOFF.md'), lines.join('\n'), options);
  writeFileSync(join(target,'handoff.json'), JSON.stringify(record,null,2) + '\n', options);
}
