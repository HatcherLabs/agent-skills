# Hatcher Agent Skills

[![Hatcher CI Linux status](https://hatcher.host/opensource/ci/agent-skills.svg)](https://hatcher.host/opensource/ci/) · [First contributions](https://github.com/HatcherLabs/agent-skills/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)

[Hatcher CI results](https://github.com/HatcherLabs/agent-skills/commits/main/) · [![License MIT](https://img.shields.io/badge/license-MIT-2A856F)](LICENSE)

**Pick up an interrupted task in Claude Code or Codex without guessing what ran.**

A release starts. Your session drops before it receives the run ID. Two GitHub Actions runs share the same commit, branch and workflow. One passed. The other failed. Which one was yours?


Twenty independently installable [Agent Skills](https://agentskills.io/specification). The helpers use Node.js built-ins. They work with local files, need no Hatcher account and send no telemetry. Only an explicit `--live` lookup contacts GitHub through the GitHub CLI.

| Skill | When to use it | What you get |
|---|---|---|
| [verify-test-evidence](skills/verify-test-evidence/SKILL.md) | Check for edits after a reported test run using a saved Hatcher handoff and an optional earlier commit. | Local JSON report |
| [review-test-changes](skills/review-test-changes/SKILL.md) | Identify committed and local test or configuration changes before relying on passing checks. | Local JSON report |
| [release-drift](skills/release-drift/SKILL.md) | Count commits and changed paths between a local release tag and HEAD before planning a release. | Local JSON report |
| [ci-failure-summary](skills/ci-failure-summary/SKILL.md) | Group repeated failures in a local CI log and identify the first failing line. | Local JSON report |
| [handoff-readiness](skills/handoff-readiness/SKILL.md) | Check an agent handoff for missing evidence, worktree drift and unresolved GitHub run identity. | Local JSON report |
| [pr-reviewer](skills/pr-reviewer/SKILL.md) | Review a local branch before opening a PR and identify missing tests or unrelated changes. | Committed paths and local changes |
| [fix-failing-tests](skills/fix-failing-tests/SKILL.md) | Diagnose failing test output from pytest, Node, Jest or Go and isolate a reproducible regression. | Failure locations |
| [oss-contributor](skills/oss-contributor/SKILL.md) | Check external PR restrictions and overlapping work before starting an open source contribution. | Settings and overlap candidates |
| [merge-conflict-helper](skills/merge-conflict-helper/SKILL.md) | Identify unmerged Git index stages and guide a manual merge or rebase resolution. | Index stages per path |
| [pr-inbox](skills/pr-inbox/SKILL.md) | Triage reviews, comments and failed checks from a saved GitHub pull request inbox. | Human feedback, bot counts and checks |
| [check-commit-status](skills/check-commit-status/SKILL.md) | One CI job passed but GitHub still shows a red commit | Combined commit state, external statuses and check runs |
| [recover-github-run](skills/recover-github-run/SKILL.md) | A workflow request lost its response | Run ID, attempt and status, or a list of unresolved candidates |
| [save-task-state](skills/save-task-state/SKILL.md) | You are switching tools or pausing work | A short Markdown note and a structured Git snapshot |
| [resume-task](skills/resume-task/SKILL.md) | Another agent is picking up the task | Changed Git evidence, reported checks and an optional workflow lookup |
| [context-compressor](skills/context-compressor/SKILL.md) | Condense long task notes into a cited handoff | Numbered excerpts with an omission count |
| [project-onboarding](skills/project-onboarding/SKILL.md) | Map a new checkout before making changes | Entry points, instructions, manifest and test paths |
| [release-readiness](skills/release-readiness/SKILL.md) | Review the local evidence for a candidate release | Revision and checkout blockers, pending external evidence |
| [debug-session](skills/debug-session/SKILL.md) | Group recurring failures and plan a reproduction | Grouped symptoms with line numbers |
| [dependency-audit](skills/dependency-audit/SKILL.md) | Compare npm declarations with lockfile versions | Direct declarations, locked versions and drift |
| [generate-changelog](skills/generate-changelog/SKILL.md) | Draft release notes from a verified Git range | Draft Markdown with commit references |

## Try the offline demo

![Ambiguous CI runs resolved by a saved receipt](demo.gif)

Clone the repository with Git, then run the demo and tests with Node.js 22+. Both run offline without dependencies, a GitHub token or model calls.

```sh
git clone https://github.com/HatcherLabs/agent-skills.git
cd agent-skills
npm run demo
npm test
```

Hatcher CI checks the latest `main` commit every five minutes. It runs these tests and the demo on Linux with Node.js 24 and reports the result on the tested commit as **Hatcher CI / Linux**. The Windows and Linux workflow is available for manual runs.

The [two runs](examples/runs.json) are synthetic. Try replacing 901 with 902 to see how the conclusion changes.

```sh
node skills/recover-github-run/scripts/recover.mjs --repo example/docs --run 901 --input examples/runs.json
```

## Why is my commit red?

Try a [saved example](examples/commit.json) where Linux passes and Windows fails. The combined state is `FAILURE`. Use the second command in a clone of this repository for a live read with an authenticated GitHub CLI.

```sh
node skills/check-commit-status/scripts/check.mjs --repo example/docs --sha abc123abc123abc123abc123abc123abc123abcd --input examples/commit.json
node skills/check-commit-status/scripts/check.mjs --repo HatcherLabs/agent-skills --sha "$(git rev-parse HEAD)" --live
```

An empty rollup triggers an exact-SHA workflow lookup. ACTION_REQUIRED links to runs needing intervention. GitHub provides the overall state. The helper lists the first 100 checks and statuses, flags omissions and reports `UNKNOWN` when evidence is missing. Exit 0 means the report is available. Inspect its state before drawing conclusions.

## Try the local tools

Run these examples from a Git clone. Supply actual notes or logs only after reviewing their contents.

```sh
node skills/context-compressor/scripts/run.mjs --input examples/session.txt --limit 1200
node skills/debug-session/scripts/run.mjs --input examples/session.txt
node skills/project-onboarding/scripts/run.mjs
node skills/dependency-audit/scripts/run.mjs
node skills/release-readiness/scripts/run.mjs --sha "$(git rev-parse HEAD)"
node skills/generate-changelog/scripts/run.mjs --from "$(git rev-parse HEAD~1)" --to "$(git rev-parse HEAD)"
```

These are local reports. The dependency inventory reads direct npm declarations and lock records. The release report leaves CI, approval and deployment unverified. Review draft notes before sharing.

## Install one skill or all twenty

From your project directory, use the [skills CLI](https://github.com/vercel-labs/skills) to install the skills for Codex and Claude Code.

```sh
npx skills add HatcherLabs/agent-skills --skill check-commit-status recover-github-run save-task-state resume-task context-compressor project-onboarding release-readiness debug-session dependency-audit generate-changelog pr-reviewer fix-failing-tests oss-contributor merge-conflict-helper pr-inbox verify-test-evidence review-test-changes release-drift ci-failure-summary handoff-readiness --agent codex claude-code --copy
```

For just the GitHub Actions skill, run this instead.

```sh
npx skills add HatcherLabs/agent-skills --skill recover-github-run --agent codex claude-code --copy
```

For manual installation, copy individual folders under `skills/` to `.agents/skills/` for Codex or `.claude/skills/` for Claude Code. Each folder includes its scripts. Start a fresh session after installing.

| Codex | Claude Code |
|---|---|
| `$check-commit-status` | `/check-commit-status` |
| `$recover-github-run` | `/recover-github-run` |
| `$save-task-state` | `/save-task-state` |
| `$resume-task` | `/resume-task` |
| `$context-compressor` | `/context-compressor` |
| `$project-onboarding` | `/project-onboarding` |
| `$release-readiness` | `/release-readiness` |
| `$debug-session` | `/debug-session` |
| `$dependency-audit` | `/dependency-audit` |
| `$generate-changelog` | `/generate-changelog` |
| `$pr-reviewer` | `/pr-reviewer` |
| `$fix-failing-tests` | `/fix-failing-tests` |
| `$oss-contributor` | `/oss-contributor` |
| `$merge-conflict-helper` | `/merge-conflict-helper` |
| `$pr-inbox` | `/pr-inbox` |
| `$verify-test-evidence` | `/verify-test-evidence` |
| `$review-test-changes` | `/review-test-changes` |
| `$release-drift` | `/release-drift` |
| `$ci-failure-summary` | `/ci-failure-summary` |
| `$handoff-readiness` | `/handoff-readiness` |

### New in 0.5.0

Compare a local release tag with HEAD, review the tests that changed, and check a saved handoff before sharing. Use a real local tag and a full starting SHA. The two Git review skills use the same path rules as Relay 0.8.1.

```sh
node skills/release-drift/scripts/run.mjs --tag v0.4.0
node skills/review-test-changes/scripts/run.mjs --baseline "$(git rev-parse v0.4.0^{commit})"
```

### Example conversation

> **Claude Code** — /save-task-state Save a handoff for the docs release. The unit tests passed, the browser check failed, and the original workflow receipt is missing. Preview the notes before writing them outside the repo.

> **Codex** — $resume-task Check the saved handoff.json against this worktree and the attached runs.json. Tell me what changed and what is still uncertain. Do not retry the release.

### Test a full transfer by hand

Use a **trusted Git checkout with at least one commit**. The parent of the output folder must already exist and be private. Pick a fresh folder outside this checkout.

```sh
node skills/save-task-state/scripts/save.mjs --draft examples/task.json
node skills/save-task-state/scripts/save.mjs --draft examples/task.json --out ../example-handoff
node skills/resume-task/scripts/resume.mjs --from ../example-handoff/handoff.json --input examples/runs.json
```

Edit a tracked file in a disposable checkout, then repeat only the last command. Look for `localFiles` in the changes list. Reverse the direction by saving from Codex and resuming in Claude Code. No native session storage is modified.

### Check live evidence

With [gh](https://cli.github.com/) already authenticated, replace the example URL with an actual run link. The helper issues one GET against github.com. It cannot dispatch, rerun or cancel a workflow.

```sh
node skills/recover-github-run/scripts/recover.mjs --run https://github.com/OWNER/REPO/actions/runs/123 --live
```

| Identity | How to interpret it |
|---|---|
| `exact` | Evidence matches the supplied repository and run ID. Check the attempt, status and conclusion separately. |
| `attempt-changed` | The observed attempt differs from the requested one. Its outcome cannot answer the original question. |
| `ambiguous` | Several manual runs match. Recover the original receipt. |
| `unverified` | Evidence is missing, inaccessible, inconsistent or limited to a search hit. |
| `unchecked` | A saved GitHub reference has yet to be checked during resume. |

**For automation**, exit 0 means the helper produced a report. Inspect the JSON even on exit 0. Exit 2 indicates invalid input or an unsuccessful local operation. A successful CI job alone cannot establish what version is serving traffic.

## Scope and privacy

- The handoff contains user-authored notes, Git metadata and fingerprints. It does not copy files, conversations, credentials from your agent profile or permissions. Review all notes and Git references before sharing. Simple pattern checks cannot find every secret.
- A matching snapshot is a point-in-time comparison. Ignored files, external services and dependencies can change independently. No helper grants permission to repeat an operation.
- Saving requires a planned checkpoint. After an abrupt interruption, recover a run directly if you have evidence. Missing receipts may remain unresolved.
- See the [handoff format and limitations](docs/handoff-format.md), [evaluation plan](docs/evaluation.md) and [contribution guide](CONTRIBUTING.md).

Built by [Hatcher Labs](https://github.com/HatcherLabs) · [MIT](LICENSE)
