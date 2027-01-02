import {execFileSync} from 'node:child_process';
import {check, read} from './base.mjs';

const integer = n => Number.isSafeInteger(n) && n > 0;
const sha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const ref = value => typeof value === 'string' && /^[^\s\u0000-\u001f\u007f]{1,255}$/u.test(value);

export function validateQuery(q) {
  check(q && typeof q === 'object' && !Array.isArray(q));
  check(Object.keys(q).every(k => ['repo','run','attempt','workflow','branch','sha'].includes(k)));
  check(typeof q.repo === 'string' && /^[\w-]+\/[\w.-]+$/.test(q.repo)
    && !/\/\.{1,2}$/.test(q.repo), 'Use a GitHub owner/repository.');
  if (q.run !== undefined) {
    check(integer(q.run) && (q.attempt === undefined || integer(q.attempt)));
    check(q.workflow === undefined && q.sha === undefined && q.branch === undefined,
      'Use an exact run ID or a search, separately.');
  } else {
    check(q.attempt === undefined && integer(q.workflow) && ref(q.branch) && sha(q.sha),
      'Search needs a numeric workflow ID, branch or tag, and full lowercase commit SHA.');
  }
  return q;
}

export function fromFlags({repo,run,attempt,workflow,branch,sha: commit}) {
  const num = s => {
    if (s === undefined) return;
    check(/^[1-9]\d*$/.test(s), 'Use positive decimal IDs.');
    return Number(s);
  };
  if (run?.startsWith('https://')) {
    const m = /^https:\/\/github\.com\/([\w-]+\/[\w.-]+)\/actions\/runs\/(\d+)(?:\/attempts\/(\d+))?\/?$/.exec(run);
    check(m && (!repo || repo.toLowerCase() === m[1].toLowerCase())
      && (!m[3] || !attempt || m[3] === attempt), 'Invalid or conflicting GitHub run URL.');
    [,repo,run] = m;
    attempt ??= m[3];
  }
  return validateQuery({repo,run:num(run),attempt:num(attempt),workflow:num(workflow),branch,sha:commit});
}

const unknown = reason => ({identity:'unverified', reason, candidates:[]});

function lookup(q) {
  const root = 'repos/' + q.repo + '/actions/';
  const path = q.run
    ? 'runs/' + q.run
    : 'workflows/' + q.workflow + '/runs?event=workflow_dispatch&per_page=100&head_sha=' + q.sha;
  const output = execFileSync('gh', ['api','--hostname','github.com','--method','GET',root + path], {
    timeout: 20000, windowsHide: true, maxBuffer: 8_388_608, stdio:['ignore','pipe','pipe']
  });
  return JSON.parse(output);
}

const statuses = new Set(['queued','requested','pending','waiting','in_progress','completed']);
const outcomes = new Set(['success','failure','cancelled','skipped','timed_out','neutral',
  'action_required','stale','startup_failure']);

export function decide(q, data) {
  validateQuery(q);
  const rows = Array.isArray(data?.workflow_runs) ? data.workflow_runs : [data];
  const matches = [];
  for (const r of rows) {
    if (typeof r?.repository?.full_name !== 'string' ||
      r.repository.full_name.toLowerCase() !== q.repo.toLowerCase()) return unknown('repository-mismatch');
    if (!integer(r.id) || !integer(r.run_attempt) || !integer(r.workflow_id) || !sha(r.head_sha)
      || !(ref(r.head_branch) || r.head_branch === null) || !ref(r.event)
      || !statuses.has(r.status) || (r.status === 'completed' ? !outcomes.has(r.conclusion) : r.conclusion !== null))
      return unknown('incomplete-evidence');
    if (q.run ? r.id !== q.run : r.workflow_id !== q.workflow || r.head_branch !== q.branch ||
      r.head_sha !== q.sha || r.event !== 'workflow_dispatch') continue;
    if (matches.some(x => x.run === r.id)) return unknown('conflicting-records');
    matches.push({run:r.id, attempt:r.run_attempt, status:r.status, conclusion:r.conclusion,
      sha:r.head_sha, url:'https://github.com/' + q.repo + '/actions/runs/' + r.id + '/attempts/' + r.run_attempt});
  }
  if (!matches.length) return unknown('no-match-in-sample');
  if (!q.run) return {
    identity: matches.length > 1 ? 'ambiguous' : 'unverified',
    reason: 'search-cannot-prove-identity', candidates: matches
  };
  if (q.attempt && matches[0].attempt !== q.attempt)
    return {identity:'attempt-changed',reason:'expected-attempt-' + q.attempt,candidates:matches};
  return {identity:'exact',reason:'repository-and-run-id',candidates:matches};
}

export function recover(q, {live,input}, fetchRun = lookup) {
  validateQuery(q);
  check(Boolean(live) !== Boolean(input), 'Choose one evidence source, --input FILE or --live.');
  let result;
  if (input) result = decide(q, read(input));
  else {
    try { result = decide(q, fetchRun(q)); }
    catch { result = unknown('github-unavailable'); }
  }
  return {source:live ? 'github.com' : 'snapshot', ...result, retryAuthorized:false};
}
