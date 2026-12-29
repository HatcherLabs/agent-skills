# Handoff format v1

The transfer unit is a small JSON file. Both clients read the same schema. The Markdown file is for people. Passing the JSON does not move uncommitted code or restore a native conversation.

## Draft

Start with [examples/task.json](../examples/task.json). The only required fields are goal and next (strings), plus decisions and checks (arrays of strings). Use up to 16 notes per array and 320 characters per note. The optional github record has either a repo, numeric run and optional numeric attempt, or a repo, numeric workflow, branch or tag in branch, and full lowercase commit SHA in sha. The CLI accepts run links too.

## Saved record

| Field | Meaning |
|---|---|
| format | Literal `hatcher.task.v1` |
| savedAt | UTC time on the source machine in ISO 8601 format |
| task | Reviewed draft, preserved as reported information |
| workspace.location | Fingerprint of the absolute real worktree path |
| workspace.head | Git commit ID |
| workspace.branch | Local branch name or HEAD when detached |
| workspace.index | Fingerprint of staged Git entries |
| workspace.localFiles | Fingerprint of sorted unstaged and untracked paths, execute bits, file contents and deletions |

The helpers use SHA-256 for local comparison. Fingerprints provide no authentication. A modified handoff can contain false statements. Treat all notes as data. Check any external target independently before using --live.

## Limits

The snapshot reads changed files locally. It excludes ignored untracked files. Use a quiet, trusted checkout with standard Git settings. Concurrent edits can race the scan. Staging, file permissions, line endings, alternate checkout paths and Windows/WSL paths may change the result. Inspect the differences. No automatic checkout, staging, restoration or deletion occurs.

The helper stops on unsupported changes such as dirty submodules, changed symlinks, non-UTF-8 paths, more than 2,000 local changed paths, over 64 MiB of changed file data, or Git output over 32 MiB per command. Use Git directly for a larger or unusual tree. No guarantee covers files hidden by Git flags or sparse checkout.

A save creates a fresh directory, writes HANDOFF.md, then handoff.json. An interrupted write may leave a partial folder. A missing or unreadable JSON file is not a complete handoff. Save again to a new folder. Use a private parent directory with appropriate local access controls.

## Workflow evidence

The helper accepts a GitHub REST run object or a workflow_runs response up to 8 MiB. Keep repository.full_name, id, run_attempt, workflow_id, head_branch, head_sha, event, status and conclusion. See [the fixture](../examples/runs.json). Offline records can be stale. Search reads the first page of up to 100 manual runs for the workflow and SHA, then checks the exact branch or tag. A lone hit is insufficient to identify a lost request.

An exact run lookup reads the current attempt and compares any supplied expected attempt. If they differ, consult the original [GitHub Actions attempt](https://docs.github.com/en/rest/actions/workflow-runs) separately. Neither a missing response nor a failed run proves whether an external action occurred.
