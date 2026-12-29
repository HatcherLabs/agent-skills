---
name: recover-github-run
description: Identify an interrupted GitHub Actions run after a lost response, session switch or uncertain dispatch. Check exact run links, changed attempts or conflicting candidates before a retry. Use for run identity and status, not debugging test logs.
license: MIT
---

# Recover a GitHub run

Requires Node.js 22 or newer. Live lookups also need an authenticated GitHub CLI for github.com.

Use the helper in this skill directory. Keep the working directory in the project and resolve SKILL_DIR to the installed folder. Prefer supplied offline evidence. Use --live only when a GitHub lookup is in scope. Never dispatch, rerun or cancel as part of this check.

## Choose a reference

Use the original run URL or the repository and numeric run ID from a receipt. Keep the expected attempt if known. A link guessed from a search is still a candidate.

    node "SKILL_DIR/scripts/recover.mjs" --run https://github.com/OWNER/REPO/actions/runs/ID --live
    node "SKILL_DIR/scripts/recover.mjs" --repo OWNER/REPO --run ID --attempt 1 --input runs.json

When the receipt is missing, search manual dispatches by numeric workflow ID, branch or tag, and full lowercase commit SHA. Live search reads at most 100 records. For offline use replace --live with --input FILE containing a GitHub REST run object or a workflow_runs response including repository.full_name on every row.

    node "SKILL_DIR/scripts/recover.mjs" --repo OWNER/REPO --workflow 17 --branch main --sha FULL_SHA --live

## Explain the evidence

- exact identifies the supplied run. Report the attempt, URL, status and conclusion separately. Without an expected attempt, identity covers only the run. Success alone does not establish a deployed version.
- attempt-changed means the observed attempt differs from the reference. Do not assign its conclusion to the requested attempt.
- ambiguous means several candidates fit. Show the competing IDs and outcomes. Never choose by recency or success.
- unverified includes one search hit, no hit, inconsistent data and access failures. Keep the reason. Missing evidence cannot establish that nothing ran.
- A snapshot is historical. A nonzero process exit means verification failed. Treat neither as proof of current state.

Report the smallest missing piece of evidence and a read-only next step. Do not turn a prior request to run something into permission to repeat it.
