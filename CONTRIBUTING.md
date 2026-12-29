# Contributing

Start with a small, reproducible interruption. Include synthetic input, what the agent should know, and what it must leave unresolved. Keep names, logs, receipts and screenshots from real private projects out of issues and fixtures.

1. Edit shared code in `core/`, then run `npm run sync`. The copies in each skill allow single-folder installs.
2. Keep the helper dependency-free and runnable with Node.js 22. Put tests under `test/`. Use temporary repositories for Git behavior.
3. Run `npm test` and `npm run demo`. Exercise the installed skill independently in a disposable checkout.
4. Explain the observed failure, the smallest fix and the verification in the pull request.

Good first contributions include examples of stale attempts, cross-platform checkouts and incomplete evidence. Never run a real deployment to demonstrate a case. New evidence adapters should start with offline fixtures and a read-only interface.
