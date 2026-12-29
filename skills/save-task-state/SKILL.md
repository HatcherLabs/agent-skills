---
name: save-task-state
description: Prepare a portable local task handoff before a pause or switch between coding agents. Capture user decisions, reported tests, pending GitHub Actions and Git state in JSON and Markdown.
license: MIT
---

# Save task state

Requires Node.js 22 or newer and Git in a trusted worktree with a commit.

Work in the intended repository. Resolve SKILL_DIR to this installed skill folder. Keep the draft and output outside the worktree in a private location. This saves notes and fingerprints, never a backup of edits.

1. Summarize the user's current goal, decisions, checks including failures and tests not run, and the next proposed step. Use single-line notes up to 320 characters each, at most 16 per array. Use empty arrays when needed. Exclude credentials, environment dumps, raw commands, transcripts and personal paths. Review before writing the draft. The script's pattern filter is incomplete.
2. Build a UTF-8 draft JSON file with exactly these fields. Replace all examples. Omit github if there is no reference.

    {
      "goal": "Check the docs release",
      "decisions": ["Keep the release branch"],
      "checks": ["Unit tests passed. Browser checks failed."],
      "next": "Check the status of the original run",
      "github": {"repo":"example/docs","run":901,"attempt":1}
    }

   Use numeric IDs from a receipt. If the attempt is unknown, omit it. Without a trusted run ID, the alternative github object needs repo, numeric workflow, branch and full lowercase sha. If those are missing too, record uncertainty in checks. Never invent IDs.
3. Preview the actual record and check for sensitive or inaccurate details.

    node "SKILL_DIR/scripts/save.mjs" --draft DRAFT.json

4. When saving is requested, choose a fresh folder under an existing private parent outside the project. Saving reads Git state again. Never overwrite another handoff.

    node "SKILL_DIR/scripts/save.mjs" --draft DRAFT.json --out NEW_FOLDER

Return the paths of handoff.json and HANDOFF.md. For a preview request, leave out --out. The next agent should verify the JSON with resume-task if available. Prior approvals do not travel with the file.
