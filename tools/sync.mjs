import {copyFileSync, readFileSync} from 'node:fs';

const files = {
  'verify-test-evidence':["base","github","state","baseline"],
  'review-test-changes':["base","local","baseline"],
  'release-drift':["base","local"],
  'ci-failure-summary':["base","local"],
  'handoff-readiness':["base","github","state"],
  'pr-inbox':['base'],
  'merge-conflict-helper':['base'],
  'oss-contributor':['base'],
  'fix-failing-tests':['base'],
  'pr-reviewer':['base'],
  'context-compressor':['base','local'],
  'project-onboarding':['base','local'],
  'release-readiness':['base','local'],
  'debug-session':['base','local'],
  'dependency-audit':['base','local'],
  'generate-changelog':['base','local'],
  'check-commit-status':['base','status'],
  'recover-github-run':['base','github'],
  'save-task-state':['base','github','state'],
  'resume-task':['base','github','state'],
};
for (const [skill, modules] of Object.entries(files)) {
  for (const name of modules) {
    const source = 'core/' + name + '.mjs';
    const target = 'skills/' + skill + '/scripts/' + name + '.mjs';
    if (process.argv.includes('--check')) {
      if (!readFileSync(source).equals(readFileSync(target))) throw Error('Run npm run sync for ' + target);
    } else copyFileSync(source, target);
  }
}
