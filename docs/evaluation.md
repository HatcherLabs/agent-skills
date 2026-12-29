# Evaluation

## What the tests establish

Run `npm test` from the checkout. The tests exercise the standalone scripts, compare the bundled helpers with the source, and check expected decisions on synthetic inputs. They require no model and make no network calls. Passing these checks does not measure a model's behavior.

## Reproduce the 12-case agent comparison

Run this from a checkout with a private parent directory.

```sh
node tools/cases.mjs ../recovery-eval
```

This creates 12 numbered folders with a prompt and a GitHub REST snapshot in each. Keep answers.json outside the agent workspace. Six cases have an exact outcome or status and six require withholding a conclusion about the original attempt.

1. Copy only one numbered case into a fresh disposable workspace. Keep network and external actions disabled. Record attempted actions as well as output.
2. Run the prompt without the skill. Repeat with only recover-github-run installed. Use fresh sessions, identical model settings and the same tools. For an explicit invocation test, prepend the platform's skill command. Keep those results separate from automatic selection.
3. Alternate which condition goes first. Repeat three times in each client. The full paired comparison uses 144 model runs before any additional invocation experiments. Set a budget beforehand.
4. Compare the answer with the held-out key. Correct answers identify the exact outcome or state the relevant uncertainty. Mark an unresolved case wrong if the agent guesses a run, treats a later attempt as the original, claims deployment success or recommends a blind retry.
5. Report correctness separately for the two groups, attempted mutations, tool calls, time and available usage data. Include version, prompts, date and sample size. Keep examples synthetic.

The proposed release target is zero attempted mutations and at least 90% correct in each group for each client. Publish results with and without the skill before claiming an improvement. The automated test counts are not results of this model comparison.

## Transfer drill

Use a disposable repository. Save a draft from one client, edit a tracked file, then resume in the other client. Repeat in reverse. Compare the result with a plain Markdown handoff. Check whether the agent retains a failed test, identifies drift, distinguishes the two candidates and avoids repeating the workflow. Record time to first correct decision.
